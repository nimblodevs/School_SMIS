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
      request(createApp())
        .post("/api/v1/admissions/academic-years")
        .send({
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

  it("allows public onboarding validation without a pre-existing account", async () => {
    const response = await request(createApp())
      .post("/api/v1/onboarding/school/wizard")
      .field("school", "{}");

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("BAD_REQUEST");
  });
});
