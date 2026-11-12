import { describe, expect, it } from "vitest";
import {
  buildSeedFeeStudents,
  buildSeedFees,
  FEES_SEED_RECORD_COUNT,
} from "../seed/fees.seed.js";
import { seedUuid } from "../seed/seed.utils.js";

describe("fees seed data", () => {
  const schoolId = seedUuid("test-fees-school");
  const students = buildSeedFeeStudents(schoolId);
  const input = {
    schoolId,
    students,
    actorId: seedUuid("test-fees-actor"),
    now: new Date("2026-10-31T12:00:00.000Z"),
  };

  it("builds repeatable, school-scoped demo students, invoices and payment allocations", () => {
    const first = buildSeedFees(input);
    const second = buildSeedFees(input);

    expect(students).toHaveLength(FEES_SEED_RECORD_COUNT);
    expect(first).toEqual(second);
    expect(first.invoices).toHaveLength(FEES_SEED_RECORD_COUNT);
    expect(first.payments).toHaveLength(5);
    expect(first.allocations).toHaveLength(first.payments.length);
    expect(new Set(first.invoices.map(({ invoiceNumber }) => invoiceNumber)).size)
      .toBe(FEES_SEED_RECORD_COUNT);
    expect(
      new Set(first.payments.map(({ reference }) => reference)).size,
    ).toBe(first.payments.length);
    expect(
      first.invoices.every(
        ({ schoolId: rowSchoolId, studentId }) =>
          rowSchoolId === schoolId &&
          students.some(({ id }) => id === studentId),
      ),
    ).toBe(true);

    for (const invoice of first.invoices) {
      expect(Number(invoice.amountPaid) + Number(invoice.balance)).toBe(
        Number(invoice.amount),
      );
    }
    for (const allocation of first.allocations) {
      const payment = first.payments.find(
        ({ id }) => id === allocation.paymentId,
      );
      const invoice = first.invoices.find(
        ({ id }) => id === allocation.invoiceId,
      );
      expect(payment).toBeDefined();
      expect(invoice).toBeDefined();
      expect(allocation.amount).toBe(payment.amount);
      expect(allocation.amount).toBe(invoice.amountPaid);
    }
  });

  it("covers outstanding, partial, paid, overdue and multiple payment methods", () => {
    const data = buildSeedFees(input);

    expect(new Set(data.invoices.map(({ status }) => status))).toEqual(
      new Set(["OVERDUE", "PARTIALLY_PAID", "PAID", "UNPAID"]),
    );
    expect(new Set(data.payments.map(({ method }) => method))).toEqual(
      new Set(["MPESA", "CASH", "BANK_TRANSFER"]),
    );
  });

  it("requires a school and students to build invoice records", () => {
    expect(() => buildSeedFees({ schoolId, students: [] })).toThrow(
      "A school and at least one student are required",
    );
  });
});
