import "dotenv/config";
import { pathToFileURL } from "node:url";
import { and, asc, eq, inArray, sql } from "drizzle-orm";
import { closeDatabase, getDatabase } from "../src/db/client.js";
import {
  invoices,
  paymentAllocations,
  payments,
  schools,
  students,
  users,
} from "../src/db/schema.js";
import { SEED_FIRST_NAMES, SEED_LAST_NAMES } from "./data.js";
import { seedUuid, sequence } from "./seed.utils.js";

export const FEES_SEED_RECORD_COUNT = 8;

const invoiceProfiles = [
  { amount: 12000, amountPaid: 0, dueOffset: -45, status: "OVERDUE" },
  { amount: 15000, amountPaid: 5000, dueOffset: 15, status: "PARTIALLY_PAID" },
  { amount: 18000, amountPaid: 18000, dueOffset: -5, status: "PAID" },
  { amount: 9500, amountPaid: 0, dueOffset: 30, status: "UNPAID" },
  { amount: 22000, amountPaid: 10000, dueOffset: -12, status: "PARTIALLY_PAID" },
  { amount: 12500, amountPaid: 12500, dueOffset: 45, status: "PAID" },
  { amount: 17500, amountPaid: 0, dueOffset: 5, status: "UNPAID" },
  { amount: 20000, amountPaid: 7000, dueOffset: -25, status: "PARTIALLY_PAID" },
];

const paymentMethods = ["MPESA", "CASH", "BANK_TRANSFER", "MPESA", "CASH"];

function offsetDate(date, days) {
  const result = new Date(date);
  result.setUTCDate(result.getUTCDate() + days);
  return result;
}

function dateOnly(date) {
  return date.toISOString().slice(0, 10);
}

export function buildSeedFeeStudents(schoolId) {
  if (!schoolId) throw new Error("A school is required to build fees seed data.");

  return Array.from({ length: FEES_SEED_RECORD_COUNT }, (_, index) => {
    const label = sequence(index + 1);
    return {
      id: seedUuid(`fees-student:${schoolId}:${label}`),
      schoolId,
      firstName: SEED_FIRST_NAMES[index % SEED_FIRST_NAMES.length],
      lastName: SEED_LAST_NAMES[(index + 4) % SEED_LAST_NAMES.length],
      admissionNo: `SEED-FEE-${label}`,
      admissionDate: dateOnly(offsetDate(new Date("2024-01-08T00:00:00.000Z"), index)),
    };
  });
}

export function buildSeedFees({
  schoolId,
  students: studentRows,
  actorId = null,
  now = new Date(),
}) {
  if (!schoolId || !Array.isArray(studentRows) || !studentRows.length) {
    throw new Error(
      "A school and at least one student are required to build fees seed data.",
    );
  }

  const year = now.getUTCFullYear();
  const seededInvoices = [];
  const seededPayments = [];
  const allocations = [];

  studentRows.slice(0, FEES_SEED_RECORD_COUNT).forEach((student, index) => {
    const label = sequence(index + 1);
    const profile = invoiceProfiles[index % invoiceProfiles.length];
    const invoiceId = seedUuid(`fees-invoice:${schoolId}:${label}`);
    const issuedAt = offsetDate(now, -90 + index);
    const dueDate = offsetDate(now, profile.dueOffset);
    const balance = profile.amount - profile.amountPaid;
    const invoice = {
      id: invoiceId,
      schoolId,
      studentId: student.id,
      invoiceNumber: `SEED-INV-${year}-${label}`,
      amount: String(profile.amount),
      amountPaid: String(profile.amountPaid),
      balance: String(balance),
      dueDate: dateOnly(dueDate),
      status: profile.status,
      issuedAt,
      createdAt: issuedAt,
    };
    seededInvoices.push(invoice);

    if (profile.amountPaid > 0) {
      const paymentId = seedUuid(`fees-payment:${schoolId}:${label}`);
      const transactionDate = offsetDate(now, -60 + index);
      const reference = `SEED-FEE-PAY-${year}-${label}`;
      seededPayments.push({
        id: paymentId,
        schoolId,
        studentId: student.id,
        recordedById: actorId,
        amount: String(profile.amountPaid),
        method: paymentMethods[index % paymentMethods.length],
        status: "COMPLETED",
        reference,
        transactionDate,
        notes: "Sample payment created by the fees development seed.",
        createdAt: transactionDate,
      });
      allocations.push({
        id: seedUuid(`fees-allocation:${schoolId}:${label}`),
        schoolId,
        paymentId,
        invoiceId,
        amount: String(profile.amountPaid),
        status: "ACTIVE",
        allocatedAt: transactionDate,
      });
    }
  });

  return {
    invoices: seededInvoices,
    payments: seededPayments,
    allocations,
  };
}

