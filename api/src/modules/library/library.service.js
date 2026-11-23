import { randomUUID } from "node:crypto";
import {
  and,
  asc,
  count,
  desc,
  eq,
  gt,
  ilike,
  inArray,
  isNull,
  lt,
  or,
  sql,
} from "drizzle-orm";
import { getDatabase } from "../../db/client.js";
import {
  libraryBookCopies,
  libraryBooks,
  libraryCategories,
  libraryLoans,
  schoolBranches,
  staff,
  students,
  teachers,
} from "../../db/schema.js";
import { userHasPermission } from "../../middlewares/roleMiddleware.js";
import { recordAudit } from "../../shared/audit.js";
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from "../../shared/errors/AppError.js";

const DAY_MS = 24 * 60 * 60 * 1000;

export function todayUtcIso() {
  return new Date().toISOString().slice(0, 10);
}

export function calculateOverdueMetrics({
  dueDate,
  referenceDate = todayUtcIso(),
  dailyFineAmount = 0,
}) {
  if (!dueDate || !referenceDate) {
    return { isOverdue: false, daysOverdue: 0, accruedFine: 0 };
  }
  const dueMs = Date.parse(`${String(dueDate).slice(0, 10)}T00:00:00.000Z`);
  const refMs = Date.parse(
    `${String(referenceDate).slice(0, 10)}T00:00:00.000Z`,
  );
  if (Number.isNaN(dueMs) || Number.isNaN(refMs) || refMs <= dueMs) {
    return { isOverdue: false, daysOverdue: 0, accruedFine: 0 };
  }
  const daysOverdue = Math.floor((refMs - dueMs) / DAY_MS);
  const rate = Math.max(0, Number(dailyFineAmount) || 0);
  const accruedFine = Math.round(daysOverdue * rate * 100) / 100;
  return { isOverdue: daysOverdue > 0, daysOverdue, accruedFine };
}

function buildAccessionNumber(prefix, sequenceNumber) {
  const cleanPrefix = String(prefix || "LIB")
    .toUpperCase()
    .replace(/[^A-Z0-9-]/g, "")
    .slice(0, 18);
  const base = cleanPrefix || "LIB";
  const token = randomUUID().slice(0, 4).toUpperCase();
  const suffix = String(sequenceNumber).padStart(2, "0");
  return `${base}-${token}-${suffix}`;
}

function fullNameFromParts({ firstName, middleName, lastName }) {
  return [firstName, middleName, lastName].filter(Boolean).join(" ");
}

function escapeLikePattern(value) {
  return String(value).replace(/[\\%_]/g, "\\$&");
}

async function syncBookCopyCounts(tx, schoolId, bookId) {
  const [counts] = await tx
    .select({
      total: count(),
      available: sql`COUNT(*) FILTER (WHERE ${libraryBookCopies.status} = 'AVAILABLE')`,
    })
    .from(libraryBookCopies)
    .where(
      and(
        eq(libraryBookCopies.schoolId, schoolId),
        eq(libraryBookCopies.bookId, bookId),
      ),
    );

  const totalCopies = Number(counts?.total ?? 0);
  const availableCopies = Number(counts?.available ?? 0);

  await tx
    .update(libraryBooks)
    .set({
      totalCopies,
      availableCopies,
      updatedAt: new Date(),
    })
    .where(and(eq(libraryBooks.id, bookId), eq(libraryBooks.schoolId, schoolId)));

  return { totalCopies, availableCopies };
}

async function resolveActorBorrowerFilter(db, schoolId, actor) {
  if (!actor) return null;
  if (actor.role === "STUDENT") {
    const [studentRow] = await db
      .select({ id: students.id })
      .from(students)
      .where(and(eq(students.schoolId, schoolId), eq(students.userId, actor.id)))
      .limit(1);
    return studentRow ? { borrowerType: "STUDENT", id: studentRow.id } : false;
  }
  if (actor.role === "TEACHER") {
    const [teacherRow] = await db
      .select({ id: teachers.id })
      .from(teachers)
      .where(and(eq(teachers.schoolId, schoolId), eq(teachers.userId, actor.id)))
      .limit(1);
    return teacherRow ? { borrowerType: "TEACHER", id: teacherRow.id } : false;
  }
  if (actor.role === "STAFF") {
    const [staffRow] = await db
      .select({ id: staff.id })
      .from(staff)
      .where(and(eq(staff.schoolId, schoolId), eq(staff.userId, actor.id)))
      .limit(1);
    return staffRow ? { borrowerType: "STAFF", id: staffRow.id } : false;
  }
  return false;
}

function buildBranchScopeCondition(column, branchId) {
  if (!branchId || branchId === "all") return undefined;
  if (branchId === "unassigned") return isNull(column);
  return or(eq(column, branchId), isNull(column));
}

