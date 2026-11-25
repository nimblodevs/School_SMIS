import "dotenv/config";
import { generateKeyPairSync, randomBytes } from "node:crypto";
import { z } from "zod";
import { parseTrustProxy } from "./trust-proxy.js";

function normalizePem(value) {
  return value?.replaceAll("\\n", "\n");
}

let testKeyPair;

function getTestKeyPair() {
  testKeyPair ??= generateKeyPairSync("rsa", {
    modulusLength: 2048,
    privateKeyEncoding: { type: "pkcs8", format: "pem" },
    publicKeyEncoding: { type: "spki", format: "pem" },
  });
  return testKeyPair;
}

const isProduction = (process.env.NODE_ENV || "development") === "production";

const envSchema = z.object({
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  NODE_ENV: z
    .enum(["development", "production", "test"])
    .default("development"),
  DATABASE_URL: z.string().url().optional(),
  JWT_PRIVATE_KEY: z.string().optional(),
  JWT_PUBLIC_KEY: z.string().optional(),
  JWT_EXPIRES_IN: z.string().default("10m"),
  REFRESH_TOKEN_EXPIRES_DAYS: z.coerce
    .number()
    .int()
    .min(1)
    .max(90)
    .default(30),
  JWT_ISSUER: z.string().default("school-smis-api"),
  JWT_AUDIENCE: z.string().default("school-smis-client"),
  CLIENT_ORIGINS: z.string().default("http://localhost:3000"),
  // Base URL used when building a school's portal address during onboarding.
  SCHOOL_PORTAL_BASE_URL: z.string().url().default("https://schools.smis.app"),
  LOCAL_UPLOAD_DIR: z.string().default("./uploads"),
  TRUST_PROXY: z
    .preprocess(
      (value, context) => {
        try {
          return parseTrustProxy(value);
        } catch (error) {
          context.addIssue({ code: "custom", message: error.message });
          return z.NEVER;
        }
      },
      z.union([
        z.boolean(),
        z.number().int().nonnegative(),
        z.string().min(1),
        z.array(z.string().min(1)),
      ]),
    )
    .default(false),
  LOGIN_MAX_ATTEMPTS: z.coerce.number().int().min(1).max(20).default(5),
  LOGIN_LOCKOUT_MINUTES: z.coerce.number().int().min(1).max(1440).default(15),
  LOGIN_RATE_LIMIT_WINDOW_MINUTES: z.coerce
    .number()
    .int()
    .min(1)
    .max(1440)
    .default(15),
  LOGIN_RATE_LIMIT_PER_IP: z.coerce.number().int().min(1).max(100).default(10),
  REFRESH_RATE_LIMIT_PER_IP: z.coerce
    .number()
    .int()
    .min(1)
    .max(300)
    .default(30),
  LOGIN_RATE_LIMIT_PER_IDENTIFIER: z.coerce
    .number()
    .int()
    .min(1)
    .max(100)
    .default(5),
  OTP_MAX_ATTEMPTS: z.coerce.number().int().min(1).max(20).default(10),
  OTP_RATE_LIMIT_PER_USER: z.coerce.number().int().min(1).max(100).default(10),
  OTP_RESEND_LIMIT: z.coerce.number().int().min(1).max(20).default(3),
  OTP_RESEND_WINDOW_MINUTES: z.coerce
    .number()
    .int()
    .min(1)
    .max(1440)
    .default(10),
  LOG_LEVEL: z
    .enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"])
    .default("info"),
  GOOGLE_CLIENT_ID: z.string().optional(),
  MPESA_ENVIRONMENT: z.enum(["sandbox", "production"]).default("sandbox"),
  MPESA_CONSUMER_KEY: z.string().min(1).optional(),
  MPESA_CONSUMER_SECRET: z.string().min(1).optional(),
  MPESA_SHORTCODE: z.string().regex(/^\d{5,7}$/).optional(),
  MPESA_PASSKEY: z.string().min(1).optional(),
  MPESA_CALLBACK_URL: z.string().url().optional(),
  MPESA_INITIATOR_NAME: z.string().min(1).optional(),
  MPESA_INITIATOR_PASSWORD: z.string().min(1).optional(),
  MPESA_CERTIFICATE_PATH: z.string().min(1).optional(),
  MPESA_TRANSACTION_STATUS_RESULT_URL: z.string().url().optional(),
  MPESA_TRANSACTION_STATUS_TIMEOUT_URL: z.string().url().optional(),
  MPESA_CALLBACK_ALLOWED_IPS: z
    .string()
    .default(
      "196.201.214.200,196.201.214.206,196.201.213.114,196.201.214.207,196.201.214.208,196.201.214.209",
    ),
  MPESA_TRANSACTION_TYPE: z
    .enum(["CustomerPayBillOnline", "CustomerBuyGoodsOnline"])
    .default("CustomerPayBillOnline"),
  SMTP_HOST: z.string().optional(),
  SMTP_PORT: z.coerce.number().int().optional(),
  SMTP_USER: z.string().optional(),
  SMTP_PASSWORD: z.string().optional(),
  SMTP_FROM: z.string().optional(),
  GMAIL_HOST: z.string().optional(),
  GMAIL_PORT: z.coerce.number().int().min(1).max(65535).optional(),
  GMAIL_USER: z.string().optional(),
  GMAIL_PASSWORD: z.string().optional(),
  GMAIL_FROM: z.string().optional(),
  OUTLOOK_HOST: z.string().optional(),
  OUTLOOK_PORT: z.coerce.number().int().min(1).max(65535).optional(),
  OUTLOOK_USER: z.string().optional(),
  OUTLOOK_PASSWORD: z.string().optional(),
  OUTLOOK_FROM: z.string().optional(),
  PASSWORD_RESET_OTP_MINUTES: z.coerce
    .number()
    .int()
    .min(1)
    .max(30)
    .default(10),
  LOGIN_OTP_MINUTES: z.coerce.number().int().min(1).max(10).default(3),
  AUTH_OTP_PEPPER: z.string().min(32).optional(),
  // Neon Object Storage (AWS_* credential vars are read from process.env by the Files SDK adapter).
  OBJECT_STORAGE_BUCKET: z.string().default("assets"),
  OTEL_SERVICE_NAME: z.string().default("school-smis-api"),
  OTEL_EXPORTER_OTLP_ENDPOINT: z.string().url().optional(),
  SMS_PROVIDER: z.string().default("stub"),
  SMS_API_KEY: z.string().optional(),
  SMS_SENDER_ID: z.string().default("SchoolSMIS"),
  SMS_WEBHOOK_URL: z.string().url().optional(),
  DOC_VERIFICATION_SECRET: z.string().optional(),
  STAFF_PII_SECRET: z.string().optional(),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error("Invalid environment variables:", parsed.error.format());
  process.exit(1);
}

export const env = parsed.data;

// Keep legacy Gmail variable names working while SMTP_* remains canonical.
env.SMTP_HOST ??= env.GMAIL_HOST;
env.SMTP_USER ??= env.GMAIL_USER;
env.SMTP_PASSWORD ??= env.GMAIL_PASSWORD;

const hasBothJwtKeys = Boolean(env.JWT_PRIVATE_KEY && env.JWT_PUBLIC_KEY);
const hasOneJwtKey =
  Boolean(env.JWT_PRIVATE_KEY) !== Boolean(env.JWT_PUBLIC_KEY);
const jwtPrivateKey = normalizePem(env.JWT_PRIVATE_KEY);
const jwtPublicKey = normalizePem(env.JWT_PUBLIC_KEY);

if (hasOneJwtKey) {
  console.error(
    "Set both JWT_PRIVATE_KEY and JWT_PUBLIC_KEY, or omit both.",
  );
  process.exit(1);
}

if (!hasBothJwtKeys) {
  if (isProduction) {
    console.warn(
      "[AI Studio] JWT_PRIVATE_KEY and JWT_PUBLIC_KEY not configured — using ephemeral RSA keys.",
    );
  }
  Object.defineProperties(env, {
    JWT_PRIVATE_KEY: {
      configurable: true,
      get: () => jwtPrivateKey ?? getTestKeyPair().privateKey,
    },
    JWT_PUBLIC_KEY: {
      configurable: true,
      get: () => jwtPublicKey ?? getTestKeyPair().publicKey,
    },
  });
} else {
  env.JWT_PRIVATE_KEY = jwtPrivateKey;
  env.JWT_PUBLIC_KEY = jwtPublicKey;
}

let ephemeralVerificationSecret;
const configuredVerificationSecret = env.DOC_VERIFICATION_SECRET?.trim();
if (!configuredVerificationSecret) {
  if (isProduction) {
    console.warn(
      "[AI Studio] DOC_VERIFICATION_SECRET not configured — using ephemeral HMAC secret.",
    );
  }
  Object.defineProperty(env, "DOC_VERIFICATION_SECRET", {
    configurable: true,
    get: () => {
      ephemeralVerificationSecret ??= randomBytes(32).toString("hex");
      return ephemeralVerificationSecret;
    },
  });
} else {
  env.DOC_VERIFICATION_SECRET = configuredVerificationSecret;
}

let ephemeralStaffPiiSecret;
const configuredStaffPiiSecret = env.STAFF_PII_SECRET?.trim();
if (!configuredStaffPiiSecret) {
  if (isProduction) {
    console.warn(
      "[AI Studio] STAFF_PII_SECRET not configured — using ephemeral encryption secret.",
    );
  }
  Object.defineProperty(env, "STAFF_PII_SECRET", {
    configurable: true,
    get: () => {
      ephemeralStaffPiiSecret ??= randomBytes(32).toString("hex");
      return ephemeralStaffPiiSecret;
    },
  });
} else {
  env.STAFF_PII_SECRET = configuredStaffPiiSecret;
}
