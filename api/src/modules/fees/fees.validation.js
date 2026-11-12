import { z } from "zod";

const uuid = z.string().uuid();
const paymentAmount = z
  .string()
  .trim()
  .regex(
    /^(?:0|[1-9]\d{0,9})(?:\.\d{1,2})?$/,
    "Enter an amount with up to two decimal places.",
  )
  .refine(
    (value) => Number(value) > 0,
    "Payment amount must be greater than zero.",
  );
const mpesaAmount = z
  .string()
  .trim()
  .regex(/^[1-9]\d{0,9}$/, "M-Pesa STK Push amounts must be whole KES.")
  .refine(
    (value) => Number.isSafeInteger(Number(value)),
    "Enter a valid amount.",
  );
const mpesaPhoneNumber = z
  .string()
  .trim()
  .regex(
    /^(?:\+?254|0)(?:7|1)\d{8}$/,
    "Enter a Kenyan mobile number, such as 0712345678 or +254712345678.",
  )
  .transform((value) =>
    value.startsWith("+")
      ? value.slice(1)
      : value.startsWith("0")
        ? `254${value.slice(1)}`
        : value,
  );

export const createFeePaymentSchema = z
  .object({
    invoiceId: uuid,
    amount: paymentAmount,
    method: z.enum(["CASH", "BANK_TRANSFER", "MPESA"]),
    reference: z
      .string()
      .trim()
      .max(120)
      .regex(/^[\x20-\x7e]*$/, "Use printable characters for the reference.")
      .optional(),
  })
  .strict()
  .superRefine(({ method, reference }, context) => {
    if (method !== "CASH" && !reference) {
      context.addIssue({
        code: "custom",
        message: "A transaction reference is required for this payment method.",
        path: ["reference"],
      });
    }
  });

export const paymentIdempotencyKeySchema = z
  .string()
  .trim()
  .min(16)
  .max(255)
  .regex(/^[\x21-\x7e]+$/, "Use a printable, non-space idempotency key.");

export const initiateMpesaStkSchema = z
  .object({
    invoiceId: uuid,
    amount: mpesaAmount,
    phoneNumber: mpesaPhoneNumber,
  })
  .strict();

const stkCallbackItemSchema = z
  .object({
    Name: z.string().min(1).max(64),
    Value: z.union([z.string(), z.number()]).nullish(),
  })
  .strict();

export const mpesaCallbackSchema = z
  .object({
    Body: z
      .object({
        stkCallback: z
          .object({
            MerchantRequestID: z.string().min(1).max(128),
            CheckoutRequestID: z.string().min(1).max(128),
            ResultCode: z.number().int(),
            ResultDesc: z.string().max(512),
            CallbackMetadata: z
              .object({
                Item: z.array(stkCallbackItemSchema),
              })
              .strict()
              .optional(),
          })
          .strict(),
      })
      .strict(),
  })
  .strict();

export const mpesaCallbackParamsSchema = z
  .object({
    schoolId: uuid,
    requestId: uuid,
    callbackToken: z.string().regex(/^[a-f0-9]{64}$/),
  })
  .strict();

export const mpesaTransactionStatusRequestSchema = z
  .object({
    transactionID: z
      .string()
      .trim()
      .min(5)
      .max(32)
      .regex(/^[a-z\d]+$/i),
  })
  .strict();

export const mpesaTransactionStatusCallbackParamsSchema = z
  .object({
    schoolId: uuid,
    occasion: z.string().regex(/^TSQ_[0-9a-f-]{36}$/i),
    callbackToken: z.string().regex(/^[a-f0-9]{64}$/),
  })
  .strict();

export const mpesaTransactionStatusCallbackSchema = z
  .object({
    Result: z
      .object({
        ResultCode: z.number().int(),
        ResultDesc: z.string().max(512).optional().default(""),
        Occasion: z.string().min(1).max(64).optional(),
        TransactionID: z.string().min(1).max(32).optional(),
        TransactionStatus: z.union([z.string().max(64), z.number()]).nullish(),
      })
      .passthrough(),
  })
  .passthrough();

export const mpesaStkRequestIdSchema = uuid;