export class LibraryService {
  static async summary(schoolId, actor, branchId = null) {
    const db = getDatabase();
    const effectiveBranchId =
      actor?.role === "BRANCH_ADMIN" ? actor.branchId : branchId;
    const bookBranchFilter = buildBranchScopeCondition(
      libraryBooks.branchId,
      effectiveBranchId,
    );
    const today = todayUtcIso();

    const bookWhere = and(
      eq(libraryBooks.schoolId, schoolId),
      eq(libraryBooks.isActive, true),
      ...(bookBranchFilter ? [bookBranchFilter] : []),
    );

    const [bookTotals, categoryTotals] = await Promise.all([
      db
        .select({
          totalTitles: count(),
          totalCopies: sql`COALESCE(SUM(${libraryBooks.totalCopies}), 0)`,
          availableCopies: sql`COALESCE(SUM(${libraryBooks.availableCopies}), 0)`,
        })
        .from(libraryBooks)
        .where(bookWhere),
      db
        .select({ totalCategories: count() })
        .from(libraryCategories)
        .where(
          and(
            eq(libraryCategories.schoolId, schoolId),
            eq(libraryCategories.isActive, true),
          ),
        ),
    ]);

    const canManageLibrary = userHasPermission(actor, "library:update");
    const loanFilters = [eq(libraryLoans.schoolId, schoolId)];
    const loanBranchFilter = buildBranchScopeCondition(
      libraryLoans.branchId,
      effectiveBranchId,
    );
    if (loanBranchFilter) loanFilters.push(loanBranchFilter);

    if (!canManageLibrary) {
      const ownBorrower = await resolveActorBorrowerFilter(db, schoolId, actor);
      if (!ownBorrower) {
        return {
          totalTitles: Number(bookTotals[0]?.totalTitles ?? 0),
          totalCopies: Number(bookTotals[0]?.totalCopies ?? 0),
          availableCopies: Number(bookTotals[0]?.availableCopies ?? 0),
          categoriesCount: Number(categoryTotals[0]?.totalCategories ?? 0),
          activeLoans: 0,
          overdueLoans: 0,
          outstandingFines: 0,
          scopedToBorrower: true,
        };
      }
      if (ownBorrower.borrowerType === "STUDENT") {
        loanFilters.push(eq(libraryLoans.studentId, ownBorrower.id));
      } else if (ownBorrower.borrowerType === "TEACHER") {
        loanFilters.push(eq(libraryLoans.teacherId, ownBorrower.id));
      } else {
        loanFilters.push(eq(libraryLoans.staffId, ownBorrower.id));
      }
    }

    const [loanTotals] = await db
      .select({
        activeLoans: sql`COUNT(*) FILTER (WHERE ${libraryLoans.status} IN ('ISSUED', 'OVERDUE'))`,
        overdueLoans: sql`COUNT(*) FILTER (WHERE ${libraryLoans.status} = 'OVERDUE' OR (${libraryLoans.status} = 'ISSUED' AND ${libraryLoans.dueDate} < ${today}))`,
        outstandingFines: sql`COALESCE(SUM(CASE WHEN ${libraryLoans.finePaid} = false THEN ${libraryLoans.fineAmount} ELSE 0 END), 0)`,
      })
      .from(libraryLoans)
      .where(and(...loanFilters));

    return {
      totalTitles: Number(bookTotals[0]?.totalTitles ?? 0),
      totalCopies: Number(bookTotals[0]?.totalCopies ?? 0),
      availableCopies: Number(bookTotals[0]?.availableCopies ?? 0),
      categoriesCount: Number(categoryTotals[0]?.totalCategories ?? 0),
      activeLoans: Number(loanTotals?.activeLoans ?? 0),
      overdueLoans: Number(loanTotals?.overdueLoans ?? 0),
      outstandingFines: Number(loanTotals?.outstandingFines ?? 0),
      scopedToBorrower: !canManageLibrary,
    };
  }

  static async listCategories(schoolId, { includeInactive = false } = {}) {
    const db = getDatabase();
    const filters = [eq(libraryCategories.schoolId, schoolId)];
    if (!includeInactive) filters.push(eq(libraryCategories.isActive, true));

    const categories = await db
      .select({
        id: libraryCategories.id,
        name: libraryCategories.name,
        code: libraryCategories.code,
        description: libraryCategories.description,
        isActive: libraryCategories.isActive,
        createdAt: libraryCategories.createdAt,
        bookCount: sql`(SELECT COUNT(*)::int FROM library_books b WHERE b.category_id = ${libraryCategories.id} AND b.school_id = ${schoolId} AND b.is_active = true)`,
      })
      .from(libraryCategories)
      .where(and(...filters))
      .orderBy(asc(libraryCategories.name));

    return { categories };
  }

  static async createCategory(schoolId, actor, data, auditContext = {}) {
    const db = getDatabase();
    const [existing] = await db
      .select({ id: libraryCategories.id })
      .from(libraryCategories)
      .where(
        and(
          eq(libraryCategories.schoolId, schoolId),
          ilike(libraryCategories.name, data.name),
        ),
      )
      .limit(1);
    if (existing) {
      throw new ConflictError("A library category with this name already exists.");
    }

    const id = randomUUID();
    const [created] = await db
      .insert(libraryCategories)
      .values({
        id,
        schoolId,
        name: data.name,
        code: data.code?.toUpperCase() || null,
        description: data.description || null,
        isActive: true,
      })
      .returning();

    await recordAudit({
      action: "CREATE",
      actorId: actor.id,
      schoolId,
      entityType: "library_category",
      entityId: id,
      metadata: { name: created.name },
      ...auditContext,
    });

    return created;
  }

  static async updateCategory(
    schoolId,
    categoryId,
    actor,
    data,
    auditContext = {},
  ) {
    const db = getDatabase();
    const [existing] = await db
      .select()
      .from(libraryCategories)
      .where(
        and(
          eq(libraryCategories.id, categoryId),
          eq(libraryCategories.schoolId, schoolId),
        ),
      )
      .limit(1);
    if (!existing) throw new NotFoundError("Library category not found.");

    if (data.name && data.name.toLowerCase() !== existing.name.toLowerCase()) {
      const [duplicate] = await db
        .select({ id: libraryCategories.id })
        .from(libraryCategories)
        .where(
          and(
            eq(libraryCategories.schoolId, schoolId),
            ilike(libraryCategories.name, data.name),
          ),
        )
        .limit(1);
      if (duplicate) {
        throw new ConflictError(
          "Another library category with this name already exists.",
        );
      }
    }

    const [updated] = await db
      .update(libraryCategories)
      .set({
        ...(data.name !== undefined ? { name: data.name } : {}),
        ...(data.code !== undefined
          ? { code: data.code ? data.code.toUpperCase() : null }
          : {}),
        ...(data.description !== undefined
          ? { description: data.description }
          : {}),
        ...(data.isActive !== undefined ? { isActive: data.isActive } : {}),
      })
      .where(
        and(
          eq(libraryCategories.id, categoryId),
          eq(libraryCategories.schoolId, schoolId),
        ),
      )
      .returning();

    await recordAudit({
      action: "UPDATE",
      actorId: actor.id,
      schoolId,
      entityType: "library_category",
      entityId: categoryId,
      metadata: { updatedFields: Object.keys(data) },
      ...auditContext,
    });

    return updated;
  }

