import { describe, expect, it } from "vitest";
import {
  buildSeedSchoolBranches,
  buildSeedSchools,
} from "../seed/schools.seed.js";
import { SEED_SCHOOL_TARGET_COUNT } from "../seed/seed.utils.js";

describe("school seed data", () => {
  it("builds 1,000 schools with unique identifiers and contact details", () => {
    const schools = buildSeedSchools();

    expect(schools).toHaveLength(SEED_SCHOOL_TARGET_COUNT);
    expect(schools).toHaveLength(1000);
    expect(schools[0].schoolName).toBe("Acacia Grove Academy");
    expect(schools[0].schoolSlug).toBe("acacia-grove-academy");
    for (const field of [
      "id",
      "schoolName",
      "schoolCode",
      "schoolSlug",
      "schoolNemisNo",
      "schoolKraPin",
      "officialPhone",
      "schoolEmail",
    ]) {
      expect(new Set(schools.map((school) => school[field])).size).toBe(1000);
    }
    expect(
      schools.filter(({ schoolType }) => schoolType === "multi-branch"),
    ).toHaveLength(501);
    expect(
      schools.filter(({ schoolType }) => schoolType === "standalone"),
    ).toHaveLength(499);
    expect(
      schools.every(
        ({
          schoolName,
          schoolCode,
          schoolSlug,
          schoolMotto,
          visionStatement,
          missionStatement,
          schoolLocation,
          officialPhone,
          schoolEmail,
        }) =>
          schoolName &&
          schoolCode &&
          schoolSlug &&
          schoolMotto &&
          visionStatement &&
          missionStatement &&
          schoolLocation.county &&
          schoolLocation.area &&
          schoolLocation.latitude &&
          schoolLocation.longitude &&
          schoolLocation.nearestLandmark &&
          officialPhone &&
          schoolEmail,
      ),
    ).toBe(true);
  });

  it("builds uniquely identified branches for their configured schools", () => {
    const branches = buildSeedSchoolBranches();

    expect(branches).toHaveLength(6);
    expect(new Set(branches.map(({ id }) => id)).size).toBe(6);
    expect(
      new Set(branches.map(({ schoolId, name }) => `${schoolId}:${name}`)).size,
    ).toBe(6);
    expect(
      branches.every(
        ({ county, subCounty, ward, area }) =>
          county && subCounty && ward && area,
      ),
    ).toBe(true);
    expect(
      branches.every(
        ({ latitude, longitude, nearestLandmark }) =>
          latitude && longitude && nearestLandmark,
      ),
    ).toBe(true);
    expect(
      branches.every(
        ({
          branchAdminName,
          branchAdminTitle,
          branchAdminEmail,
          branchAdminMobile,
        }) =>
          branchAdminName &&
          ["HEAD_TEACHER", "PRINCIPAL"].includes(branchAdminTitle) &&
          branchAdminEmail.endsWith("@seed.smis.test") &&
          branchAdminMobile,
      ),
    ).toBe(true);
  });
});
