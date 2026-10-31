import "dotenv/config";
import { pathToFileURL } from "node:url";
import { and, asc, desc, eq, inArray, sql } from "drizzle-orm";
import { closeDatabase, getDatabase } from "../src/db/client.js";
import {
  academicYears,
  admissionApplicationEvents,
  admissionApplications,
  schools,
  streams,
  users,
} from "../src/db/schema.js";
import { SEED_FIRST_NAMES, SEED_LAST_NAMES } from "./data.js";
import { seedUuid, sequence } from "./seed.utils.js";

export const ADMISSIONS_SEED_APPLICATION_COUNT = 50;

const statusCounts = [
  ["SUBMITTED", 8],
  ["RESUBMITTED", 5],
  ["UNDER_REVIEW", 8],
  ["RETURNED", 5],
  ["ACCEPTED", 7],
  ["WAITLISTED", 5],
  ["REJECTED", 5],
  ["WITHDRAWN", 4],
  ["ENROLLED", 3],
];

const reviewPaths = {
  SUBMITTED: [null, "SUBMITTED"],
  RESUBMITTED: [null, "SUBMITTED", "RETURNED", "RESUBMITTED"],
  UNDER_REVIEW: [null, "SUBMITTED", "UNDER_REVIEW"],
  RETURNED: [null, "SUBMITTED", "UNDER_REVIEW", "RETURNED"],
  ACCEPTED: [null, "SUBMITTED", "UNDER_REVIEW", "ACCEPTED"],
  WAITLISTED: [null, "SUBMITTED", "UNDER_REVIEW", "WAITLISTED"],
  REJECTED: [null, "SUBMITTED", "UNDER_REVIEW", "REJECTED"],
  WITHDRAWN: [null, "SUBMITTED", "UNDER_REVIEW", "WITHDRAWN"],
  ENROLLED: [null, "SUBMITTED", "UNDER_REVIEW", "ACCEPTED", "ENROLLED"],
};

const reviewNotes = {
  RETURNED: "Please provide the missing supporting information.",
  ACCEPTED: "Application approved for admission.",
  WAITLISTED: "Added to the waiting list pending seat availability.",
  REJECTED: "Application reviewed and declined.",
  WITHDRAWN: "Application withdrawn by the applicant.",
  ENROLLED: "Applicant enrolled successfully.",
};

function applicationStatuses() {
  return statusCounts.flatMap(([status, count]) => Array(count).fill(status));
}

function toDateOnly(date) {
  return date.toISOString().slice(0, 10);
}

function dateOffset(date, days) {
  return new Date(date.getTime() + days * 24 * 60 * 60 * 1000);
}

export function buildSeedAdmissions({
  schoolId,
  academicYearId,
  streamIds,
  actorId,
  now = new Date(),
}) {
  if (!schoolId || !academicYearId || !actorId || !streamIds.length) {
    throw new Error(
      "A school, academic year, stream, and active staff user are required to build admissions seed data.",
    );
  }

  const statuses = applicationStatuses();
  const year = now.getFullYear();
  const applications = [];
  const events = [];

  for (let index = 0; index < ADMISSIONS_SEED_APPLICATION_COUNT; index += 1) {
    const applicationNumber = index + 1;
    const label = sequence(applicationNumber);
    const id = seedUuid(`admission-application:${schoolId}:${label}`);
    const status = statuses[index];
    const firstName = SEED_FIRST_NAMES[index % SEED_FIRST_NAMES.length];
    const lastName = SEED_LAST_NAMES[index % SEED_LAST_NAMES.length];
    const createdAt = dateOffset(
      now,
      index - ADMISSIONS_SEED_APPLICATION_COUNT - 5,
    );
    const statusPath = reviewPaths[status];
    const applicationEvents = statusPath
      .slice(1)
      .map((toStatus, eventIndex) => {
        const eventDate = dateOffset(createdAt, eventIndex);
        const fromStatus = statusPath[eventIndex];
        return {
          id: seedUuid(`admission-event:${id}:${sequence(eventIndex + 1)}`),
          schoolId,
          applicationId: id,
          actorId,
          fromStatus,
          toStatus,
          note:
            reviewNotes[toStatus] ||
            (toStatus === "SUBMITTED"
              ? null
              : toStatus === "UNDER_REVIEW"
                ? "Application review started."
                : "Application resubmitted with requested corrections."),
          createdAt: eventDate,
        };
      });
    const lastEvent = applicationEvents.at(-1);
    const reviewedAt =
      status === "SUBMITTED" || status === "RESUBMITTED"
        ? null
        : lastEvent.createdAt;

    applications.push({
      id,
      schoolId,
      applicationNo: `SEED-APP-${year}-${label}`,
      academicYearId,
      requestedStreamId: streamIds[index % streamIds.length],
      firstName,
      middleName:
        index % 3 === 0
          ? SEED_FIRST_NAMES[(index + 7) % SEED_FIRST_NAMES.length]
          : null,
      lastName,
      nationalIdNumber: index % 2 === 0 ? `SEED-NID-${label}` : null,
      birthCertificateNumber: `SEED-BC-${label}`,
      passportNumber: index % 7 === 0 ? `SEED-PASS-${label}` : null,
      dateOfBirth: toDateOnly(dateOffset(now, -(5 + (index % 13)) * 365)),
      gender: ["FEMALE", "MALE", "OTHER"][index % 3],
      guardianFirstName:
        SEED_FIRST_NAMES[(index + 3) % SEED_FIRST_NAMES.length],
      guardianLastName: SEED_LAST_NAMES[(index + 5) % SEED_LAST_NAMES.length],
      guardianPhone: `+2547${String(10000000 + index).slice(-8)}`,
      guardianEmail: `guardian.${label}@seed.smis.test`,
      guardianRelation: ["MOTHER", "FATHER", "GUARDIAN"][index % 3],
      status,
      notes:
        reviewNotes[status] ||
        "Sample application for admissions workflow preview.",
      createdById: actorId,
      reviewedById: reviewedAt ? actorId : null,
      reviewedAt,
      createdAt,
      updatedAt: lastEvent?.createdAt || createdAt,
    });
    events.push(...applicationEvents);
  }

  return { applications, events };
}