  static async listBooks(schoolId, actor, query, branchId = null) {
    const db = getDatabase();
    const effectiveBranchId =
      actor?.role === "BRANCH_ADMIN" ? actor.branchId : branchId;

    const filters = [eq(libraryBooks.schoolId, schoolId)];
    if (!query.includeInactive) {
      filters.push(eq(libraryBooks.isActive, true));
    }
    const branchFilter = buildBranchScopeCondition(
      libraryBooks.branchId,
      effectiveBranchId,
    );
    if (branchFilter) filters.push(branchFilter);

    if (query.categoryId) {
      filters.push(eq(libraryBooks.categoryId, query.categoryId));
    }
    if (query.subjectArea) {
      filters.push(
        ilike(libraryBooks.subjectArea, `%${escapeLikePattern(query.subjectArea)}%`),
      );
    }
    if (query.availability === "available") {
      filters.push(gt(libraryBooks.availableCopies, 0));
    } else if (query.availability === "out") {
      filters.push(eq(libraryBooks.availableCopies, 0));
    }
    if (query.search?.trim()) {
      const rawSearch = query.search.trim();
      const term = `%${escapeLikePattern(rawSearch)}%`;
      const strippedIsbn = rawSearch.replace(/[-\s]/g, "");
      const isbnClause =
        strippedIsbn.length > 0
          ? or(
              ilike(libraryBooks.isbn, term),
              sql`replace(replace(coalesce(${libraryBooks.isbn}, ''), '-', ''), ' ', '') ilike ${`%${escapeLikePattern(strippedIsbn)}%`}`,
            )
          : ilike(libraryBooks.isbn, term);

      if (query.searchBy === "title") {
        filters.push(
          or(ilike(libraryBooks.title, term), ilike(libraryBooks.subtitle, term)),
        );
      } else if (query.searchBy === "author") {
        filters.push(ilike(libraryBooks.author, term));
      } else if (query.searchBy === "isbn") {
        filters.push(isbnClause);
      } else {
        filters.push(
          or(
            ilike(libraryBooks.title, term),
            ilike(libraryBooks.subtitle, term),
            ilike(libraryBooks.author, term),
            isbnClause,
            ilike(libraryBooks.subjectArea, term),
            ilike(libraryBooks.shelfLocation, term),
          ),
        );
      }
    }

    const orderClauses =
      query.sort === "title_desc"
        ? [desc(libraryBooks.title), desc(libraryBooks.createdAt)]
        : query.sort === "author_asc"
          ? [asc(libraryBooks.author), asc(libraryBooks.title)]
          : query.sort === "available_desc"
            ? [desc(libraryBooks.availableCopies), asc(libraryBooks.title)]
            : query.sort === "newest"
              ? [desc(libraryBooks.createdAt), asc(libraryBooks.title)]
              : [asc(libraryBooks.title), desc(libraryBooks.createdAt)];

    const where = and(...filters);
    const offset = (query.page - 1) * query.pageSize;

    const [items, [{ total }]] = await Promise.all([
      db
        .select({
          id: libraryBooks.id,
          schoolId: libraryBooks.schoolId,
          branchId: libraryBooks.branchId,
          branchName: schoolBranches.name,
          categoryId: libraryBooks.categoryId,
          categoryName: libraryCategories.name,
          categoryCode: libraryCategories.code,
          title: libraryBooks.title,
          subtitle: libraryBooks.subtitle,
          author: libraryBooks.author,
          isbn: libraryBooks.isbn,
          publisher: libraryBooks.publisher,
          publicationYear: libraryBooks.publicationYear,
          edition: libraryBooks.edition,
          subjectArea: libraryBooks.subjectArea,
          gradeLevel: libraryBooks.gradeLevel,
          shelfLocation: libraryBooks.shelfLocation,
          totalCopies: libraryBooks.totalCopies,
          availableCopies: libraryBooks.availableCopies,
          dailyFineAmount: libraryBooks.dailyFineAmount,
          description: libraryBooks.description,
          isActive: libraryBooks.isActive,
          createdAt: libraryBooks.createdAt,
        })
        .from(libraryBooks)
        .leftJoin(
          libraryCategories,
          and(
            eq(libraryCategories.id, libraryBooks.categoryId),
            eq(libraryCategories.schoolId, schoolId),
          ),
        )
        .leftJoin(
          schoolBranches,
          and(
            eq(schoolBranches.id, libraryBooks.branchId),
            eq(schoolBranches.schoolId, schoolId),
          ),
        )
        .where(where)
        .orderBy(...orderClauses)
        .limit(query.pageSize)
        .offset(offset),
      db.select({ total: count() }).from(libraryBooks).where(where),
    ]);

    return {
      items: items.map((item) => ({
        ...item,
        dailyFineAmount: Number(item.dailyFineAmount ?? 0),
      })),
      pagination: {
        page: query.page,
        pageSize: query.pageSize,
        total: Number(total),
        totalPages: Math.max(1, Math.ceil(Number(total) / query.pageSize)),
      },
    };
  }

  static async getBookDetails(schoolId, bookId, actor) {
    const db = getDatabase();
    const [book] = await db
      .select({
        id: libraryBooks.id,
        schoolId: libraryBooks.schoolId,
        branchId: libraryBooks.branchId,
        branchName: schoolBranches.name,
        categoryId: libraryBooks.categoryId,
        categoryName: libraryCategories.name,
        title: libraryBooks.title,
        subtitle: libraryBooks.subtitle,
        author: libraryBooks.author,
        isbn: libraryBooks.isbn,
        publisher: libraryBooks.publisher,
        publicationYear: libraryBooks.publicationYear,
        edition: libraryBooks.edition,
        subjectArea: libraryBooks.subjectArea,
        gradeLevel: libraryBooks.gradeLevel,
        shelfLocation: libraryBooks.shelfLocation,
        totalCopies: libraryBooks.totalCopies,
        availableCopies: libraryBooks.availableCopies,
        dailyFineAmount: libraryBooks.dailyFineAmount,
        description: libraryBooks.description,
        isActive: libraryBooks.isActive,
        createdAt: libraryBooks.createdAt,
      })
      .from(libraryBooks)
      .leftJoin(
        libraryCategories,
        and(
          eq(libraryCategories.id, libraryBooks.categoryId),
          eq(libraryCategories.schoolId, schoolId),
        ),
      )
      .leftJoin(
        schoolBranches,
        and(
          eq(schoolBranches.id, libraryBooks.branchId),
          eq(schoolBranches.schoolId, schoolId),
        ),
      )
      .where(and(eq(libraryBooks.id, bookId), eq(libraryBooks.schoolId, schoolId)))
      .limit(1);

    if (!book) throw new NotFoundError("Book not found in this school library.");

    if (
      actor?.role === "BRANCH_ADMIN" &&
      book.branchId &&
      book.branchId !== actor.branchId
    ) {
      throw new ForbiddenError("You can only view books in your branch.");
    }

    const copies = await db
      .select({
        id: libraryBookCopies.id,
        accessionNumber: libraryBookCopies.accessionNumber,
        barcode: libraryBookCopies.barcode,
        status: libraryBookCopies.status,
        conditionNote: libraryBookCopies.conditionNote,
        acquiredDate: libraryBookCopies.acquiredDate,
        createdAt: libraryBookCopies.createdAt,
      })
      .from(libraryBookCopies)
      .where(
        and(
          eq(libraryBookCopies.schoolId, schoolId),
          eq(libraryBookCopies.bookId, bookId),
        ),
      )
      .orderBy(asc(libraryBookCopies.accessionNumber));

    return {
      ...book,
      dailyFineAmount: Number(book.dailyFineAmount ?? 0),
      copies,
    };
  }

