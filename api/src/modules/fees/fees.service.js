import { desc, eq, sql } from "drizzle-orm";
import { getDatabase } from "../../db/client.js";
import { invoices, payments, students } from "../../db/schema.js";
import { ForbiddenError } from "../../shared/errors/AppError.js";

function toNumber(value) {
  if (value === null || value === undefined || value === "") return 0;
  const normalized =
    typeof value === "string" ? Number.parseFloat(value) : Number(value);
  return Number.isFinite(normalized) ? normalized : 0;
}

function studentFullName(student) {
  if (!student) return "Unassigned student";
  return (
    [student.firstName, student.middleName, student.lastName]
      .filter(Boolean)
      .join(" ") || "Unassigned student"
  );
}

export class FeesService {
  static async summary(schoolId, actor) {
    if (
      !["ADMIN", "SUPER_ADMIN", "MANAGER", "BURSAR"].includes(actor.role) &&
      !(actor.role === "STAFF" && actor.modulePermissions?.includes("FEES"))
    ) {
      throw new ForbiddenError("You do not have access to the fees module");
    }

    const database = getDatabase();
    const [invoiceSummary] = await database
      .select({
        totalInvoices: sql`count(*)::int`,
        totalInvoiced: sql`coalesce(sum(${invoices.amount}), 0)::numeric`,
        totalCollected: sql`coalesce(sum(${invoices.amountPaid}), 0)::numeric`,
        totalOutstanding: sql`coalesce(sum(${invoices.balance}), 0)::numeric`,
        overdueInvoices: sql`count(*) filter (where ${invoices.status} != 'PAID' and ${invoices.balance} > 0 and ${invoices.dueDate} is not null and ${invoices.dueDate} < current_date)::int`,
        dueSoonInvoices: sql`count(*) filter (where ${invoices.status} != 'PAID' and ${invoices.balance} > 0 and ${invoices.dueDate} is not null and ${invoices.dueDate} <= current_date + interval '30 days')::int`,
      })
      .from(invoices)
      .where(eq(invoices.schoolId, schoolId));

    const [paymentSummary] = await database
      .select({
        totalPayments: sql`coalesce(sum(${payments.amount}), 0)::numeric`,
        paymentCount: sql`count(*)::int`,
      })
      .from(payments)
      .where(eq(payments.schoolId, schoolId));

    const recentInvoices = await database
      .select({
        id: invoices.id,
        invoiceNumber: invoices.invoiceNumber,
        amount: invoices.amount,
        amountPaid: invoices.amountPaid,
        balance: invoices.balance,
        status: invoices.status,
        dueDate: invoices.dueDate,
        issuedAt: invoices.issuedAt,
        studentName: sql`concat(${students.firstName}, ' ', ${students.lastName})`,
      })
      .from(invoices)
      .leftJoin(students, eq(students.id, invoices.studentId))
      .where(eq(invoices.schoolId, schoolId))
      .orderBy(desc(invoices.issuedAt))
      .limit(8);

    const recentPayments = await database
      .select({
        id: payments.id,
        amount: payments.amount,
        method: payments.method,
        status: payments.status,
        reference: payments.reference,
        transactionDate: payments.transactionDate,
        studentName: sql`concat(${students.firstName}, ' ', ${students.lastName})`,
      })
      .from(payments)
      .leftJoin(students, eq(students.id, payments.studentId))
      .where(eq(payments.schoolId, schoolId))
      .orderBy(desc(payments.transactionDate))
      .limit(8);

    return {
      summary: {
        totalInvoices: Number(invoiceSummary?.totalInvoices ?? 0),
        totalInvoiced: toNumber(invoiceSummary?.totalInvoiced),
        totalCollected: toNumber(invoiceSummary?.totalCollected),
        totalOutstanding: toNumber(invoiceSummary?.totalOutstanding),
        dueSoonInvoices: Number(invoiceSummary?.dueSoonInvoices ?? 0),
        overdueInvoices: Number(invoiceSummary?.overdueInvoices ?? 0),
        totalPayments: toNumber(paymentSummary?.totalPayments),
        paymentCount: Number(paymentSummary?.paymentCount ?? 0),
      },
      invoices: recentInvoices.map((invoice) => ({
        ...invoice,
        amount: toNumber(invoice.amount),
        amountPaid: toNumber(invoice.amountPaid),
        balance: toNumber(invoice.balance),
        studentName: studentFullName({
          firstName: invoice.studentName?.split(" ")?.[0] ?? "",
          middleName: "",
          lastName: invoice.studentName?.split(" ")?.slice(1).join(" ") ?? "",
        }),
      })),
      payments: recentPayments.map((payment) => ({
        ...payment,
        amount: toNumber(payment.amount),
        studentName: studentFullName({
          firstName: payment.studentName?.split(" ")?.[0] ?? "",
          middleName: "",
          lastName: payment.studentName?.split(" ")?.slice(1).join(" ") ?? "",
        }),
      })),
    };
  }