export async function seedAdmissions(database, schoolId, now = new Date()) {
  if (
    !schoolId ||
    !/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(schoolId)
  ) {
    throw new Error(
      "Set ADMISSIONS_SEED_SCHOOL_ID to the current school's UUID.",
    );
  }

  return database.transaction(async (tx) => {
    await tx.execute(
      sql`select set_config('app.is_super_admin', 'true', true)`,
    );

    const [school] = await tx
      .select({ id: schools.id })
      .from(schools)
      .where(eq(schools.id, schoolId))
      .limit(1);
    if (!school) {
      throw new Error(`School ${schoolId} was not found.`);
    }

    const [academicYear] = await tx
      .select({ id: academicYears.id })
      .from(academicYears)
      .where(eq(academicYears.schoolId, schoolId))
      .orderBy(desc(academicYears.isCurrent), desc(academicYears.startDate))
      .limit(1);
    if (!academicYear) {
      throw new Error(
        "The selected school has no academic year. Configure admissions academics before seeding applications.",
      );
    }

    const schoolStreams = await tx
      .select({ id: streams.id })
      .from(streams)
      .where(eq(streams.schoolId, schoolId))
      .orderBy(asc(streams.name));
    if (!schoolStreams.length) {
      throw new Error(
        "The selected school has no class streams. Configure admissions classes before seeding applications.",
      );
    }

    const [actor] = await tx
      .select({ id: users.id })
      .from(users)
      .where(
        and(
          eq(users.schoolId, schoolId),
          eq(users.isActive, true),
          inArray(users.role, ["ADMIN", "BRANCH_ADMIN", "MANAGER", "STAFF"]),
        ),
      )
      .orderBy(asc(users.createdAt))
      .limit(1);
    if (!actor) {
      throw new Error(
        "The selected school has no active admin, manager, or staff user to attribute seeded applications to.",
      );
    }

    const { applications, events } = buildSeedAdmissions({
      schoolId,
      academicYearId: academicYear.id,
      streamIds: schoolStreams.map(({ id }) => id),
      actorId: actor.id,
      now,
    });

    await tx
      .insert(admissionApplications)
      .values(applications)
      .onConflictDoNothing();
    await tx
      .insert(admissionApplicationEvents)
      .values(events)
      .onConflictDoNothing();

    const storedApplications = await tx
      .select({ id: admissionApplications.id })
      .from(admissionApplications)
      .where(
        and(
          eq(admissionApplications.schoolId, schoolId),
          inArray(
            admissionApplications.id,
            applications.map(({ id }) => id),
          ),
        ),
      );
    if (storedApplications.length !== ADMISSIONS_SEED_APPLICATION_COUNT) {
      throw new Error(
        `Expected ${ADMISSIONS_SEED_APPLICATION_COUNT} admissions seed records, found ${storedApplications.length}.`,
      );
    }

    return {
      applicationCount: storedApplications.length,
      eventCount: events.length,
    };
  });
}

async function main() {
  if (process.env.NODE_ENV === "production") {
    throw new Error("Refusing to seed admissions data in production.");
  }

  const result = await seedAdmissions(
    getDatabase(),
    process.env.ADMISSIONS_SEED_SCHOOL_ID,
  );
  console.info(
    `Ensured ${result.applicationCount} seed applications and ${result.eventCount} workflow events.`,
  );
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  try {
    await main();
  } catch (error) {
    console.error("Admissions seed failed:", error);
    process.exitCode = 1;
  } finally {
    try {
      await closeDatabase();
    } catch (error) {
      console.error("Failed to close the database connection:", error);
      process.exitCode = 1;
    }
  }
}