  static async createBook(schoolId, actor, data, auditContext = {}) {
    const db = getDatabase();
    const resolvedBranchId =
      actor.role === "BRANCH_ADMIN"
        ? actor.branchId
        : data.branchId ?? null;

    if (data.categoryId) {
      const [cat] = await db
        .select({ id: libraryCategories.id })
        .from(libraryCategories)
        .where(
          and(
            eq(libraryCategories.id, data.categoryId),
            eq(libraryCategories.schoolId, schoolId),
          ),
        )
        .limit(1);
      if (!cat) throw new BadRequestError("Selected category was not found.");
    }

    if (resolvedBranchId) {
      const [branch] = await db
        .select({ id: schoolBranches.id })
        .from(schoolBranches)
        .where(
          and(
            eq(schoolBranches.id, resolvedBranchId),
            eq(schoolBranches.schoolId, schoolId),
          ),
        )
        .limit(1);
      if (!branch) throw new BadRequestError("Selected branch was not found.");
    }

    if (data.isbn) {
      const [existingIsbn] = await db
        .select({ id: libraryBooks.id })
        .from(libraryBooks)
        .where(
          and(
            eq(libraryBooks.schoolId, schoolId),
            eq(libraryBooks.isbn, data.isbn),
          ),
        )
        .limit(1);
      if (existingIsbn) {
        throw new ConflictError("A book with this ISBN already exists in the catalog.");
      }
    }

    const bookId = randomUUID();
    const copiesCount = data.initialCopies ?? 1;
    const prefix = data.accessionPrefix || "LIB";

    const createdBook = await db.transaction(async (tx) => {
      const [book] = await tx
        .insert(libraryBooks)
        .values({
          id: bookId,
          schoolId,
          branchId: resolvedBranchId,
          categoryId: data.categoryId ?? null,
          title: data.title,
          subtitle: data.subtitle ?? null,
          author: data.author,
          isbn: data.isbn ?? null,
          publisher: data.publisher ?? null,
          publicationYear: data.publicationYear ?? null,
          edition: data.edition ?? null,
          subjectArea: data.subjectArea ?? null,
          gradeLevel: data.gradeLevel ?? null,
          shelfLocation: data.shelfLocation ?? null,
          totalCopies: copiesCount,
          availableCopies: copiesCount,
          dailyFineAmount: Number(data.dailyFineAmount ?? 20).toFixed(2),
          description: data.description ?? null,
          isActive: true,
          createdById: actor.id,
        })
        .returning();

      const copyRows = Array.from({ length: copiesCount }, (_, idx) => ({
        id: randomUUID(),
        schoolId,
        bookId,
        branchId: resolvedBranchId,
        accessionNumber: buildAccessionNumber(prefix, idx + 1),
        status: "AVAILABLE",
        acquiredDate: todayUtcIso(),
      }));

      await tx.insert(libraryBookCopies).values(copyRows);
      return book;
    });

    await recordAudit({
      action: "CREATE",
      actorId: actor.id,
      schoolId,
      entityType: "library_book",
      entityId: bookId,
      metadata: { title: createdBook.title, initialCopies: copiesCount },
      ...auditContext,
    });

    return {
      ...createdBook,
      dailyFineAmount: Number(createdBook.dailyFineAmount ?? 0),
    };
  }

  static async updateBook(schoolId, bookId, actor, data, auditContext = {}) {
    const db = getDatabase();
    const [existing] = await db
      .select()
      .from(libraryBooks)
      .where(and(eq(libraryBooks.id, bookId), eq(libraryBooks.schoolId, schoolId)))
      .limit(1);
    if (!existing) throw new NotFoundError("Book not found.");

    if (
      actor.role === "BRANCH_ADMIN" &&
      existing.branchId &&
      existing.branchId !== actor.branchId
    ) {
      throw new ForbiddenError("You can only update books in your branch.");
    }

    if (data.categoryId) {
      const [cat] = await db
        .select({ id: libraryCategories.id })
        .from(libraryCategories)
        .where(
          and(
            eq(libraryCategories.id, data.categoryId),
            eq(libraryCategories.schoolId, schoolId),
          ),
        )
        .limit(1);
      if (!cat) throw new BadRequestError("Selected category was not found.");
    }

    if (data.isbn && data.isbn !== existing.isbn) {
      const [dup] = await db
        .select({ id: libraryBooks.id })
        .from(libraryBooks)
        .where(
          and(
            eq(libraryBooks.schoolId, schoolId),
            eq(libraryBooks.isbn, data.isbn),
          ),
        )
        .limit(1);
      if (dup) {
        throw new ConflictError("Another book in this catalog already uses this ISBN.");
      }
    }

    const [updated] = await db
      .update(libraryBooks)
      .set({
        ...(data.title !== undefined ? { title: data.title } : {}),
        ...(data.subtitle !== undefined ? { subtitle: data.subtitle } : {}),
        ...(data.author !== undefined ? { author: data.author } : {}),
        ...(data.isbn !== undefined ? { isbn: data.isbn } : {}),
        ...(data.categoryId !== undefined ? { categoryId: data.categoryId } : {}),
        ...(data.branchId !== undefined && actor.role !== "BRANCH_ADMIN"
          ? { branchId: data.branchId }
          : {}),
        ...(data.publisher !== undefined ? { publisher: data.publisher } : {}),
        ...(data.publicationYear !== undefined
          ? { publicationYear: data.publicationYear }
          : {}),
        ...(data.edition !== undefined ? { edition: data.edition } : {}),
        ...(data.subjectArea !== undefined
          ? { subjectArea: data.subjectArea }
          : {}),
        ...(data.gradeLevel !== undefined ? { gradeLevel: data.gradeLevel } : {}),
        ...(data.shelfLocation !== undefined
          ? { shelfLocation: data.shelfLocation }
          : {}),
        ...(data.dailyFineAmount !== undefined
          ? { dailyFineAmount: Number(data.dailyFineAmount).toFixed(2) }
          : {}),
        ...(data.description !== undefined
          ? { description: data.description }
          : {}),
        ...(data.isActive !== undefined ? { isActive: data.isActive } : {}),
        updatedAt: new Date(),
      })
      .where(and(eq(libraryBooks.id, bookId), eq(libraryBooks.schoolId, schoolId)))
      .returning();

    await recordAudit({
      action: "UPDATE",
      actorId: actor.id,
      schoolId,
      entityType: "library_book",
      entityId: bookId,
      metadata: { updatedFields: Object.keys(data) },
      ...auditContext,
    });

    return {
      ...updated,
      dailyFineAmount: Number(updated.dailyFineAmount ?? 0),
    };
  }