  static async listInvoices(schoolId, actor, { page = 1, pageSize = 10 } = {}) {
    if (
      !["ADMIN", "SUPER_ADMIN", "MANAGER", "BURSAR"].includes(actor.role) &&
      !(actor.role === "STAFF" && actor.modulePermissions?.includes("FEES"))
    ) {
      throw new ForbiddenError("You do not have access to the fees module");
    }

    const normalizedPage = Number.isFinite(Number(page)) ? Number(page) : 1;
    const normalizedPageSize = Number.isFinite(Number(pageSize)) ? Number(pageSize) : 10;
    const safePage = Math.max(1, normalizedPage);
    const safePageSize = Math.min(100, Math.max(1, normalizedPageSize));

    const database = getDatabase();
    const [countRow] = await database
      .select({ total: sql`count(*)::int` })
      .from(invoices)
      .where(eq(invoices.schoolId, schoolId));

    const rows = await database
      .select({
        id: invoices.id,
        invoiceNumber: invoices.invoiceNumber,
        amount: invoices.amount,
        amountPaid: invoices.amountPaid,
        balance: invoices.balance,
        status: invoices.status,
        dueDate: invoices.dueDate,
        issuedAt: invoices.issuedAt,
        studentName: sql`concat(${students.firstName}, ' ', ${students.lastName})`,
      })
      .from(invoices)
      .leftJoin(students, eq(students.id, invoices.studentId))
      .where(eq(invoices.schoolId, schoolId))
      .orderBy(desc(invoices.issuedAt))
      .limit(safePageSize)
      .offset((safePage - 1) * safePageSize);

    return {
      invoices: rows.map((row) => ({
        ...row,
        amount: toNumber(row.amount),
        amountPaid: toNumber(row.amountPaid),
        balance: toNumber(row.balance),
        studentName: studentFullName({
          firstName: row.studentName?.split(" ")?.[0] ?? "",
          middleName: "",
          lastName: row.studentName?.split(" ")?.slice(1).join(" ") ?? "",
        }),
      })),
      total: Number(countRow?.total ?? 0),
      page: safePage,
      pageSize: safePageSize,
      totalPages: Math.max(1, Math.ceil((Number(countRow?.total ?? 0) || 0) / safePageSize)),
    };
  }

  static async listPayments(schoolId, actor, { page = 1, pageSize = 10 } = {}) {
    if (
      !["ADMIN", "SUPER_ADMIN", "MANAGER", "BURSAR"].includes(actor.role) &&
      !(actor.role === "STAFF" && actor.modulePermissions?.includes("FEES"))
    ) {
      throw new ForbiddenError("You do not have access to the fees module");
    }

    const normalizedPage = Number.isFinite(Number(page)) ? Number(page) : 1;
    const normalizedPageSize = Number.isFinite(Number(pageSize)) ? Number(pageSize) : 10;
    const safePage = Math.max(1, normalizedPage);
    const safePageSize = Math.min(100, Math.max(1, normalizedPageSize));

    const database = getDatabase();
    const [countRow] = await database
      .select({ total: sql`count(*)::int` })
      .from(payments)
      .where(eq(payments.schoolId, schoolId));

    const rows = await database
      .select({
        id: payments.id,
        amount: payments.amount,
        method: payments.method,
        status: payments.status,
        reference: payments.reference,
        transactionDate: payments.transactionDate,
        studentName: sql`concat(${students.firstName}, ' ', ${students.lastName})`,
      })
      .from(payments)
      .leftJoin(students, eq(students.id, payments.studentId))
      .where(eq(payments.schoolId, schoolId))
      .orderBy(desc(payments.transactionDate))
      .limit(safePageSize)
      .offset((safePage - 1) * safePageSize);

    return {
      payments: rows.map((row) => ({
        ...row,
        amount: toNumber(row.amount),
        studentName: studentFullName({
          firstName: row.studentName?.split(" ")?.[0] ?? "",
          middleName: "",
          lastName: row.studentName?.split(" ")?.slice(1).join(" ") ?? "",
        }),
      })),
      total: Number(countRow?.total ?? 0),
      page: safePage,
      pageSize: safePageSize,
      totalPages: Math.max(1, Math.ceil((Number(countRow?.total ?? 0) || 0) / safePageSize)),
    };
  }
}
