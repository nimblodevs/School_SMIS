import { describe, expect, it } from "vitest";
import request from "supertest";
import { createApp } from "../src/app.js";
import { userHasModuleAccess, userHasPermission } from "../src/middlewares/roleMiddleware.js";
import { calculateOverdueMetrics } from "../src/modules/library/library.service.js";
import {
  createBookSchema,
  createCategorySchema,
  issueLoanSchema,
  listBooksSchema,
  renewLoanSchema,
  returnLoanSchema,
  updateCopySchema,
} from "../src/modules/library/library.validation.js";

const app = createApp();
const sampleId = "11111111-1111-4111-8111-111111111111";

describe("library module", () => {
  it("requires authentication for all library endpoints", async () => {
    const requests = [
      request(app).get("/api/v1/library/summary"),
      request(app).get("/api/v1/library/categories"),
      request(app).post("/api/v1/library/categories").send({ name: "Textbooks" }),
      request(app).get("/api/v1/library/books"),
      request(app).post("/api/v1/library/books").send({ title: "Math", author: "Author" }),
      request(app).get(`/api/v1/library/books/${sampleId}`),
      request(app).patch(`/api/v1/library/books/${sampleId}`).send({ title: "Updated" }),
      request(app).post(`/api/v1/library/books/${sampleId}/copies`).send({ count: 2 }),
      request(app).patch(`/api/v1/library/copies/${sampleId}`).send({ status: "MAINTENANCE" }),
      request(app).get("/api/v1/library/borrowers"),
      request(app).get("/api/v1/library/loans"),
      request(app).post("/api/v1/library/loans").send({}),
      request(app).post(`/api/v1/library/loans/${sampleId}/return`).send({}),
      request(app).post(`/api/v1/library/loans/${sampleId}/renew`).send({ dueDate: "2026-12-30" }),
      request(app).patch(`/api/v1/library/loans/${sampleId}/fine`).send({ finePaid: true }),
    ];

    const responses = await Promise.all(requests);
    for (const response of responses) {
      expect(response.status).toBe(401);
    }
  });

  it("enforces role and staff module permissions for LIBRARY", () => {
    expect(userHasModuleAccess({ role: "ADMIN" }, "LIBRARY")).toBe(true);
    expect(userHasModuleAccess({ role: "BRANCH_ADMIN" }, "LIBRARY")).toBe(true);
    expect(userHasModuleAccess({ role: "MANAGER" }, "LIBRARY")).toBe(true);
    expect(userHasModuleAccess({ role: "TEACHER" }, "LIBRARY")).toBe(true);
    expect(userHasModuleAccess({ role: "STUDENT" }, "LIBRARY")).toBe(true);
    expect(userHasModuleAccess({ role: "PARENT" }, "LIBRARY")).toBe(false);
    expect(
      userHasModuleAccess({ role: "STAFF", modulePermissions: ["LIBRARY"] }, "LIBRARY"),
    ).toBe(true);
    expect(
      userHasModuleAccess({ role: "STAFF", modulePermissions: ["FEES"] }, "LIBRARY"),
    ).toBe(false);

    expect(userHasPermission({ role: "TEACHER" }, "library:read")).toBe(true);
    expect(userHasPermission({ role: "TEACHER" }, "library:update")).toBe(false);
    expect(userHasPermission({ role: "STUDENT" }, "library:read")).toBe(true);
    expect(userHasPermission({ role: "STUDENT" }, "library:create")).toBe(false);
    expect(
      userHasPermission({ role: "STAFF", modulePermissions: ["LIBRARY"] }, "library:update"),
    ).toBe(true);
  });

  it("validates book, category, copy, and loan payloads", () => {
    expect(
      createCategorySchema.safeParse({ name: "CBC Readers", code: "cbc" }).success,
    ).toBe(true);
    expect(createCategorySchema.safeParse({ name: "A" }).success).toBe(false);

    const parsedBook = createBookSchema.parse({
      title: "Integrated Science Grade 7",
      author: "K. Mwangi",
      initialCopies: "3",
      dailyFineAmount: "25",
    });
    expect(parsedBook.initialCopies).toBe(3);
    expect(parsedBook.dailyFineAmount).toBe(25);

    const parsedCatalogFilter = listBooksSchema.parse({
      search: "9789966461230",
      searchBy: "isbn",
      subjectArea: "English Literature",
      availability: "available",
      sort: "author_asc",
    });
    expect(parsedCatalogFilter.searchBy).toBe("isbn");
    expect(parsedCatalogFilter.subjectArea).toBe("English Literature");
    expect(parsedCatalogFilter.sort).toBe("author_asc");
    expect(
      listBooksSchema.safeParse({ searchBy: "invalid_field" }).success,
    ).toBe(false);

    expect(
      updateCopySchema.safeParse({ status: "DAMAGED", conditionNote: "Loose spine" }).success,
    ).toBe(true);
    expect(updateCopySchema.safeParse({}).success).toBe(false);

    expect(
      issueLoanSchema.safeParse({
        bookId: sampleId,
        borrowerType: "STUDENT",
        borrowerId: sampleId,
        dueDate: "2026-12-01",
      }).success,
    ).toBe(true);
    expect(
      issueLoanSchema.safeParse({
        bookId: sampleId,
        borrowerType: "STUDENT",
        borrowerId: sampleId,
        dueDate: "2026-02-30",
      }).success,
    ).toBe(false);

    expect(
      returnLoanSchema.parse({ condition: "GOOD", finePaid: true }).condition,
    ).toBe("GOOD");
    expect(
      renewLoanSchema.safeParse({ dueDate: "2026-12-15" }).success,
    ).toBe(true);
  });

  it("calculates overdue days and daily fines accurately", () => {
    expect(
      calculateOverdueMetrics({
        dueDate: "2026-11-21",
        referenceDate: "2026-11-21",
        dailyFineAmount: 20,
      }),
    ).toEqual({ isOverdue: false, daysOverdue: 0, accruedFine: 0 });

    expect(
      calculateOverdueMetrics({
        dueDate: "2026-11-25",
        referenceDate: "2026-11-21",
        dailyFineAmount: 20,
      }),
    ).toEqual({ isOverdue: false, daysOverdue: 0, accruedFine: 0 });

    expect(
      calculateOverdueMetrics({
        dueDate: "2026-11-16",
        referenceDate: "2026-11-21",
        dailyFineAmount: 25,
      }),
    ).toEqual({ isOverdue: true, daysOverdue: 5, accruedFine: 125 });
  });
});