  static async addBookCopies(
    schoolId,
    bookId,
    actor,
    data,
    auditContext = {},
  ) {
    const db = getDatabase();
    const [book] = await db
      .select()
      .from(libraryBooks)
      .where(and(eq(libraryBooks.id, bookId), eq(libraryBooks.schoolId, schoolId)))
      .limit(1);
    if (!book) throw new NotFoundError("Book not found.");
    if (
      actor.role === "BRANCH_ADMIN" &&
      book.branchId &&
      book.branchId !== actor.branchId
    ) {
      throw new ForbiddenError("You can only add copies for your branch.");
    }

    const prefix = data.accessionPrefix || "LIB";
    const startIdx = (book.totalCopies || 0) + 1;

    const result = await db.transaction(async (tx) => {
      const rows = Array.from({ length: data.count }, (_, idx) => ({
        id: randomUUID(),
        schoolId,
        bookId,
        branchId: book.branchId,
        accessionNumber: buildAccessionNumber(prefix, startIdx + idx),
        status: "AVAILABLE",
        conditionNote: data.conditionNote ?? null,
        acquiredDate: data.acquiredDate ?? todayUtcIso(),
      }));
      const inserted = await tx.insert(libraryBookCopies).values(rows).returning();
      const counts = await syncBookCopyCounts(tx, schoolId, bookId);
      return { copies: inserted, ...counts };
    });

    await recordAudit({
      action: "UPDATE",
      actorId: actor.id,
      schoolId,
      entityType: "library_book",
      entityId: bookId,
      metadata: { addedCopies: data.count },
      ...auditContext,
    });

    return result;
  }

  static async updateCopyStatus(
    schoolId,
    copyId,
    actor,
    data,
    auditContext = {},
  ) {
    const db = getDatabase();
    const result = await db.transaction(async (tx) => {
      const [copy] = await tx
        .select()
        .from(libraryBookCopies)
        .where(
          and(
            eq(libraryBookCopies.id, copyId),
            eq(libraryBookCopies.schoolId, schoolId),
          ),
        )
        .limit(1);
      if (!copy) throw new NotFoundError("Book copy not found.");
      if (
        actor.role === "BRANCH_ADMIN" &&
        copy.branchId &&
        copy.branchId !== actor.branchId
      ) {
        throw new ForbiddenError("You can only manage copies in your branch.");
      }

      if (data.status && copy.status === "ISSUED") {
        throw new ConflictError(
          "Cannot change status of a checked-out copy until it is returned.",
        );
      }

      const [updated] = await tx
        .update(libraryBookCopies)
        .set({
          ...(data.status !== undefined ? { status: data.status } : {}),
          ...(data.conditionNote !== undefined
            ? { conditionNote: data.conditionNote }
            : {}),
          ...(data.barcode !== undefined ? { barcode: data.barcode } : {}),
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(libraryBookCopies.id, copyId),
            eq(libraryBookCopies.schoolId, schoolId),
          ),
        )
        .returning();

      const counts = await syncBookCopyCounts(tx, schoolId, copy.bookId);
      return { copy: updated, ...counts };
    });

    await recordAudit({
      action: "UPDATE",
      actorId: actor.id,
      schoolId,
      entityType: "library_copy",
      entityId: copyId,
      metadata: data,
      ...auditContext,
    });

    return result;
  }

  static async listBorrowers(schoolId, actor, query) {
    const db = getDatabase();
    const term = query.search?.trim() ? `%${query.search.trim()}%` : null;
    const branchId = actor.role === "BRANCH_ADMIN" ? actor.branchId : null;

    if (query.type === "STUDENT") {
      const filters = [
        eq(students.schoolId, schoolId),
        eq(students.isActive, true),
        eq(students.lifecycleStatus, "ACTIVE"),
      ];
      if (branchId) filters.push(eq(students.branchId, branchId));
      if (term) {
        filters.push(
          or(
            ilike(students.firstName, term),
            ilike(students.lastName, term),
            ilike(students.admissionNo, term),
          ),
        );
      }
      const rows = await db
        .select({
          id: students.id,
          firstName: students.firstName,
          middleName: students.middleName,
          lastName: students.lastName,
          code: students.admissionNo,
          isSuspended: students.isSuspended,
        })
        .from(students)
        .where(and(...filters))
        .orderBy(asc(students.firstName), asc(students.lastName))
        .limit(query.limit);

      return {
        borrowers: rows
          .filter((r) => !r.isSuspended)
          .map((r) => ({
            id: r.id,
            type: "STUDENT",
            fullName: fullNameFromParts(r),
            identifier: r.code || "No admission no.",
          })),
      };
    }

    if (query.type === "TEACHER") {
      const filters = [eq(teachers.schoolId, schoolId), eq(teachers.isActive, true)];
      if (branchId) filters.push(eq(teachers.branchId, branchId));
      if (term) {
        filters.push(
          or(
            ilike(teachers.firstName, term),
            ilike(teachers.lastName, term),
            ilike(teachers.employeeKey, term),
          ),
        );
      }
      const rows = await db
        .select({
          id: teachers.id,
          firstName: teachers.firstName,
          middleName: teachers.middleName,
          lastName: teachers.lastName,
          code: teachers.employeeKey,
        })
        .from(teachers)
        .where(and(...filters))
        .orderBy(asc(teachers.firstName), asc(teachers.lastName))
        .limit(query.limit);

      return {
        borrowers: rows.map((r) => ({
          id: r.id,
          type: "TEACHER",
          fullName: fullNameFromParts(r),
          identifier: r.code || "Teacher",
        })),
      };
    }

    const filters = [eq(staff.schoolId, schoolId), eq(staff.isActive, true)];
    if (branchId) filters.push(eq(staff.branchId, branchId));
    if (term) {
      filters.push(
        or(
          ilike(staff.firstName, term),
          ilike(staff.lastName, term),
          ilike(staff.employeeKey, term),
          ilike(staff.jobTitle, term),
        ),
      );
    }
    const rows = await db
      .select({
        id: staff.id,
        firstName: staff.firstName,
        middleName: staff.middleName,
        lastName: staff.lastName,
        code: staff.employeeKey,
        jobTitle: staff.jobTitle,
      })
      .from(staff)
      .where(and(...filters))
      .orderBy(asc(staff.firstName), asc(staff.lastName))
      .limit(query.limit);

    return {
      borrowers: rows.map((r) => ({
        id: r.id,
        type: "STAFF",
        fullName: fullNameFromParts(r),
        identifier: [r.code, r.jobTitle].filter(Boolean).join(" · ") || "Staff",
      })),
    };
  }

