import {
  getDatabase,
  isDatabaseMocked,
  setDatabaseRlsContext,
  withDatabaseContext,
} from "../db/client.js";

const PUBLIC_AUTH_PATHS = new Set([
  "/api/v1/auth/login",
  "/api/v1/auth/verify-login-otp",
  "/api/v1/auth/resend-login-otp",
  "/api/v1/auth/google",
  "/api/v1/auth/forgot-password",
  "/api/v1/auth/verify-otp",
  "/api/v1/auth/verify-email",
  "/api/v1/auth/reset-password",
  "/api/v1/auth/refresh",
]);

export function requestOperations(req) {
  const path = `${req.baseUrl ?? ""}${req.path ?? ""}`;
  const callbackMatch = path.match(
    /^\/api\/v1\/fees\/mpesa\/callback\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\/[a-f0-9]{64}$/i,
  );
  const transactionStatusCallbackMatch = path.match(
    /^\/api\/v1\/fees\/mpesa\/transaction-status\/callback\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\/TSQ_[0-9a-f-]{36}\/[a-f0-9]{64}$/i,
  );
  return {
    authOperation: PUBLIC_AUTH_PATHS.has(path) && req.method === "POST",
    onboardingOperation:
      [
        "/api/v1/onboarding/school",
        "/api/v1/onboarding/school/wizard",
      ].includes(path) && req.method === "POST",
    schoolLookup:
      [
        "/api/v1/onboarding/availability",
        "/api/v1/onboarding/school-code",
        "/api/v1/transitions/verify",
      ].includes(path) && req.method === "GET",
    ...(callbackMatch || transactionStatusCallbackMatch
      ? { schoolId: (callbackMatch || transactionStatusCallbackMatch)[1] }
      : {}),
  };
}

function waitForResponse(response) {
  return new Promise((resolve) => {
    const cleanup = () => {
      response.off("finish", finish);
      response.off("close", finish);
    };
    const finish = () => {
      cleanup();
      resolve();
    };
    response.once("finish", finish);
    response.once("close", finish);
  });
}

export async function rlsContextMiddleware(req, res, next) {
  if (isDatabaseMocked()) {
    next();
    return;
  }

  try {
    await getDatabase().transaction(async (transaction) =>
      withDatabaseContext(transaction, async () => {
        const responseComplete = waitForResponse(res);
        const operations = requestOperations(req);
        await setDatabaseRlsContext({
          schoolId: operations.schoolId ?? null,
          userId: null,
          isSuperAdmin: false,
          ...operations,
        });
        next();
        await responseComplete;
      }),
    );
  } catch (error) {
    next(error);
  }
}
