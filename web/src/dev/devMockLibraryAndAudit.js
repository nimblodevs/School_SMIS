// [DEV MOCK - DELETE AFTER DEVELOPMENT]
// Mock handlers for Library, Attendance summary, and Audit Logs.

import {
  BRANCH_MAIN_ID,
  BRANCH_WEST_ID,
  computeLibrarySummaryData,
  computeOverdue,
  decorateBooks,
  isoDaysFromToday,
  isoMinutesAgo,
  prependAuditActivity,
  readStore,
  saveStore,
} from "./devMockStore.js";

export const devMockAttendanceApi = {
  getRecentSummary({ branchId, date } = {}) {
    const todayIso = date || isoDaysFromToday(0);
    const allGroups = [
      {
        id: "dev-stream-8n",
        streamId: "dev-stream-8n",
        className: "Grade 8",
        streamName: "North",
        label: "Grade 8 · North",
        branchId: BRANCH_MAIN_ID,
        branchName: "Main Campus · Karen",
        totalMarked: 42,
        presentCount: 40,
        absentCount: 1,
        lateCount: 1,
        excusedCount: 0,
        presentRate: 95.2,
        absentRate: 2.4,
        lastMarkedAt: isoMinutesAgo(18),
      },
      {
        id: "dev-stream-7e",
        streamId: "dev-stream-7e",
        className: "Grade 7",
        streamName: "East",
        label: "Grade 7 · East",
        branchId: BRANCH_MAIN_ID,
        branchName: "Main Campus · Karen",
        totalMarked: 44,
        presentCount: 41,
        absentCount: 2,
        lateCount: 0,
        excusedCount: 1,
        presentRate: 93.2,
        absentRate: 4.5,
        lastMarkedAt: isoMinutesAgo(27),
      },
      {
        id: "dev-stream-6w",
        streamId: "dev-stream-6w",
        className: "Grade 6",
        streamName: "West",
        label: "Grade 6 · West",
        branchId: BRANCH_WEST_ID,
        branchName: "Westlands Prep Campus",
        totalMarked: 38,
        presentCount: 37,
        absentCount: 1,
        lateCount: 0,
        excusedCount: 0,
        presentRate: 97.4,
        absentRate: 2.6,
        lastMarkedAt: isoMinutesAgo(35),
      },
      {
        id: "dev-stream-5c",
        streamId: "dev-stream-5c",
        className: "Grade 5",
        streamName: "Central",
        label: "Grade 5 · Central",
        branchId: BRANCH_MAIN_ID,
        branchName: "Main Campus · Karen",
        totalMarked: 40,
        presentCount: 36,
        absentCount: 3,
        lateCount: 1,
        excusedCount: 0,
        presentRate: 90.0,
        absentRate: 7.5,
        lastMarkedAt: isoMinutesAgo(52),
      },
      {
        id: "dev-stream-4s",
        streamId: "dev-stream-4s",
        className: "Grade 4",
        streamName: "South",
        label: "Grade 4 · South",
        branchId: BRANCH_WEST_ID,
        branchName: "Westlands Prep Campus",
        totalMarked: 36,
        presentCount: 35,
        absentCount: 0,
        lateCount: 1,
        excusedCount: 0,
        presentRate: 97.2,
        absentRate: 0,
        lastMarkedAt: isoMinutesAgo(64),
      },
    ];

    const groups =
      branchId && branchId !== "all"
        ? allGroups.filter((g) => g.branchId === branchId)
        : allGroups;

    const totals = groups.reduce(
      (acc, g) => ({
        totalMarked: acc.totalMarked + g.totalMarked,
        presentCount: acc.presentCount + g.presentCount,
        absentCount: acc.absentCount + g.absentCount,
        lateCount: acc.lateCount + g.lateCount,
        excusedCount: acc.excusedCount + g.excusedCount,
      }),
      {
        totalMarked: 0,
        presentCount: 0,
        absentCount: 0,
        lateCount: 0,
        excusedCount: 0,
      },
    );

    const presentRate =
      totals.totalMarked > 0
        ? Math.round((totals.presentCount / totals.totalMarked) * 1000) / 10
        : 0;
    const absentRate =
      totals.totalMarked > 0
        ? Math.round((totals.absentCount / totals.totalMarked) * 1000) / 10
        : 0;

    return {
      date: todayIso,
      latestRecordedDate: todayIso,
      activeEnrolledCount: 1210,
      totals: {
        ...totals,
        presentRate,
        absentRate,
      },
      groups,
    };
  },
};