  static async listLoans(schoolId, actor, query, branchId = null) {
    const db = getDatabase();
    const today = todayUtcIso();
    const effectiveBranchId =
      actor?.role === "BRANCH_ADMIN" ? actor.branchId : branchId;
    const canManageLibrary = userHasPermission(actor, "library:update");

    const filters = [eq(libraryLoans.schoolId, schoolId)];
    const branchFilter = buildBranchScopeCondition(
      libraryLoans.branchId,
      effectiveBranchId,
    );
    if (branchFilter) filters.push(branchFilter);

    if (!canManageLibrary) {
      const ownBorrower = await resolveActorBorrowerFilter(db, schoolId, actor);
      if (!ownBorrower) {
        return {
          items: [],
          pagination: {
            page: query.page,
            pageSize: query.pageSize,
            total: 0,
            totalPages: 1,
          },
        };
      }
      if (ownBorrower.borrowerType === "STUDENT") {
        filters.push(eq(libraryLoans.studentId, ownBorrower.id));
      } else if (ownBorrower.borrowerType === "TEACHER") {
        filters.push(eq(libraryLoans.teacherId, ownBorrower.id));
      } else {
        filters.push(eq(libraryLoans.staffId, ownBorrower.id));
      }
    }

    if (query.borrowerType !== "all") {
      filters.push(eq(libraryLoans.borrowerType, query.borrowerType));
    }

    if (query.status === "ACTIVE") {
      filters.push(inArray(libraryLoans.status, ["ISSUED", "OVERDUE"]));
    } else if (query.status === "OVERDUE") {
      filters.push(
        or(
          eq(libraryLoans.status, "OVERDUE"),
          and(
            eq(libraryLoans.status, "ISSUED"),
            lt(libraryLoans.dueDate, today),
          ),
        ),
      );
    } else if (query.status !== "all") {
      filters.push(eq(libraryLoans.status, query.status));
    }

    if (query.search?.trim()) {
      const term = `%${query.search.trim()}%`;
      filters.push(
        or(
          ilike(libraryBooks.title, term),
          ilike(libraryBooks.author, term),
          ilike(libraryBookCopies.accessionNumber, term),
          ilike(students.firstName, term),
          ilike(students.lastName, term),
          ilike(students.admissionNo, term),
          ilike(teachers.firstName, term),
          ilike(teachers.lastName, term),
          ilike(staff.firstName, term),
          ilike(staff.lastName, term),
        ),
      );
    }

    const where = and(...filters);
    const offset = (query.page - 1) * query.pageSize;

    const baseJoin = (q) =>
      q
        .from(libraryLoans)
        .innerJoin(
          libraryBooks,
          and(
            eq(libraryBooks.id, libraryLoans.bookId),
            eq(libraryBooks.schoolId, schoolId),
          ),
        )
        .innerJoin(
          libraryBookCopies,
          and(
            eq(libraryBookCopies.id, libraryLoans.copyId),
            eq(libraryBookCopies.schoolId, schoolId),
          ),
        )
        .leftJoin(
          students,
          and(
            eq(students.id, libraryLoans.studentId),
            eq(students.schoolId, schoolId),
          ),
        )
        .leftJoin(
          teachers,
          and(
            eq(teachers.id, libraryLoans.teacherId),
            eq(teachers.schoolId, schoolId),
          ),
        )
        .leftJoin(
          staff,
          and(
            eq(staff.id, libraryLoans.staffId),
            eq(staff.schoolId, schoolId),
          ),
        );

    const [rows, [{ total }]] = await Promise.all([
      baseJoin(
        db.select({
          id: libraryLoans.id,
          bookId: libraryLoans.bookId,
          copyId: libraryLoans.copyId,
          bookTitle: libraryBooks.title,
          bookAuthor: libraryBooks.author,
          dailyFineAmount: libraryBooks.dailyFineAmount,
          accessionNumber: libraryBookCopies.accessionNumber,
          borrowerType: libraryLoans.borrowerType,
          studentId: libraryLoans.studentId,
          teacherId: libraryLoans.teacherId,
          staffId: libraryLoans.staffId,
          studentFirstName: students.firstName,
          studentMiddleName: students.middleName,
          studentLastName: students.lastName,
          studentAdmissionNo: students.admissionNo,
          teacherFirstName: teachers.firstName,
          teacherMiddleName: teachers.middleName,
          teacherLastName: teachers.lastName,
          teacherKey: teachers.employeeKey,
          staffFirstName: staff.firstName,
          staffMiddleName: staff.middleName,
          staffLastName: staff.lastName,
          staffKey: staff.employeeKey,
          issuedAt: libraryLoans.issuedAt,
          dueDate: libraryLoans.dueDate,
          returnedAt: libraryLoans.returnedAt,
          renewalsCount: libraryLoans.renewalsCount,
          status: libraryLoans.status,
          fineAmount: libraryLoans.fineAmount,
          finePaid: libraryLoans.finePaid,
          notes: libraryLoans.notes,
        }),
      )
        .where(where)
        .orderBy(asc(libraryLoans.dueDate), desc(libraryLoans.issuedAt))
        .limit(query.pageSize)
        .offset(offset),
      baseJoin(db.select({ total: count() })).where(where),
    ]);

    const items = rows.map((row) => {
      let borrowerName = "Unknown borrower";
      let borrowerIdentifier = "";
      if (row.borrowerType === "STUDENT") {
        borrowerName = fullNameFromParts({
          firstName: row.studentFirstName,
          middleName: row.studentMiddleName,
          lastName: row.studentLastName,
        });
        borrowerIdentifier = row.studentAdmissionNo || "Student";
      } else if (row.borrowerType === "TEACHER") {
        borrowerName = fullNameFromParts({
          firstName: row.teacherFirstName,
          middleName: row.teacherMiddleName,
          lastName: row.teacherLastName,
        });
        borrowerIdentifier = row.teacherKey || "Teacher";
      } else {
        borrowerName = fullNameFromParts({
          firstName: row.staffFirstName,
          middleName: row.staffMiddleName,
          lastName: row.staffLastName,
        });
        borrowerIdentifier = row.staffKey || "Staff";
      }

      const isActiveLoan = row.status === "ISSUED" || row.status === "OVERDUE";
      const overdue = isActiveLoan
        ? calculateOverdueMetrics({
            dueDate: row.dueDate,
            referenceDate: today,
            dailyFineAmount: row.dailyFineAmount,
          })
        : { isOverdue: false, daysOverdue: 0, accruedFine: 0 };

      return {
        id: row.id,
        bookId: row.bookId,
        copyId: row.copyId,
        bookTitle: row.bookTitle,
        bookAuthor: row.bookAuthor,
        accessionNumber: row.accessionNumber,
        borrowerType: row.borrowerType,
        borrowerName,
        borrowerIdentifier,
        issuedAt: row.issuedAt,
        dueDate: row.dueDate,
        returnedAt: row.returnedAt,
        renewalsCount: row.renewalsCount,
        status: isActiveLoan && overdue.isOverdue ? "OVERDUE" : row.status,
        daysOverdue: overdue.daysOverdue,
        estimatedFine: isActiveLoan
          ? overdue.accruedFine
          : Number(row.fineAmount ?? 0),
        fineAmount: Number(row.fineAmount ?? 0),
        dailyFineAmount: Number(row.dailyFineAmount ?? 0),
        finePaid: row.finePaid,
        notes: row.notes,
      };
    });

    return {
      items,
      pagination: {
        page: query.page,
        pageSize: query.pageSize,
        total: Number(total),
        totalPages: Math.max(1, Math.ceil(Number(total) / query.pageSize)),
      },
    };
  }

