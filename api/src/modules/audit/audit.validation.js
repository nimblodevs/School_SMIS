import { z } from "zod";

export const listAuditLogsSchema = z
  .object({
    action: z
      .enum([
        "CREATE",
        "UPDATE",
        "DELETE",
        "AUTH_LOGIN_SUCCESS",
        "AUTH_LOGIN_FAILED",
        "AUTH_REFRESH_TOKEN_REUSE",
        "AUTH_LOGOUT",
        "PASSWORD_CHANGED",
        "PASSWORD_CHANGE_FAILED",
        "ACCOUNT_LOCKED",
        "IMPERSONATION_STARTED",
        "IMPERSONATED_ACTION",
        "IMPERSONATION_ENDED",
        "PAYMENT_RECORDED",
        "PAYMENT_ALLOCATED",
        "PAYMENT_REFUNDED",
        "INVOICE_ISSUED",
        "PAYROLL_PROCESSED",
        "INVITE",
      ])
      .optional(),
    category: z
      .enum([
        "all",
        "library",
        "admissions",
        "transitions",
        "settings",
        "finance",
        "users",
        "security",
      ])
      .optional(),
    search: z.string().trim().max(120).optional(),
    from: z.coerce.date().optional(),
    to: z.coerce.date().optional(),
    page: z.coerce.number().int().min(1).default(1),
    pageSize: z.coerce.number().int().min(1).max(100).default(50),
  })
  .refine(({ from, to }) => !from || !to || from.getTime() <= to.getTime(), {
    message: "The start date must be before the end date",
    path: ["from"],
  });