export async function seedFees(database, schoolId, now = new Date()) {
  if (
    !schoolId ||
    !/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(schoolId)
  ) {
    throw new Error("Set FEES_SEED_SCHOOL_ID to the current school's UUID.");
  }

  return database.transaction(async (tx) => {
    await tx.execute(sql`select set_config('app.is_super_admin', 'true', true)`);

    const [school] = await tx
      .select({ id: schools.id })
      .from(schools)
      .where(eq(schools.id, schoolId))
      .limit(1);
    if (!school) throw new Error(`School ${schoolId} was not found.`);

    const demoStudents = buildSeedFeeStudents(schoolId);
    await tx
      .insert(students)
      .values(demoStudents)
      .onConflictDoUpdate({
        target: students.id,
        set: {
          schoolId,
          firstName: sql`excluded.first_name`,
          lastName: sql`excluded.last_name`,
          admissionNo: sql`excluded.admission_no`,
          admissionDate: sql`excluded.admission_date`,
        },
      });

    const [actor] = await tx
      .select({ id: users.id })
      .from(users)
      .where(
        and(
          eq(users.schoolId, schoolId),
          eq(users.isActive, true),
          inArray(users.role, ["ADMIN", "BRANCH_ADMIN", "MANAGER", "BURSAR"]),
        ),
      )
      .orderBy(asc(users.createdAt), asc(users.id))
      .limit(1);

    const data = buildSeedFees({
      schoolId,
      students: demoStudents,
      actorId: actor?.id ?? null,
      now,
    });

    await tx
      .insert(invoices)
      .values(data.invoices)
      .onConflictDoUpdate({
        target: invoices.id,
        set: {
          studentId: sql`excluded.student_id`,
          invoiceNumber: sql`excluded.invoice_number`,
          amount: sql`excluded.amount`,
          amountPaid: sql`excluded.amount_paid`,
          balance: sql`excluded.balance`,
          dueDate: sql`excluded.due_date`,
          status: sql`excluded.status`,
          issuedAt: sql`excluded.issued_at`,
        },
      });

    await tx
      .insert(payments)
      .values(data.payments)
      .onConflictDoUpdate({
        target: payments.id,
        set: {
          studentId: sql`excluded.student_id`,
          recordedById: sql`excluded.recorded_by_id`,
          amount: sql`excluded.amount`,
          method: sql`excluded.method`,
          status: sql`excluded.status`,
          reference: sql`excluded.reference`,
          transactionDate: sql`excluded.transaction_date`,
          notes: sql`excluded.notes`,
        },
      });

    await tx
      .insert(paymentAllocations)
      .values(data.allocations)
      .onConflictDoUpdate({
        target: paymentAllocations.id,
        set: {
          paymentId: sql`excluded.payment_id`,
          invoiceId: sql`excluded.invoice_id`,
          amount: sql`excluded.amount`,
          status: sql`excluded.status`,
          allocatedAt: sql`excluded.allocated_at`,
        },
      });

    const storedStudents = await tx
      .select({ id: students.id })
      .from(students)
      .where(
        and(
          eq(students.schoolId, schoolId),
          inArray(
            students.id,
            demoStudents.map(({ id }) => id),
          ),
        ),
      );
    const storedInvoices = await tx
      .select({ id: invoices.id })
      .from(invoices)
      .where(
        and(
          eq(invoices.schoolId, schoolId),
          inArray(
            invoices.id,
            data.invoices.map(({ id }) => id),
          ),
        ),
      );
    const storedPayments = await tx
      .select({ id: payments.id })
      .from(payments)
      .where(
        and(
          eq(payments.schoolId, schoolId),
          inArray(
            payments.id,
            data.payments.map(({ id }) => id),
          ),
        ),
      );
    const storedAllocations = await tx
      .select({ id: paymentAllocations.id })
      .from(paymentAllocations)
      .where(
        and(
          eq(paymentAllocations.schoolId, schoolId),
          inArray(
            paymentAllocations.id,
            data.allocations.map(({ id }) => id),
          ),
        ),
      );

    if (
      storedStudents.length !== demoStudents.length ||
      storedInvoices.length !== data.invoices.length ||
      storedPayments.length !== data.payments.length ||
      storedAllocations.length !== data.allocations.length
    ) {
      throw new Error("The fees seed did not persist all expected records.");
    }

    return {
      studentCount: storedStudents.length,
      invoiceCount: storedInvoices.length,
      paymentCount: storedPayments.length,
      allocationCount: storedAllocations.length,
    };
  });
}

async function main() {
  if (process.env.NODE_ENV === "production") {
    throw new Error("Refusing to seed fees data in production.");
  }

  const result = await seedFees(
    getDatabase(),
    process.env.FEES_SEED_SCHOOL_ID,
  );
  console.info(
    `Ensured ${result.studentCount} demo students, ${result.invoiceCount} invoices, ${result.paymentCount} payments, and ${result.allocationCount} allocations.`,
  );
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    await main();
  } catch (error) {
    console.error("Fees seed failed:", error);
    process.exitCode = 1;
  } finally {
    try {
      await closeDatabase();
    } catch (error) {
      console.error("Failed to close the database connection:", error);
      process.exitCode = 1;
    }
  }
}