  static async issueLoan(schoolId, actor, data, auditContext = {}) {
    const db = getDatabase();
    const today = todayUtcIso();
    if (data.dueDate < today) {
      throw new BadRequestError("Due date must be today or a future date.");
    }

    const loan = await db.transaction(async (tx) => {
      const [book] = await tx
        .select()
        .from(libraryBooks)
        .where(
          and(
            eq(libraryBooks.id, data.bookId),
            eq(libraryBooks.schoolId, schoolId),
            eq(libraryBooks.isActive, true),
          ),
        )
        .limit(1);
      if (!book) throw new NotFoundError("Book not found or inactive.");
      if (
        actor.role === "BRANCH_ADMIN" &&
        book.branchId &&
        book.branchId !== actor.branchId
      ) {
        throw new ForbiddenError("You can only issue books belonging to your branch.");
      }

      if (data.borrowerType === "STUDENT") {
        const [studentRow] = await tx
          .select({
            id: students.id,
            branchId: students.branchId,
            isActive: students.isActive,
            isSuspended: students.isSuspended,
            lifecycleStatus: students.lifecycleStatus,
          })
          .from(students)
          .where(
            and(
              eq(students.id, data.borrowerId),
              eq(students.schoolId, schoolId),
            ),
          )
          .limit(1);
        if (!studentRow || !studentRow.isActive || studentRow.lifecycleStatus !== "ACTIVE") {
          throw new BadRequestError("Selected student is not active.");
        }
        if (studentRow.isSuspended) {
          throw new BadRequestError("Suspended students cannot borrow library books.");
        }
      } else if (data.borrowerType === "TEACHER") {
        const [teacherRow] = await tx
          .select({ id: teachers.id, isActive: teachers.isActive })
          .from(teachers)
          .where(
            and(
              eq(teachers.id, data.borrowerId),
              eq(teachers.schoolId, schoolId),
            ),
          )
          .limit(1);
        if (!teacherRow || !teacherRow.isActive) {
          throw new BadRequestError("Selected teacher is not active.");
        }
      } else {
        const [staffRow] = await tx
          .select({ id: staff.id, isActive: staff.isActive })
          .from(staff)
          .where(
            and(eq(staff.id, data.borrowerId), eq(staff.schoolId, schoolId)),
          )
          .limit(1);
        if (!staffRow || !staffRow.isActive) {
          throw new BadRequestError("Selected staff member is not active.");
        }
      }

      let candidateCopyId = data.copyId;
      if (!candidateCopyId) {
        const [nextAvailable] = await tx
          .select({ id: libraryBookCopies.id })
          .from(libraryBookCopies)
          .where(
            and(
              eq(libraryBookCopies.schoolId, schoolId),
              eq(libraryBookCopies.bookId, book.id),
              eq(libraryBookCopies.status, "AVAILABLE"),
            ),
          )
          .orderBy(asc(libraryBookCopies.accessionNumber))
          .limit(1);
        if (!nextAvailable) {
          throw new ConflictError("No available copies of this book remain for checkout.");
        }
        candidateCopyId = nextAvailable.id;
      }

      const [claimedCopy] = await tx
        .update(libraryBookCopies)
        .set({ status: "ISSUED", updatedAt: new Date() })
        .where(
          and(
            eq(libraryBookCopies.id, candidateCopyId),
            eq(libraryBookCopies.schoolId, schoolId),
            eq(libraryBookCopies.bookId, book.id),
            eq(libraryBookCopies.status, "AVAILABLE"),
          ),
        )
        .returning();

      if (!claimedCopy) {
        throw new ConflictError("This copy is not available for checkout.");
      }

      const loanId = randomUUID();
      const [created] = await tx
        .insert(libraryLoans)
        .values({
          id: loanId,
          schoolId,
          branchId: book.branchId || claimedCopy.branchId || null,
          bookId: book.id,
          copyId: claimedCopy.id,
          borrowerType: data.borrowerType,
          studentId: data.borrowerType === "STUDENT" ? data.borrowerId : null,
          teacherId: data.borrowerType === "TEACHER" ? data.borrowerId : null,
          staffId: data.borrowerType === "STAFF" ? data.borrowerId : null,
          issuedById: actor.id,
          dueDate: data.dueDate,
          status: "ISSUED",
          notes: data.notes ?? null,
        })
        .returning();

      await syncBookCopyCounts(tx, schoolId, book.id);
      return {
        ...created,
        accessionNumber: claimedCopy.accessionNumber,
        bookTitle: book.title,
      };
    });

    await recordAudit({
      action: "CREATE",
      actorId: actor.id,
      schoolId,
      entityType: "library_loan",
      entityId: loan.id,
      metadata: {
        bookId: data.bookId,
        bookTitle: loan.bookTitle,
        copyId: loan.copyId,
        accessionNumber: loan.accessionNumber,
        borrowerType: data.borrowerType,
        dueDate: data.dueDate,
      },
      ...auditContext,
    });

    return loan;
  }