export const devMockAuditApi = {
  listAuditLogs(filters = {}) {
    const store = readStore();
    const {
      category = "all",
      action = "all",
      search = "",
      from = "",
      to = "",
      page = 1,
      pageSize = 50,
    } = filters;

    const filtered = store.auditLogs.filter((item) => {
      if (category && category !== "all") {
        if (item.activity?.category !== category) return false;
      }
      if (action && action !== "all" && item.action !== action) {
        return false;
      }
      const createdDay = String(item.createdAt || "").slice(0, 10);
      if (from && createdDay < from) return false;
      if (to && createdDay > to) return false;
      if (search?.trim()) {
        const q = search.trim().toLowerCase();
        const hay = [
          item.actorName,
          item.action,
          item.entityType,
          item.activity?.title,
          item.activity?.description,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const total = filtered.length;
    const start = (Math.max(1, Number(page)) - 1) * Number(pageSize);
    const sliced = filtered.slice(start, start + Number(pageSize));

    return {
      success: true,
      data: {
        logs: sliced,
        total,
        page: Number(page),
        pageSize: Number(pageSize),
        totalPages: Math.max(1, Math.ceil(total / Number(pageSize))),
      },
    };
  },
};

export const devMockLibraryApi = {
  getSummary({ branchId } = {}) {
    return computeLibrarySummaryData(readStore(), branchId);
  },

  listCategories({ includeInactive = false } = {}) {
    const store = readStore();
    const categories = store.categories
      .filter((cat) => includeInactive || cat.isActive)
      .map((cat) => ({
        ...cat,
        bookCount: store.books.filter((b) => b.categoryId === cat.id).length,
      }));
    return { categories };
  },

  createCategory(body) {
    const store = readStore();
    const created = {
      id: `dev-cat-${Date.now()}`,
      name: body.name,
      code: body.code || "",
      description: body.description || "",
      isActive: true,
    };
    store.categories.push(created);
    prependAuditActivity(store, {
      action: "CREATE",
      entityType: "library_category",
      entityId: created.id,
      activity: {
        category: "library",
        categoryLabel: "Library",
        title: "Library category created",
        description: created.name,
        href: "/library",
      },
    });
    saveStore(store);
    return created;
  },

  updateCategory(categoryId, body) {
    const store = readStore();
    const cat = store.categories.find((c) => c.id === categoryId);
    if (!cat) throw new Error("Category not found.");
    Object.assign(cat, body);
    saveStore(store);
    return cat;
  },

  listBooks({
    branchId,
    page = 1,
    pageSize = 12,
    search = "",
    searchBy = "all",
    categoryId = "",
    subjectArea = "",
    availability = "all",
    sort = "title_asc",
  } = {}) {
    const store = readStore();
    const decorated = decorateBooks(store, branchId);
    const filtered = decorated.filter((book) => {
      if (categoryId && book.categoryId !== categoryId) return false;
      if (subjectArea?.trim()) {
        const sub = String(book.subjectArea || "").toLowerCase();
        if (!sub.includes(subjectArea.trim().toLowerCase())) return false;
      }
      if (availability === "available" && book.availableCopies < 1) return false;
      if (availability === "out" && book.availableCopies >= book.totalCopies) {
        return false;
      }
      if (search?.trim()) {
        const q = search.trim().toLowerCase();
        const strippedQuery = q.replace(/[-\s]/g, "");
        const rawIsbn = String(book.isbn || "").toLowerCase();
        const strippedIsbn = rawIsbn.replace(/[-\s]/g, "");
        const matchesIsbn =
          rawIsbn.includes(q) ||
          (strippedQuery.length > 0 && strippedIsbn.includes(strippedQuery));
        const matchesTitle =
          String(book.title || "").toLowerCase().includes(q) ||
          String(book.subtitle || "").toLowerCase().includes(q);
        const matchesAuthor = String(book.author || "").toLowerCase().includes(q);

        if (searchBy === "isbn") {
          if (!matchesIsbn) return false;
        } else if (searchBy === "title") {
          if (!matchesTitle) return false;
        } else if (searchBy === "author") {
          if (!matchesAuthor) return false;
        } else {
          const matchesOther = [
            book.subjectArea,
            book.shelfLocation,
            book.categoryName,
          ]
            .filter(Boolean)
            .join(" ")
            .toLowerCase()
            .includes(q);
          if (!matchesTitle && !matchesAuthor && !matchesIsbn && !matchesOther) {
            return false;
          }
        }
      }
      return true;
    });

    const sorted = [...filtered].sort((a, b) => {
      if (sort === "title_desc") {
        return String(b.title).localeCompare(String(a.title));
      }
      if (sort === "author_asc") {
        return (
          String(a.author).localeCompare(String(b.author)) ||
          String(a.title).localeCompare(String(b.title))
        );
      }
      if (sort === "available_desc") {
        return (
          Number(b.availableCopies) - Number(a.availableCopies) ||
          String(a.title).localeCompare(String(b.title))
        );
      }
      if (sort === "newest") {
        return String(b.id).localeCompare(String(a.id));
      }
      return String(a.title).localeCompare(String(b.title));
    });

    const total = sorted.length;
    const start = (Math.max(1, Number(page)) - 1) * Number(pageSize);
    return {
      items: sorted.slice(start, start + Number(pageSize)),
      pagination: {
        page: Number(page),
        pageSize: Number(pageSize),
        total,
        totalPages: Math.max(1, Math.ceil(total / Number(pageSize))),
      },
    };
  },

  getBook(bookId) {
    const store = readStore();
    const book = decorateBooks(store).find((b) => b.id === bookId);
    if (!book) throw new Error("Book not found.");
    const copies = store.copies.filter((c) => c.bookId === bookId);
    return { ...book, copies };
  },

  createBook(body) {
    const store = readStore();
    const category = store.categories.find((c) => c.id === body.categoryId);
    const id = `dev-book-${Date.now()}`;
    const created = {
      id,
      title: body.title,
      subtitle: body.subtitle || "",
      author: body.author,
      isbn: body.isbn || "",
      categoryId: body.categoryId || null,
      categoryName: category?.name || "General",
      publisher: body.publisher || "",
      publicationYear: body.publicationYear || null,
      edition: body.edition || "",
      subjectArea: body.subjectArea || "",
      gradeLevel: body.gradeLevel || "",
      shelfLocation: body.shelfLocation || "Shelf A-01",
      dailyFineAmount: Number(body.dailyFineAmount || 0),
      branchId: BRANCH_MAIN_ID,
      isActive: true,
      description: body.description || "",
    };
    store.books.unshift(created);

    const initialCount = Math.max(1, Number(body.initialCopies || 1));
    const prefix = (body.accessionPrefix || "LIB").toUpperCase();
    for (let i = 1; i <= initialCount; i += 1) {
      store.copies.push({
        id: `dev-copy-${Date.now()}-${i}`,
        bookId: id,
        accessionNumber: `${prefix}-${String(Date.now()).slice(-4)}-${String(i).padStart(2, "0")}`,
        barcode: "",
        condition: "NEW",
        status: "AVAILABLE",
        notes: "",
        activeLoan: null,
      });
    }

    prependAuditActivity(store, {
      action: "CREATE",
      entityType: "library_book",
      entityId: id,
      activity: {
        category: "library",
        categoryLabel: "Library",
        title: "Book added to library catalog",
        description: `${created.title} · ${initialCount} ${initialCount === 1 ? "copy" : "copies"}`,
        href: "/library",
      },
    });
    saveStore(store);
    return created;
  },

  updateBook(bookId, body) {
    const store = readStore();
    const book = store.books.find((b) => b.id === bookId);
    if (!book) throw new Error("Book not found.");
    const category = store.categories.find((c) => c.id === body.categoryId);
    Object.assign(book, body, {
      categoryName: category?.name || book.categoryName || "General",
    });
    saveStore(store);
    return book;
  },

  addCopies(bookId, body) {
    const store = readStore();
    const book = store.books.find((b) => b.id === bookId);
    if (!book) throw new Error("Book not found.");
    const qty = Math.max(1, Number(body.count ?? body.quantity ?? 1));
    const prefix = (body.accessionPrefix || "LIB").toUpperCase();
    const added = [];
    for (let i = 1; i <= qty; i += 1) {
      const copy = {
        id: `dev-copy-${Date.now()}-${i}`,
        bookId,
        accessionNumber: `${prefix}-${String(Date.now()).slice(-4)}-${String(i).padStart(2, "0")}`,
        barcode: "",
        condition: body.condition || "GOOD",
        conditionNote: body.conditionNote || "",
        acquiredDate: isoDaysFromToday(0),
        status: "AVAILABLE",
        notes: body.notes || "",
        activeLoan: null,
      };
      store.copies.push(copy);
      added.push(copy);
    }
    saveStore(store);
    return { copies: added };
  },

  updateCopy(copyId, body) {
    const store = readStore();
    const copy = store.copies.find((c) => c.id === copyId);
    if (!copy) throw new Error("Book copy not found.");
    Object.assign(copy, body);
    saveStore(store);
    return copy;
  },

  listBorrowers({ type = "STUDENT", search = "", limit = 40 } = {}) {
    const store = readStore();
    const pool = store.borrowers[type] || [];
    const q = search?.trim().toLowerCase();
    const filtered = q
      ? pool.filter(
          (b) =>
            b.name.toLowerCase().includes(q) ||
            b.identifier.toLowerCase().includes(q),
        )
      : pool;
    const borrowers = filtered.slice(0, limit).map((b) => ({
      ...b,
      fullName: b.fullName || b.name,
    }));
    return { borrowers };
  },

  listLoans({
    branchId,
    page = 1,
    pageSize = 15,
    search = "",
    status = "ACTIVE",
    borrowerType = "all",
  } = {}) {
    const store = readStore();
    const items = store.loans
      .map((loan) => {
        const book = store.books.find((b) => b.id === loan.bookId);
        const copy = store.copies.find((c) => c.id === loan.copyId);
        if (!book) return null;
        if (branchId && branchId !== "all" && book.branchId !== branchId) {
          return null;
        }
        const isOpen = loan.status === "ISSUED" || loan.status === "OVERDUE";
        const overdue = isOpen
          ? computeOverdue(loan.dueDate, book.dailyFineAmount)
          : { isOverdue: false, daysOverdue: 0, accruedFine: 0 };
        const computedStatus =
          isOpen && overdue.isOverdue ? "OVERDUE" : loan.status;

        return {
          ...loan,
          status: computedStatus,
          bookTitle: book.title,
          bookAuthor: book.author,
          accessionNumber: copy?.accessionNumber || "LIB-001",
          daysOverdue: overdue.daysOverdue,
          estimatedFine: overdue.accruedFine,
        };
      })
      .filter(Boolean)
      .filter((loan) => {
        if (borrowerType !== "all" && loan.borrowerType !== borrowerType) {
          return false;
        }
        if (status === "ACTIVE") {
          if (!["ISSUED", "OVERDUE"].includes(loan.status)) return false;
        } else if (status !== "all" && loan.status !== status) {
          return false;
        }
        if (search?.trim()) {
          const q = search.trim().toLowerCase();
          const hay = [
            loan.bookTitle,
            loan.accessionNumber,
            loan.borrowerName,
            loan.borrowerIdentifier,
          ]
            .filter(Boolean)
            .join(" ")
            .toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      });

    const total = items.length;
    const start = (Math.max(1, Number(page)) - 1) * Number(pageSize);
    return {
      items: items.slice(start, start + Number(pageSize)),
      pagination: {
        page: Number(page),
        pageSize: Number(pageSize),
        total,
        totalPages: Math.max(1, Math.ceil(total / Number(pageSize))),
      },
    };
  },

  issueLoan(body) {
    const store = readStore();
    const copy = store.copies.find(
      (c) =>
        (body.copyId && c.id === body.copyId) ||
        (!body.copyId && c.bookId === body.bookId && c.status === "AVAILABLE"),
    );
    if (!copy || copy.status !== "AVAILABLE") {
      throw new Error("No available copy found to issue.");
    }
    const book = store.books.find((b) => b.id === copy.bookId);
    const pool = store.borrowers[body.borrowerType] || [];
    const borrower = pool.find((b) => b.id === body.borrowerId);
    if (!borrower) throw new Error("Select a valid borrower.");

    const loan = {
      id: `dev-loan-${Date.now()}`,
      bookId: book.id,
      copyId: copy.id,
      borrowerType: body.borrowerType,
      borrowerId: borrower.id,
      borrowerName: borrower.name,
      borrowerIdentifier: borrower.identifier,
      issueDate: isoDaysFromToday(0),
      dueDate: body.dueDate || isoDaysFromToday(14),
      returnDate: null,
      status: "ISSUED",
      finePaid: false,
      fineAmount: 0,
      notes: body.notes || "",
    };

    copy.status = "ISSUED";
    copy.activeLoan = {
      id: loan.id,
      borrowerName: borrower.name,
      dueDate: loan.dueDate,
    };
    store.loans.unshift(loan);

    prependAuditActivity(store, {
      action: "CREATE",
      entityType: "library_loan",
      entityId: loan.id,
      activity: {
        category: "library",
        categoryLabel: "Library",
        title: "Library book checked out",
        description: `${book.title} · Copy ${copy.accessionNumber} · to ${String(
          body.borrowerType,
        ).toLowerCase()} · Due ${loan.dueDate}`,
        href: "/library",
      },
    });
    saveStore(store);
    return { ...loan, accessionNumber: copy.accessionNumber };
  },

  returnLoan(loanId, body = {}) {
    const store = readStore();
    const loan = store.loans.find((l) => l.id === loanId);
    if (!loan) throw new Error("Loan record not found.");
    const book = store.books.find((b) => b.id === loan.bookId);
    const copy = store.copies.find((c) => c.id === loan.copyId);
    const overdue = computeOverdue(loan.dueDate, book?.dailyFineAmount);

    const isLost = body.condition === "LOST" || Boolean(body.markLost);
    const isDamaged = body.condition === "DAMAGED";
    const resolvedFine =
      body.fineAmountOverride !== undefined
        ? Number(body.fineAmountOverride)
        : body.fineAmount !== undefined
          ? Number(body.fineAmount)
          : overdue.accruedFine;

    loan.status = isLost ? "LOST" : "RETURNED";
    loan.returnDate = isoDaysFromToday(0);
    loan.fineAmount = resolvedFine;
    loan.finePaid = resolvedFine === 0 ? true : Boolean(body.finePaid);
    if (body.notes) loan.notes = body.notes;

    if (copy) {
      copy.status = isLost ? "LOST" : isDamaged ? "DAMAGED" : "AVAILABLE";
      const nextCondition = body.condition || body.returnCondition;
      if (nextCondition) copy.condition = nextCondition;
      copy.activeLoan = null;
    }

    prependAuditActivity(store, {
      action: "UPDATE",
      entityType: "library_loan",
      entityId: loan.id,
      activity: {
        category: "library",
        categoryLabel: "Library",
        title: isLost ? "Library copy reported lost" : "Library book returned",
        description: `${book?.title || "Book"} · Copy ${copy?.accessionNumber || ""}`,
        href: "/library",
      },
    });
    saveStore(store);
    return loan;
  },

  renewLoan(loanId, body = {}) {
    const store = readStore();
    const loan = store.loans.find((l) => l.id === loanId);
    if (!loan) throw new Error("Loan record not found.");
    const book = store.books.find((b) => b.id === loan.bookId);
    loan.dueDate = body.dueDate || isoDaysFromToday(14);
    loan.status = "ISSUED";
    const copy = store.copies.find((c) => c.id === loan.copyId);
    if (copy?.activeLoan) copy.activeLoan.dueDate = loan.dueDate;

    prependAuditActivity(store, {
      action: "UPDATE",
      entityType: "library_loan",
      entityId: loan.id,
      activity: {
        category: "library",
        categoryLabel: "Library",
        title: "Library loan renewed",
        description: `${book?.title || "Book"} · Extended to ${loan.dueDate}`,
        href: "/library",
      },
    });
    saveStore(store);
    return loan;
  },

  markFinePaid(loanId, finePaid) {
    const store = readStore();
    const loan = store.loans.find((l) => l.id === loanId);
    if (!loan) throw new Error("Loan record not found.");
    loan.finePaid = Boolean(finePaid);
    saveStore(store);
    return loan;
  },
};
