import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import {
  SchoolService,
  buildSummaryTrend,
  standaloneCampusBranch,
} from "../src/modules/schools/school.service.js";
import {
  buildPublicHolidaysForYear,
  buildUpcomingEventsPayload,
  normalizeEventDate,
} from "../src/modules/schools/school-events.js";
import {
  schoolBranchSchema,
  updateSchoolSchema,
} from "../src/modules/schools/school.validation.js";

describe("schools API", () => {
  it("requires authentication for current-school lookup", async () => {
    const response = await request(createApp()).get("/api/v1/schools/current");

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe("UNAUTHORIZED");
  });

  it("requires authentication for the current-school overview", async () => {
    const response = await request(createApp()).get(
      "/api/v1/schools/current/overview",
    );

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe("UNAUTHORIZED");
  });

  it("requires authentication for a school overview", async () => {
    const response = await request(createApp()).get(
      "/api/v1/schools/c6e0288a-1395-5bd4-9dfd-d7c24508f550/overview",
    );

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe("UNAUTHORIZED");
  });

  it("requires authentication for school administration", async () => {
    const response = await request(createApp()).get("/api/v1/schools");

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe("UNAUTHORIZED");
  });

  it.each([
    { role: "TEACHER", schoolId: "school-1" },
    { role: "ADMIN", schoolId: null },
  ])(
    "rejects school directory requests without school-admin scope",
    async (actor) => {
      await expect(SchoolService.list({ actor })).rejects.toMatchObject({
        statusCode: 403,
      });
    },
  );

  it("validates branch details for multi-branch school records", () => {
    const result = schoolBranchSchema.safeParse({
      name: "North Campus",
      county: "Nairobi",
      subCounty: "Westlands",
      ward: "Parklands",
      area: "Highridge",
      branchAdminName: "Branch Manager",
      branchAdminTitle: "PRINCIPAL",
      branchAdminEmail: "manager@example.com",
      branchAdminMobile: "+254712345678",
    });

    expect(result.success).toBe(true);
    expect(result.data.latitude).toBe("");
    expect(result.data.nearestLandmark).toBe("");
    expect(result.data.branchAdminName).toBe("Branch Manager");
    expect(result.data.branchAdminTitle).toBe("PRINCIPAL");
  });

  it("accepts the Branch Admin designation for a branch location", () => {
    const result = schoolBranchSchema.safeParse({
      name: "North Campus",
      county: "Nairobi",
      subCounty: "Westlands",
      ward: "Parklands",
      area: "Highridge",
      branchAdminName: "Branch Manager",
      branchAdminTitle: "BRANCH_ADMIN",
      branchAdminEmail: "manager@example.com",
      branchAdminMobile: "+254712345678",
    });

    expect(result.success).toBe(true);
    expect(result.data.branchAdminTitle).toBe("BRANCH_ADMIN");
  });

  it("requires valid branch administrator contact details", () => {
    const result = schoolBranchSchema.safeParse({
      name: "North Campus",
      county: "Nairobi",
      subCounty: "Westlands",
      ward: "Parklands",
      area: "Highridge",
      branchAdminName: "Branch Manager",
      branchAdminTitle: "HEAD_TEACHER",
      branchAdminEmail: "not-an-email",
      branchAdminMobile: "+254712345678",
    });

    expect(result.success).toBe(false);
  });

  it("requires registration and fire safety certificates for branch creation", async () => {
    await expect(
      SchoolService.addBranch(
        "b72d6d48-0d43-42a3-a8f1-1ebd4ef98b72",
        {
          name: "North Campus",
          county: "Nairobi",
          subCounty: "Westlands",
          ward: "Parklands",
          area: "Highridge",
          latitude: "-1.263",
          longitude: "36.802",
          nearestLandmark: "Parklands Road",
          branchAdminName: "Branch Manager",
          branchAdminTitle: "PRINCIPAL",
          branchAdminEmail: "manager@example.com",
          branchAdminMobile: "+254712345678",
        },
        { id: "actor-1", role: "SUPER_ADMIN", schoolId: "b72d6d48-0d43-42a3-a8f1-1ebd4ef98b72" },
        {},
      ),
    ).rejects.toMatchObject({
      statusCode: 400,
      message:
        "Registration certificate and fire safety certificate are required for each branch.",
    });
  });

  it("requires authentication for multipart branch document uploads", async () => {
    const response = await request(createApp())
      .post("/api/v1/schools/c6e0288a-1395-5bd4-9dfd-d7c24508f550/branches")
      .field(
        "branch",
        JSON.stringify({
          name: "North Campus",
          county: "Nairobi",
          subCounty: "Westlands",
          ward: "Parklands",
          area: "Highridge",
        }),
      )
      .attach("unknownDocument", Buffer.from("%PDF-1.4"), {
        filename: "unknown.pdf",
        contentType: "application/pdf",
      });

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe("UNAUTHORIZED");
  });

  it("preserves the initial standalone campus as a branch", () => {
    expect(
      standaloneCampusBranch({
        schoolName: "Green Valley School",
        schoolLocation: {
          county: "Nairobi",
          subCounty: "Westlands",
          ward: "Parklands",
          area: "Highridge",
          latitude: "-1.263",
          longitude: "36.802",
          nearestLandmark: "Parklands Road",
        },
      }),
    ).toEqual({
      name: "Green Valley School",
      county: "Nairobi",
      subCounty: "Westlands",
      ward: "Parklands",
      area: "Highridge",
      latitude: "-1.263",
      longitude: "36.802",
      nearestLandmark: "Parklands Road",
    });
  });

  it("assigns the primary school admin as admin contact for the initial campus", () => {
    expect(
      standaloneCampusBranch(
        {
          schoolName: "Green Valley School",
          schoolLocation: {
            county: "Nairobi",
            subCounty: "Westlands",
            ward: "Parklands",
            area: "Highridge",
            latitude: "-1.263",
            longitude: "36.802",
            nearestLandmark: "Parklands Road",
          },
        },
        {
          name: "Primary School Admin",
          email: "admin@example.test",
          mobile: "+254700000002",
          alternativeMobile: "+254700000003",
        },
      ),
    ).toMatchObject({
      name: "Green Valley School",
      branchAdminName: "Primary School Admin",
      branchAdminTitle: "BRANCH_ADMIN",
      branchAdminEmail: "admin@example.test",
      branchAdminMobile: "+254700000002",
      branchAdminAlternativeMobile: "+254700000003",
    });
  });

  it("accepts school profile edits for saved onboarding details", () => {
    const result = updateSchoolSchema.safeParse({
      motto: "Learning together",
      schoolLocation: {
        county: "Nairobi",
        subCounty: "Westlands",
        ward: "Parklands",
        area: "Highridge",
        latitude: "-1.263",
        longitude: "36.802",
        nearestLandmark: "Parklands Road",
      },
      branches: [
        {
          id: "c6e0288a-1395-5bd4-9dfd-d7c24508f550",
          name: "North Campus",
          county: "Nairobi",
          subCounty: "Westlands",
          ward: "Parklands",
          area: "Highridge",
          latitude: "-1.263",
          longitude: "36.802",
          nearestLandmark: "Parklands Road",
        },
      ],
      ownerships: [
        {
          id: "dbe0188a-1395-5bd4-9dfd-d7c24508f550",
          ownershipType: "private",
          schoolAdminName: "School Admin",
          schoolAdminEmail: "admin@example.com",
          schoolAdminMobile: "+254712345678",
          alternativeMobile: "",
        },
      ],
      website: "",
    });

    expect(result.success).toBe(true);
  });

  it("requires authentication for branch and logo changes", async () => {
    const app = createApp();
    const schoolId = "c6e0288a-1395-5bd4-9dfd-d7c24508f550";
    const [listing, adding, uploadingLogo, removingLogo] = await Promise.all([
      request(app).get(`/api/v1/schools/${schoolId}/branches`),
      request(app).post(`/api/v1/schools/${schoolId}/branches`).send({}),
      request(app).post(`/api/v1/schools/${schoolId}/logo`),
      request(app).delete(`/api/v1/schools/${schoolId}/logo`),
    ]);

    expect(listing.status).toBe(401);
    expect(adding.status).toBe(401);
    expect(uploadingLogo.status).toBe(401);
    expect(removingLogo.status).toBe(401);
  });

  it("computes positive, negative, flat, and zero-baseline summary trends", () => {
    expect(buildSummaryTrend(105, 100, { polarity: "up-good" })).toMatchObject({
      direction: "up",
      tone: "positive",
      percentChange: 5,
      delta: 5,
      label: "+5% from last month",
    });

    expect(
      buildSummaryTrend(80000, 100000, {
        polarity: "down-good",
        unit: "currency",
      }),
    ).toMatchObject({
      direction: "down",
      tone: "positive",
      percentChange: -20,
      delta: -20000,
      label: "-20% from last month",
    });

    expect(
      buildSummaryTrend(120000, 100000, {
        polarity: "down-good",
        unit: "currency",
      }),
    ).toMatchObject({
      direction: "up",
      tone: "negative",
      percentChange: 20,
      label: "+20% from last month",
    });

    expect(
      buildSummaryTrend(4, 0, { polarity: "up-good", newLabel: "new this month" }),
    ).toMatchObject({
      direction: "up",
      tone: "positive",
      percentChange: null,
      delta: 4,
      label: "+4 new this month",
    });

    expect(buildSummaryTrend(50, 50, { polarity: "up-good" })).toMatchObject({
      direction: "flat",
      tone: "neutral",
      percentChange: 0,
      delta: 0,
      label: "0% from last month",
    });
  });

  it("requires authentication for current and school upcoming events", async () => {
    const app = createApp();
    const [currentRes, schoolRes] = await Promise.all([
      request(app).get("/api/v1/schools/current/events"),
      request(app).get(
        "/api/v1/schools/c6e0288a-1395-5bd4-9dfd-d7c24508f550/events",
      ),
    ]);

    expect(currentRes.status).toBe(401);
    expect(schoolRes.status).toBe(401);
  });

  it("validates, filters by date, and chronologically orders upcoming school events", () => {
    expect(normalizeEventDate("2026-11-24")).toBe("2026-11-24");
    expect(() => normalizeEventDate("2026-13-01")).toThrow(
      "date must be a valid calendar date.",
    );

    const sampleEvents = [
      {
        id: "exam:1",
        category: "EXAM",
        categoryLabel: "Exam",
        title: "End Term Exam · Mathematics",
        subtitle: "Term 3",
        date: "2026-11-28",
      },
      {
        id: "term-end:1",
        category: "ACTIVITY",
        categoryLabel: "School term",
        title: "Term 3 closes",
        subtitle: "2026 Academic Year",
        date: "2026-11-24",
      },
      {
        id: "assessment:1",
        category: "ACTIVITY",
        categoryLabel: "Science project",
        title: "Science Fair Exhibition",
        subtitle: "Integrated Science",
        date: "2026-11-24",
      },
      {
        id: "exam:past",
        category: "EXAM",
        categoryLabel: "Exam",
        title: "Midterm Exam",
        subtitle: "Term 3",
        date: "2026-11-10",
      },
    ];

    const upcoming = buildUpcomingEventsPayload({
      events: sampleEvents,
      fromDate: "2026-11-21",
    });
    expect(upcoming.counts).toEqual({ total: 3, exams: 1, activities: 2 });
    expect(upcoming.events.map((item) => item.id)).toEqual([
      "assessment:1",
      "term-end:1",
      "exam:1",
    ]);

    const exactDay = buildUpcomingEventsPayload({
      events: sampleEvents,
      date: "2026-11-28",
    });
    expect(exactDay.counts).toEqual({ total: 1, exams: 1, activities: 0 });
    expect(exactDay.events[0].id).toBe("exam:1");
  });

  it("generates public holidays and supports academic, holiday, and multi-day calendar events", () => {
    const holidays2026 = buildPublicHolidaysForYear(2026);
    expect(holidays2026.map((item) => item.date)).toContain("2026-12-12");
    expect(holidays2026.map((item) => item.date)).toContain("2026-04-03"); // Good Friday 2026
    expect(holidays2026.every((item) => item.category === "HOLIDAY")).toBe(true);

    const calendarSample = [
      {
        id: "acad:1",
        category: "ACADEMIC",
        categoryLabel: "Academic date",
        title: "Term 3 closes",
        date: "2026-11-27",
      },
      {
        id: "hol:break",
        category: "HOLIDAY",
        categoryLabel: "Mid-term break",
        title: "Mid-Term Break",
        date: "2026-10-15",
        endDate: "2026-10-16",
      },
      {
        id: "exam:math",
        category: "EXAM",
        categoryLabel: "Exam",
        title: "Mathematics Final",
        date: "2026-11-18",
      },
    ];

    const monthPayload = buildUpcomingEventsPayload({
      events: calendarSample,
      fromDate: "2026-10-16",
      toDate: "2026-11-30",
      limit: 100,
    });

    expect(monthPayload.categoryCounts).toEqual({
      academic: 1,
      holidays: 1,
      exams: 1,
    });
    expect(monthPayload.events.map((item) => item.id)).toContain("hol:break");

    const secondBreakDay = buildUpcomingEventsPayload({
      events: calendarSample,
      date: "2026-10-16",
    });
    expect(secondBreakDay.events.map((item) => item.id)).toEqual(["hol:break"]);
  });
});
