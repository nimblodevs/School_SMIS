import { describe, expect, it } from "vitest";
import {
  ADMISSIONS_SEED_APPLICATION_COUNT,
  buildSeedAdmissions,
} from "../seed/admissions.seed.js";
import { seedUuid } from "../seed/seed.utils.js";

describe("admissions seed data", () => {
  const seedInput = {
    schoolId: seedUuid("test-admissions-school"),
    academicYearId: seedUuid("test-admissions-year"),
    streamIds: [
      seedUuid("test-admissions-stream-a"),
      seedUuid("test-admissions-stream-b"),
    ],
    actorId: seedUuid("test-admissions-actor"),
    now: new Date("2026-10-31T12:00:00.000Z"),
  };

  it("builds 50 repeatable applications across all workflow statuses", () => {
    const first = buildSeedAdmissions(seedInput);
    const second = buildSeedAdmissions(seedInput);

    expect(first.applications).toHaveLength(ADMISSIONS_SEED_APPLICATION_COUNT);
    expect(first.applications).toEqual(second.applications);
    expect(first.events).toEqual(second.events);
    expect(new Set(first.applications.map(({ id }) => id)).size).toBe(50);
    expect(
      new Set(first.applications.map(({ applicationNo }) => applicationNo))
        .size,
    ).toBe(50);
    expect(new Set(first.applications.map(({ status }) => status))).toEqual(
      new Set([
        "SUBMITTED",
        "RESUBMITTED",
        "UNDER_REVIEW",
        "RETURNED",
        "ACCEPTED",
        "WAITLISTED",
        "REJECTED",
        "WITHDRAWN",
        "ENROLLED",
      ]),
    );
    expect(
      first.applications.every(({ requestedStreamId }) =>
        seedInput.streamIds.includes(requestedStreamId),
      ),
    ).toBe(true);
    expect(first.events.length).toBeGreaterThan(first.applications.length);
  });

  it("creates a valid event path to each application's current status", () => {
    const { applications, events } = buildSeedAdmissions(seedInput);

    for (const application of applications) {
      const applicationEvents = events.filter(
        ({ applicationId }) => applicationId === application.id,
      );
      expect(applicationEvents.at(-1).toStatus).toBe(application.status);
      expect(applicationEvents[0].fromStatus).toBeNull();
      expect(
        applicationEvents.every(
          (event, index) =>
            index === 0 ||
            event.fromStatus === applicationEvents[index - 1].toStatus,
        ),
      ).toBe(true);
    }
  });
});
