import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import {
  SchoolService,
  standaloneCampusBranch,
} from "../src/modules/schools/school.service.js";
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
});
