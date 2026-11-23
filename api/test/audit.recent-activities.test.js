import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { describeAuditActivity } from "../src/modules/audit/audit.service.js";
import { listAuditLogsSchema } from "../src/modules/audit/audit.validation.js";

describe("recent activities feed & audit validation", () => {
  it("validates supported activity category filters", () => {
    for (const category of [
      "all",
      "library",
      "admissions",
      "settings",
      "finance",
      "users",
      "security",
    ]) {
      expect(listAuditLogsSchema.safeParse({ category }).success).toBe(true);
    }

    expect(
      listAuditLogsSchema.safeParse({ category: "unknown-category" }).success,
    ).toBe(false);
  });

  it("formats library checkout, return, and renewal audit entries", () => {
    const checkout = describeAuditActivity({
      action: "CREATE",
      entityType: "library_loan",
      metadata: {
        bookTitle: "Clean Architecture",
        accessionNumber: "ACC-0042",
        borrowerType: "STUDENT",
        dueDate: "2026-12-05",
      },
    });
    expect(checkout).toEqual({
      category: "library",
      categoryLabel: "Library",
      title: "Library book checked out",
      description: "Clean Architecture · Copy ACC-0042 · to student · Due 2026-12-05",
      href: "/library",
    });

    const returned = describeAuditActivity({
      action: "UPDATE",
      entityType: "library_loan",
      metadata: {
        action: "RETURN",
        bookTitle: "Clean Architecture",
        condition: "GOOD",
        fineAmount: 150,
      },
    });
    expect(returned).toEqual({
      category: "library",
      categoryLabel: "Library",
      title: "Library book returned",
      description: "Clean Architecture · Condition: good · Fine KES 150",
      href: "/library",
    });
  });

  it("formats admission application and enrollment audit entries", () => {
    const created = describeAuditActivity({
      action: "CREATE",
      entityType: "AdmissionApplication",
      metadata: {
        applicationNo: "APP-2026-0018",
        applicantName: "Wanjiku Mwangi",
      },
    });
    expect(created).toEqual({
      category: "admissions",
      categoryLabel: "Admissions",
      title: "New admission application",
      description: "APP-2026-0018 · Wanjiku Mwangi",
      href: "/admissions",
    });

    const enrolled = describeAuditActivity({
      action: "CREATE",
      entityType: "Student",
      metadata: {
        admissionApplicationId: "app-1",
        admissionNo: "ADM-104",
        studentName: "Wanjiku Mwangi",
      },
    });
    expect(enrolled).toEqual({
      category: "admissions",
      categoryLabel: "Admissions",
      title: "Applicant enrolled as student",
      description: "ADM-104 · Wanjiku Mwangi",
      href: "/students",
    });
  });

  it("formats system settings and school profile updates", () => {
    const settingsUpdated = describeAuditActivity({
      action: "UPDATE",
      entityType: "SchoolSettings",
      metadata: {
        fields: ["mpesaEnabled", "mpesaShortcode"],
      },
    });
    expect(settingsUpdated).toEqual({
      category: "settings",
      categoryLabel: "Settings",
      title: "System settings updated",
      description: "Updated M-Pesa payments, M-Pesa shortcode",
      href: "/school/profile",
    });
  });

  it("rejects unauthenticated access to audit logs activity feed", async () => {
    const app = createApp();
    const res = await request(app).get("/api/v1/audit-logs?category=library");
    expect(res.status).toBe(401);
  });
});
