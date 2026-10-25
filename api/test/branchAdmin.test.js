import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import {
  auditActionEnum,
  branchAdminTitleEnum,
  roleEnum,
} from "../src/db/schema.js";
import {
  userHasModuleAccess,
  userHasPermission,
} from "../src/middlewares/roleMiddleware.js";
import {
  createBranchAdminSchema,
  updateUserSchema,
  updateUserStatusSchema,
} from "../src/modules/users/user.validation.js";
import { isRoleCompatibleWithProfile } from "../src/modules/users/user.service.js";

describe("branch administrator role", () => {
  it("adds branch admin and title choices to their database enums", () => {
    expect(roleEnum.enumValues).toContain("BRANCH_ADMIN");
    expect(branchAdminTitleEnum.enumValues).toEqual([
      "HEAD_TEACHER",
      "PRINCIPAL",
      "BRANCH_ADMIN",
    ]);
  });

  it("uses a supported audit action for account status changes", () => {
    expect(auditActionEnum.enumValues).toContain("UPDATE");
  });

  it.each(["HEAD_TEACHER", "PRINCIPAL", "BRANCH_ADMIN"])(
    "validates branch admin account details for %s",
    (branchAdminTitle) => {
      const result = createBranchAdminSchema.safeParse({
        username: "branch.admin",
        email: "admin@example.com",
        fullName: "Branch Administrator",
        schoolId: "c6e0288a-1395-5bd4-9dfd-d7c24508f550",
        branchId: "dbe0188a-1395-5bd4-9dfd-d7c24508f550",
        branchAdminTitle,
      });

      expect(result.success).toBe(true);
    },
  );

  it("rejects branch admin accounts without an assigned branch or valid title", () => {
    const result = createBranchAdminSchema.safeParse({
      username: "branch.admin",
      email: "admin@example.com",
      fullName: "Branch Administrator",
      branchAdminTitle: "MANAGER",
    });

    expect(result.success).toBe(false);
  });

  it("grants branch operations without school-wide finance or payroll access", () => {
    const branchAdmin = { role: "BRANCH_ADMIN" };

    expect(userHasModuleAccess(branchAdmin, "STUDENTS")).toBe(true);
    expect(userHasModuleAccess(branchAdmin, "REPORTS")).toBe(true);
    expect(userHasModuleAccess(branchAdmin, "FEES")).toBe(false);
    expect(userHasModuleAccess(branchAdmin, "PAYROLL")).toBe(false);
    expect(userHasPermission(branchAdmin, "users:create")).toBe(true);
    expect(userHasPermission(branchAdmin, "users:read")).toBe(true);
    expect(userHasPermission(branchAdmin, "users:update")).toBe(true);
    expect(userHasPermission(branchAdmin, "fees:approve")).toBe(false);
    expect(userHasPermission(branchAdmin, "payroll:process")).toBe(false);
  });

  it("requires an authorized school administrator to create branch admin accounts", async () => {
    const response = await request(createApp())
      .post("/api/v1/users/branch-admins")
      .send({});

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe("UNAUTHORIZED");
  });

  it("validates role and account updates without exposing super-admin assignment", () => {
    expect(
      updateUserSchema.safeParse({
        fullName: "Updated User",
        branchId: null,
      }).success,
    ).toBe(true);
    expect(
      updateUserSchema.safeParse({
        role: "ADMIN",
      }).success,
    ).toBe(true);
    expect(
      updateUserSchema.safeParse({
        role: "MANAGER",
        branchId: "dbe0188a-1395-4bd4-9dfd-d7c24508f550",
      }).success,
    ).toBe(true);
    expect(
      updateUserSchema.safeParse({
        role: "SUPER_ADMIN",
      }).success,
    ).toBe(false);
    expect(updateUserSchema.safeParse({ firstName: "Updated" }).success).toBe(
      false,
    );
    expect(
      updateUserSchema.safeParse({
        firstName: "Updated",
        lastName: "Person",
      }).success,
    ).toBe(true);
    expect(updateUserStatusSchema.safeParse({ isActive: false }).success).toBe(
      true,
    );
    expect(
      updateUserStatusSchema.safeParse({ isActive: "false" }).success,
    ).toBe(false);
  });

  it("limits assignable roles to the account's existing profile type", () => {
    expect(isRoleCompatibleWithProfile("EMPLOYEE", "MANAGER")).toBe(true);
    expect(isRoleCompatibleWithProfile("EMPLOYEE", "BURSAR")).toBe(true);
    expect(isRoleCompatibleWithProfile("EMPLOYEE", "BRANCH_ADMIN")).toBe(false);
    expect(isRoleCompatibleWithProfile("STUDENT", "TEACHER")).toBe(false);
    expect(isRoleCompatibleWithProfile("PARENT", "STUDENT")).toBe(false);
    expect(isRoleCompatibleWithProfile("ADMINISTRATION", "BRANCH_ADMIN")).toBe(
      true,
    );
  });

  it("requires authentication to list or update school users", async () => {
    const app = createApp();
    const [list, update, status] = await Promise.all([
      request(app).get("/api/v1/auth/users"),
      request(app)
        .patch("/api/v1/users/00000000-0000-4000-8000-000000000000")
        .send({ fullName: "Updated User" }),
      request(app)
        .patch("/api/v1/users/00000000-0000-4000-8000-000000000000/status")
        .send({ isActive: false }),
    ]);

    expect(list.status).toBe(401);
    expect(update.status).toBe(401);
    expect(status.status).toBe(401);
  });
});
