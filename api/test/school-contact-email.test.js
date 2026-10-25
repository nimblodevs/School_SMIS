import { describe, expect, it } from "vitest";
import { isSchoolContactEmailConflict } from "../src/shared/school-contact-email.js";

describe("school contact email uniqueness", () => {
  it.each([
    "school_contact_emails_unique",
    "schools_school_email_normalized_unique",
    "school_branches_admin_email_normalized_unique",
  ])("recognizes the %s database constraint", (constraint) => {
    expect(isSchoolContactEmailConflict({ code: "23505", constraint })).toBe(
      true,
    );
    expect(
      isSchoolContactEmailConflict({
        cause: { code: "23505", constraint },
      }),
    ).toBe(true);
  });

  it("does not classify unrelated database conflicts as email conflicts", () => {
    expect(
      isSchoolContactEmailConflict({
        code: "23505",
        constraint: "schools_school_slug_unique",
      }),
    ).toBe(false);
  });
});
