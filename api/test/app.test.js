import { describe, expect, it } from "vitest";
import request from "supertest";
import { createApp } from "../src/app.js";

describe("application configuration", () => {
  it("accepts TRUST_PROXY=false without parsing it as an IP address", () => {
    const original = process.env.TRUST_PROXY;
    process.env.TRUST_PROXY = "false";

    try {
      expect(createApp().get("trust proxy")).toBe(false);
    } finally {
      if (original === undefined) delete process.env.TRUST_PROXY;
      else process.env.TRUST_PROXY = original;
    }
  });

  it("does not allow TRUST_PROXY=true to trust every proxy", () => {
    const original = process.env.TRUST_PROXY;
    process.env.TRUST_PROXY = "true";

    try {
      expect(() => createApp()).toThrow("TRUST_PROXY=true is not allowed");
    } finally {
      if (original === undefined) delete process.env.TRUST_PROXY;
      else process.env.TRUST_PROXY = original;
    }
  });

  it("mounts the modular auth API and validates login requests before database access", async () => {
    const response = await request(createApp())
      .post("/api/v1/auth/login")
      .send({});

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("BAD_REQUEST");
  });

  it("mounts academic setup endpoints under the admissions API", async () => {
    const [
      yearsResponse,
      applicationSummaryResponse,
      createYearResponse,
      deleteYearResponse,
      deleteClassResponse,
      deleteStreamResponse,
    ] = await Promise.all([
      request(createApp()).get("/api/v1/admissions/academic-years"),
      request(createApp()).get("/api/v1/admissions/applications/summary"),
      request(createApp()).post("/api/v1/admissions/academic-years").send({
        name: "2027",
        startDate: "2027-01-01",
        endDate: "2027-12-31",
      }),
      request(createApp()).delete(
        "/api/v1/admissions/academic-years/00000000-0000-4000-8000-000000000001",
      ),
      request(createApp()).delete(
        "/api/v1/admissions/classes/00000000-0000-4000-8000-000000000001",
      ),
      request(createApp()).delete(
        "/api/v1/admissions/streams/00000000-0000-4000-8000-000000000001",
      ),
    ]);

    expect(yearsResponse.status).toBe(401);
    expect(yearsResponse.body.error.code).toBe("UNAUTHORIZED");
    expect(applicationSummaryResponse.status).toBe(401);
    expect(applicationSummaryResponse.body.error.code).toBe("UNAUTHORIZED");
    expect(createYearResponse.status).toBe(401);
    expect(createYearResponse.body.error.code).toBe("UNAUTHORIZED");
    expect(deleteYearResponse.status).toBe(401);
    expect(deleteYearResponse.body.error.code).toBe("UNAUTHORIZED");
    expect(deleteClassResponse.status).toBe(401);
    expect(deleteClassResponse.body.error.code).toBe("UNAUTHORIZED");
    expect(deleteStreamResponse.status).toBe(401);
    expect(deleteStreamResponse.body.error.code).toBe("UNAUTHORIZED");
  });

  it("allows cross-origin school profile PATCH requests", async () => {
    const response = await request(createApp())
      .options("/api/v1/schools/school-id")
      .set("Origin", "http://localhost:5173")
      .set("Access-Control-Request-Method", "PATCH");

    expect(response.status).toBe(204);
    expect(response.headers["access-control-allow-methods"]).toContain("PATCH");
  });

  it("allows the payment idempotency header in cross-origin requests", async () => {
    const response = await request(createApp())
      .options("/api/v1/fees/payments")
      .set("Origin", "http://localhost:5173")
      .set("Access-Control-Request-Method", "POST")
      .set("Access-Control-Request-Headers", "content-type,idempotency-key");

    expect(response.status).toBe(204);
    expect(
      response.headers["access-control-allow-headers"].toLowerCase(),
    ).toContain("idempotency-key");
  });

  it("does not mount the removed compatibility auth and school routes", async () => {
    const authResponse = await request(createApp())
      .post("/api/auth/login")
      .send({});
    const schoolsResponse = await request(createApp()).get("/api/schools");

    expect(authResponse.status).toBe(404);
    expect(schoolsResponse.status).toBe(404);
  });

  it("requires authentication for availability and school submissions", async () => {
    const app = createApp();
    const [response, submitResponse] = await Promise.all([
      request(app).get("/api/v1/onboarding/availability?slug=green-school"),
      request(app).post("/api/v1/onboarding/school").send({}),
    ]);

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe("UNAUTHORIZED");
    expect(submitResponse.status).toBe(401);
    expect(submitResponse.body.error.code).toBe("UNAUTHORIZED");
  });

  it("mounts the public school-code preview under the versioned onboarding API", async () => {
    const response = await request(createApp()).get(
      "/api/v1/onboarding/school-code",
    );

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("BAD_REQUEST");
  });

  it("requires authentication to record a fee payment", async () => {
    const response = await request(createApp())
      .post("/api/v1/fees/payments")
      .set("Idempotency-Key", "request-123456789")
      .send({
        invoiceId: "c6e0288a-1395-5bd4-9dfd-d7c24508f550",
        amount: "100.00",
        method: "CASH",
      });

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe("UNAUTHORIZED");
  });

  it("requires authentication to start and check M-Pesa STK payments", async () => {
    const app = createApp();
    const [startResponse, statusResponse, activeResponse] = await Promise.all([
      request(app)
        .post("/api/v1/fees/mpesa/stk-push")
        .set("Idempotency-Key", "request-123456789")
        .send({
          invoiceId: "c6e0288a-1395-5bd4-9dfd-d7c24508f550",
          amount: "100",
          phoneNumber: "0712345678",
        }),
      request(app).get(
        "/api/v1/fees/mpesa/requests/00000000-0000-4000-8000-000000000001",
      ),
      request(app).get(
        "/api/v1/fees/mpesa/invoices/00000000-0000-4000-8000-000000000001/active-request",
      ),
    ]);

    expect(startResponse.status).toBe(401);
    expect(startResponse.body.error.code).toBe("UNAUTHORIZED");
    expect(statusResponse.status).toBe(401);
    expect(statusResponse.body.error.code).toBe("UNAUTHORIZED");
    expect(activeResponse.status).toBe(401);
    expect(activeResponse.body.error.code).toBe("UNAUTHORIZED");
  });

  it("validates public M-Pesa callbacks before handling them", async () => {
    const response = await request(createApp())
      .post(
        "/api/v1/fees/mpesa/callback/00000000-0000-4000-8000-000000000001/00000000-0000-4000-8000-000000000002/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
      )
      .send({});

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("BAD_REQUEST");
  });

  it("allows public onboarding validation without a pre-existing account", async () => {
    const response = await request(createApp())
      .post("/api/v1/onboarding/school/wizard")
      .field("school", "{}");

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("BAD_REQUEST");
  });

  it("handles X-Forwarded-For and Forwarded headers behind a proxy without express-rate-limit ValidationError", async () => {
    const originalTrustProxy = process.env.TRUST_PROXY;
    process.env.TRUST_PROXY = "1";

    const stderrChunks = [];
    const originalWrite = process.stderr.write.bind(process.stderr);
    process.stderr.write = (chunk, ...args) => {
      stderrChunks.push(String(chunk));
      return originalWrite(chunk, ...args);
    };

    try {
      const app = createApp();
      expect(app.get("trust proxy")).toBe(1);

      const meRes = await request(app)
        .get("/api/v1/auth/me")
        .set("X-Forwarded-For", "203.0.113.10")
        .set("Forwarded", 'for="203.0.113.10";proto=https');
      const refreshRes = await request(app)
        .post("/api/v1/auth/refresh")
        .set("X-Forwarded-For", "203.0.113.10")
        .set("Forwarded", 'for="203.0.113.10";proto=https');

      expect(meRes.status).toBe(401);
      expect(refreshRes.status).toBe(400);
      const stderrOutput = stderrChunks.join("");
      expect(stderrOutput).not.toContain("ERR_ERL_UNEXPECTED_X_FORWARDED_FOR");
      expect(stderrOutput).not.toContain("ERR_ERL_FORWARDED_HEADER");
    } finally {
      process.stderr.write = originalWrite;
      if (originalTrustProxy === undefined) delete process.env.TRUST_PROXY;
      else process.env.TRUST_PROXY = originalTrustProxy;
    }
  });

  it("summarizes Drizzle query failures cleanly without exposing SQL text", async () => {
    const { summarizeDatabaseError } = await import("../src/db/client.js");
    const summary = summarizeDatabaseError(
      new Error("Failed query: select 1\nparams: : Received network error"),
    );

    expect(summary).toBe("database endpoint unreachable");
    expect(summary).not.toContain("Failed query");
  });

  it("skips object storage network verification for placeholder endpoints", async () => {
    const { verifyBucketConnection } = await import(
      "../src/shared/object-storage.js"
    );
    const keys = [
      "AWS_ENDPOINT_URL_S3",
      "NEON_OBJECT_STORAGE_BUCKET",
      "AWS_ACCESS_KEY_ID",
      "AWS_SECRET_ACCESS_KEY",
    ];
    const original = Object.fromEntries(keys.map((k) => [k, process.env[k]]));

    process.env.AWS_ENDPOINT_URL_S3 = "https://example.storage.local";
    process.env.NEON_OBJECT_STORAGE_BUCKET = "assets";
    process.env.AWS_ACCESS_KEY_ID = "test-key";
    process.env.AWS_SECRET_ACCESS_KEY = "test-secret";

    try {
      const result = await verifyBucketConnection();
      expect(result).toEqual({
        bucket: "assets",
        skipped: true,
        reason: "placeholder_endpoint",
      });
    } finally {
      for (const [key, value] of Object.entries(original)) {
        if (value === undefined) delete process.env[key];
        else process.env[key] = value;
      }
    }
  });

  it("degrades verifyEmailConnection cleanly for placeholder credentials", async () => {
    const { verifyEmailConnection } = await import("../src/shared/email.js");
    const keys = ["GMAIL_HOST", "GMAIL_USER", "GMAIL_PASSWORD", "SMTP_PORT"];
    const original = Object.fromEntries(keys.map((k) => [k, process.env[k]]));

    process.env.GMAIL_HOST = "smtp.gmail.com";
    process.env.GMAIL_USER = "school@example.test";
    process.env.GMAIL_PASSWORD = "app-password";
    process.env.SMTP_PORT = "587";

    try {
      await expect(verifyEmailConnection()).resolves.toBe(false);
    } finally {
      for (const [key, value] of Object.entries(original)) {
        if (value === undefined) delete process.env[key];
        else process.env[key] = value;
      }
    }
  });
});