  static async returnLoan(schoolId, loanId, actor, data, auditContext = {}) {
    const db = getDatabase();
    const returnedAt = new Date();
    const returnedIso = returnedAt.toISOString().slice(0, 10);

    const updatedLoan = await db.transaction(async (tx) => {
      const [loan] = await tx
        .select({
          id: libraryLoans.id,
          bookId: libraryLoans.bookId,
          copyId: libraryLoans.copyId,
          branchId: libraryLoans.branchId,
          dueDate: libraryLoans.dueDate,
          status: libraryLoans.status,
          dailyFineAmount: libraryBooks.dailyFineAmount,
          bookTitle: libraryBooks.title,
        })
        .from(libraryLoans)
        .innerJoin(
          libraryBooks,
          and(
            eq(libraryBooks.id, libraryLoans.bookId),
            eq(libraryBooks.schoolId, schoolId),
          ),
        )
        .where(
          and(eq(libraryLoans.id, loanId), eq(libraryLoans.schoolId, schoolId)),
        )
        .limit(1);

      if (!loan) throw new NotFoundError("Loan record not found.");
      if (
        actor.role === "BRANCH_ADMIN" &&
        loan.branchId &&
        loan.branchId !== actor.branchId
      ) {
        throw new ForbiddenError("You can only return books in your branch.");
      }
      if (loan.status !== "ISSUED" && loan.status !== "OVERDUE") {
        throw new ConflictError("This loan has already been returned or closed.");
      }

      const overdue = calculateOverdueMetrics({
        dueDate: loan.dueDate,
        referenceDate: returnedIso,
        dailyFineAmount: loan.dailyFineAmount,
      });
      const finalFine =
        data.fineAmountOverride !== undefined
          ? Number(data.fineAmountOverride)
          : overdue.accruedFine;

      const nextCopyStatus =
        data.condition === "LOST"
          ? "LOST"
          : data.condition === "DAMAGED"
            ? "DAMAGED"
            : "AVAILABLE";
      const nextLoanStatus = data.condition === "LOST" ? "LOST" : "RETURNED";

      const [closed] = await tx
        .update(libraryLoans)
        .set({
          status: nextLoanStatus,
          returnedAt,
          returnedById: actor.id,
          fineAmount: finalFine.toFixed(2),
          finePaid: finalFine === 0 ? true : Boolean(data.finePaid),
          ...(data.notes !== undefined ? { notes: data.notes } : {}),
          updatedAt: returnedAt,
        })
        .where(
          and(
            eq(libraryLoans.id, loanId),
            eq(libraryLoans.schoolId, schoolId),
            inArray(libraryLoans.status, ["ISSUED", "OVERDUE"]),
          ),
        )
        .returning();

      if (!closed) {
        throw new ConflictError("This loan has already been processed.");
      }

      await tx
        .update(libraryBookCopies)
        .set({
          status: nextCopyStatus,
          ...(data.condition === "DAMAGED" && data.notes
            ? { conditionNote: data.notes }
            : {}),
          updatedAt: returnedAt,
        })
        .where(
          and(
            eq(libraryBookCopies.id, loan.copyId),
            eq(libraryBookCopies.schoolId, schoolId),
          ),
        );

      await syncBookCopyCounts(tx, schoolId, loan.bookId);
      return {
        ...closed,
        bookTitle: loan.bookTitle,
        fineAmount: Number(closed.fineAmount ?? 0),
      };
    });

    await recordAudit({
      action: "UPDATE",
      actorId: actor.id,
      schoolId,
      entityType: "library_loan",
      entityId: loanId,
      metadata: {
        action: "RETURN",
        bookTitle: updatedLoan.bookTitle,
        condition: data.condition,
        fineAmount: updatedLoan.fineAmount,
        finePaid: updatedLoan.finePaid,
      },
      ...auditContext,
    });

    return updatedLoan;
  }

  static async renewLoan(schoolId, loanId, actor, data, auditContext = {}) {
    const db = getDatabase();
    const today = todayUtcIso();
    if (data.dueDate < today) {
      throw new BadRequestError("Renewed due date must be today or a future date.");
    }

    const [loan] = await db
      .select()
      .from(libraryLoans)
      .where(and(eq(libraryLoans.id, loanId), eq(libraryLoans.schoolId, schoolId)))
      .limit(1);
    if (!loan) throw new NotFoundError("Loan record not found.");
    if (
      actor.role === "BRANCH_ADMIN" &&
      loan.branchId &&
      loan.branchId !== actor.branchId
    ) {
      throw new ForbiddenError("You can only renew loans in your branch.");
    }
    if (loan.status !== "ISSUED" && loan.status !== "OVERDUE") {
      throw new ConflictError("Only active loans can be renewed.");
    }

    const [updated] = await db
      .update(libraryLoans)
      .set({
        dueDate: data.dueDate,
        status: "ISSUED",
        renewalsCount: (loan.renewalsCount || 0) + 1,
        ...(data.notes !== undefined ? { notes: data.notes } : {}),
        updatedAt: new Date(),
      })
      .where(and(eq(libraryLoans.id, loanId), eq(libraryLoans.schoolId, schoolId)))
      .returning();

    await recordAudit({
      action: "UPDATE",
      actorId: actor.id,
      schoolId,
      entityType: "library_loan",
      entityId: loanId,
      metadata: { action: "RENEW", dueDate: data.dueDate },
      ...auditContext,
    });

    return updated;
  }

  static async markFinePaid(
    schoolId,
    loanId,
    actor,
    finePaid,
    auditContext = {},
  ) {
    const db = getDatabase();
    const [loan] = await db
      .select()
      .from(libraryLoans)
      .where(and(eq(libraryLoans.id, loanId), eq(libraryLoans.schoolId, schoolId)))
      .limit(1);
    if (!loan) throw new NotFoundError("Loan record not found.");
    if (
      actor.role === "BRANCH_ADMIN" &&
      loan.branchId &&
      loan.branchId !== actor.branchId
    ) {
      throw new ForbiddenError("You can only update fines in your branch.");
    }

    const [updated] = await db
      .update(libraryLoans)
      .set({
        finePaid: Boolean(finePaid),
        updatedAt: new Date(),
      })
      .where(and(eq(libraryLoans.id, loanId), eq(libraryLoans.schoolId, schoolId)))
      .returning();

    await recordAudit({
      action: "UPDATE",
      actorId: actor.id,
      schoolId,
      entityType: "library_loan",
      entityId: loanId,
      metadata: { action: "FINE_SETTLED", finePaid: Boolean(finePaid) },
      ...auditContext,
    });

    return {
      ...updated,
      fineAmount: Number(updated.fineAmount ?? 0),
    };
  }
}
