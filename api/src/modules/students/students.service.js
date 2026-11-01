import { randomUUID } from "node:crypto";
import {
  and,
  asc,
  count,
  desc,
  eq,
  ilike,
  inArray,
  isNull,
  or,
  sql,
} from "drizzle-orm";
import { getDatabase } from "../../db/client.js";
import {
  academicYears,
  admissionApplications,
  auditLogs,
  classLevels,
  enrollments,
  parentStudents,
  parents,
  refreshSessions,
  schoolBranches,
  students,
  studentTransportAssignments,
  streams,
  transportDrivers,
  transportRoutes,
  transportShifts,
  transportVehicles,
  users,
} from "../../db/schema.js";
import { recordAudit } from "../../shared/audit.js";
import { nextStudentAdmissionNo } from "../../shared/sequences.js";
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from "../../shared/errors/AppError.js";

const placementSubquery = sql`coalesce((
  select json_build_object(
    'enrollmentId', e.id,
    'streamId', s.id,
    'streamName', s.name,
    'classLevelId', cl.id,
    'className', cl.name,
    'academicYearId', ay.id,
    'academicYear', ay.name
  )
  from "enrollments" e
  inner join "streams" s on s.id = e.stream_id
  inner join "class_levels" cl on cl.id = s.class_level_id
  inner join "academic_years" ay on ay.id = e.academic_year_id
  where e.student_id = ${students.id} and e.status = 'ACTIVE'
  limit 1
), 'null'::json)`;

const guardiansSubquery = sql`coalesce((
  select json_agg(json_build_object(
    'id', p.id,
    'name', btrim(concat_ws(' ', p.first_name, p.middle_name, p.last_name)),
    'relation', p.relation,
    'phone', p.phone
  ) order by ps.is_primary_contact desc, p.last_name)
  from "student_parents" ps
  inner join "parents" p on p.id = ps.parent_id
  where ps.student_id = ${students.id}
), '[]'::json)`;

async function findStudent(database, schoolId, studentId, actor) {
  const [student] = await database
    .select()
    .from(students)
    .where(and(eq(students.id, studentId), eq(students.schoolId, schoolId)))
    .limit(1);
  if (!student) throw new NotFoundError("Student not found");
  if (actor.role === "BRANCH_ADMIN" && student.branchId !== actor.branchId) {
    throw new ForbiddenError(
      "Branch administrators can only manage students in their assigned branch",
    );
  }
  return student;
}

async function validateStream(database, schoolId, streamId) {
  const [stream] = await database
    .select({
      id: streams.id,
      name: streams.name,
      className: classLevels.name,
    })
    .from(streams)
    .innerJoin(
      classLevels,
      and(
        eq(classLevels.id, streams.classLevelId),
        eq(classLevels.schoolId, streams.schoolId),
      ),
    )
    .where(and(eq(streams.id, streamId), eq(streams.schoolId, schoolId)))
    .limit(1);
  if (!stream) throw new NotFoundError("Stream not found in this school");
  return stream;
}

async function validateAcademicYear(database, schoolId, academicYearId) {
  const [year] = await database
    .select({
      id: academicYears.id,
      name: academicYears.name,
      startDate: academicYears.startDate,
    })
    .from(academicYears)
    .where(
      and(
        eq(academicYears.id, academicYearId),
        eq(academicYears.schoolId, schoolId),
      ),
    )
    .limit(1);
  if (!year) throw new NotFoundError("Academic year not found in this school");
  return year;
}

export class StudentService {
  static async listTransportResources(schoolId) {
    const database = getDatabase();
    const [drivers, vehicles, shifts, routes] = await Promise.all([
      database
        .select()
        .from(transportDrivers)
        .where(eq(transportDrivers.schoolId, schoolId))
        .orderBy(asc(transportDrivers.fullName)),
      database
        .select({
          id: transportVehicles.id,
          schoolId: transportVehicles.schoolId,
          registration: transportVehicles.registration,
          make: transportVehicles.make,
          model: transportVehicles.model,
          capacity: transportVehicles.capacity,
          driverId: transportVehicles.driverId,
          isActive: transportVehicles.isActive,
          driverName: transportDrivers.fullName,
          driverPhone: transportDrivers.phone,
        })
        .from(transportVehicles)
        .leftJoin(
          transportDrivers,
          and(
            eq(transportDrivers.id, transportVehicles.driverId),
            eq(transportDrivers.schoolId, transportVehicles.schoolId),
          ),
        )
        .where(eq(transportVehicles.schoolId, schoolId))
        .orderBy(asc(transportVehicles.registration)),
      database
        .select()
        .from(transportShifts)
        .where(eq(transportShifts.schoolId, schoolId))
        .orderBy(asc(transportShifts.startTime)),
      database
        .select({
          id: transportRoutes.id,
          schoolId: transportRoutes.schoolId,
          name: transportRoutes.name,
          description: transportRoutes.description,
          vehicleId: transportRoutes.vehicleId,
          shiftId: transportRoutes.shiftId,
          isActive: transportRoutes.isActive,
          vehicleRegistration: transportVehicles.registration,
          vehicleCapacity: transportVehicles.capacity,
          vehicleActive: transportVehicles.isActive,
          driverId: transportVehicles.driverId,
          driverName: transportDrivers.fullName,
          driverActive: transportDrivers.isActive,
          shiftName: transportShifts.name,
          shiftStartTime: transportShifts.startTime,
          shiftEndTime: transportShifts.endTime,
          shiftActive: transportShifts.isActive,
        })
        .from(transportRoutes)
        .innerJoin(
          transportVehicles,
          and(
            eq(transportVehicles.id, transportRoutes.vehicleId),
            eq(transportVehicles.schoolId, transportRoutes.schoolId),
          ),
        )
        .innerJoin(
          transportShifts,
          and(
            eq(transportShifts.id, transportRoutes.shiftId),
            eq(transportShifts.schoolId, transportRoutes.schoolId),
          ),
        )
        .leftJoin(
          transportDrivers,
          and(
            eq(transportDrivers.id, transportVehicles.driverId),
            eq(transportDrivers.schoolId, transportVehicles.schoolId),
          ),
        )
        .where(eq(transportRoutes.schoolId, schoolId))
        .orderBy(asc(transportRoutes.name)),
    ]);
    return { drivers, vehicles, shifts, routes };
  }

  static async validateTransportReferences(
    database,
    schoolId,
    resource,
    input,
  ) {
    const startTime = input.startTime?.slice(0, 5);
    const endTime = input.endTime?.slice(0, 5);
    if (resource === "shifts" && startTime >= endTime) {
      throw new ConflictError("Shift end time must be after the start time");
    }

    if (resource === "vehicles" && input.driverId) {
      const [driver] = await database
        .select({
          id: transportDrivers.id,
          isActive: transportDrivers.isActive,
        })
        .from(transportDrivers)
        .where(
          and(
            eq(transportDrivers.id, input.driverId),
            eq(transportDrivers.schoolId, schoolId),
          ),
        )
        .limit(1);
      if (!driver) throw new NotFoundError("Transport driver not found");
      if (!driver.isActive) {
        throw new ConflictError(
          "An inactive driver cannot be assigned to a vehicle",
        );
      }
    }

    if (resource === "routes") {
      const [vehicle] = await database
        .select({
          id: transportVehicles.id,
          isActive: transportVehicles.isActive,
        })
        .from(transportVehicles)
        .where(
          and(
            eq(transportVehicles.id, input.vehicleId),
            eq(transportVehicles.schoolId, schoolId),
          ),
        )
        .limit(1);
      if (!vehicle) throw new NotFoundError("Transport vehicle not found");
      if (!vehicle.isActive) {
        throw new ConflictError(
          "An inactive vehicle cannot be assigned to a route",
        );
      }

      const [shift] = await database
        .select({ id: transportShifts.id, isActive: transportShifts.isActive })
        .from(transportShifts)
        .where(
          and(
            eq(transportShifts.id, input.shiftId),
            eq(transportShifts.schoolId, schoolId),
          ),
        )
        .limit(1);
      if (!shift) throw new NotFoundError("Transport shift not found");
      if (!shift.isActive) {
        throw new ConflictError(
          "An inactive shift cannot be assigned to a route",
        );
      }
    }
  }

  static async createTransportResource(
    schoolId,
    actor,
    resource,
    input,
    auditContext = {},
  ) {
    const database = getDatabase();
    const definitions = {
      drivers: {
        table: transportDrivers,
        uniqueField: "licenseNumber",
        uniqueValue: input.licenseNumber,
        insert: {
          ...input,
          licenseNumber: input.licenseNumber || null,
        },
      },
      vehicles: {
        table: transportVehicles,
        uniqueField: "registration",
        uniqueValue: input.registration,
        insert: {
          ...input,
          make: input.make || null,
          model: input.model || null,
          driverId: input.driverId || null,
        },
      },
      shifts: {
        table: transportShifts,
        uniqueField: "name",
        uniqueValue: input.name,
        insert: input,
      },
      routes: {
        table: transportRoutes,
        uniqueField: "name",
        uniqueValue: input.name,
        insert: {
          ...input,
          description: input.description || null,
        },
      },
    };
    const definition = definitions[resource];
    if (definition.uniqueValue) {
      const [duplicate] = await database
        .select({ id: definition.table.id })
        .from(definition.table)
        .where(
          and(
            eq(definition.table.schoolId, schoolId),
            eq(
              definition.table[definition.uniqueField],
              definition.uniqueValue,
            ),
          ),
        )
        .limit(1);
      if (duplicate) {
        throw new ConflictError(
          `A transport ${resource.slice(0, -1)} with this value already exists`,
        );
      }
    }
    await this.validateTransportReferences(database, schoolId, resource, input);
    const [created] = await database
      .insert(definition.table)
      .values({
        id: randomUUID(),
        schoolId,
        ...definition.insert,
        isActive: input.isActive ?? true,
        updatedAt: new Date(),
      })
      .returning();
    await recordAudit({
      action: "CREATE",
      actorId: actor.id,
      schoolId,
      entityType: `Transport${resource.slice(0, -1)}`,
      entityId: created.id,
      metadata: input,
      ...auditContext,
    });
    return created;
  }

  static async updateTransportResource(
    schoolId,
    actor,
    resource,
    resourceId,
    input,
    auditContext = {},
  ) {
    const database = getDatabase();
    const tables = {
      drivers: transportDrivers,
      vehicles: transportVehicles,
      shifts: transportShifts,
      routes: transportRoutes,
    };
    const table = tables[resource];
    const [existing] = await database
      .select()
      .from(table)
      .where(and(eq(table.id, resourceId), eq(table.schoolId, schoolId)))
      .limit(1);
    if (!existing)
      throw new NotFoundError(`Transport ${resource.slice(0, -1)} not found`);

    const uniqueField =
      resource === "drivers"
        ? "licenseNumber"
        : resource === "vehicles"
          ? "registration"
          : ["shifts", "routes"].includes(resource)
            ? "name"
            : null;
    if (uniqueField && input[uniqueField]) {
      const [duplicate] = await database
        .select({ id: table.id })
        .from(table)
        .where(
          and(
            eq(table.schoolId, schoolId),
            eq(table[uniqueField], input[uniqueField]),
            sql`${table.id} <> ${resourceId}`,
          ),
        )
        .limit(1);
      if (duplicate) {
        throw new ConflictError(
          `A transport ${resource.slice(0, -1)} with this value already exists`,
        );
      }
    }
    await this.validateTransportReferences(database, schoolId, resource, {
      ...existing,
      ...input,
    });
    const [updated] = await database
      .update(table)
      .set({ ...input, updatedAt: new Date() })
      .where(and(eq(table.id, resourceId), eq(table.schoolId, schoolId)))
      .returning();
    await recordAudit({
      action: "UPDATE",
      actorId: actor.id,
      schoolId,
      entityType: `Transport${resource.slice(0, -1)}`,
      entityId: resourceId,
      metadata: input,
      ...auditContext,
    });
    return updated;
  }

  static async listTransport(
    schoolId,
    actor,
    { page, pageSize, search, routeName, shift },
  ) {
    const database = getDatabase();
    const tenantFilters = [
      eq(studentTransportAssignments.schoolId, schoolId),
      eq(students.schoolId, schoolId),
    ];
    if (actor.role === "BRANCH_ADMIN") {
      tenantFilters.push(eq(students.branchId, actor.branchId));
    }
    const filters = [...tenantFilters];
    if (routeName) {
      filters.push(eq(studentTransportAssignments.routeName, routeName));
    }
    if (shift) {
      filters.push(eq(studentTransportAssignments.shift, shift));
    }
    if (search) {
      const term = `%${search}%`;
      const fullName = sql`btrim(concat_ws(' ', ${students.firstName}, ${students.middleName}, ${students.lastName}))`;
      filters.push(
        or(
          ilike(fullName, term),
          ilike(students.admissionNo, term),
          ilike(studentTransportAssignments.routeName, term),
          ilike(studentTransportAssignments.pickupLocation, term),
        ),
      );
    }
    const where = and(...filters);
    const [totalRow] = await database
      .select({ total: count() })
      .from(studentTransportAssignments)
      .innerJoin(
        students,
        and(
          eq(students.id, studentTransportAssignments.studentId),
          eq(students.schoolId, studentTransportAssignments.schoolId),
        ),
      )
      .where(where);
    const routeRows = await database
      .selectDistinct({ name: studentTransportAssignments.routeName })
      .from(studentTransportAssignments)
      .innerJoin(
        students,
        and(
          eq(students.id, studentTransportAssignments.studentId),
          eq(students.schoolId, studentTransportAssignments.schoolId),
        ),
      )
      .where(and(...tenantFilters))
      .orderBy(asc(studentTransportAssignments.routeName));
    const shiftRows = await database
      .selectDistinct({ name: studentTransportAssignments.shift })
      .from(studentTransportAssignments)
      .innerJoin(
        students,
        and(
          eq(students.id, studentTransportAssignments.studentId),
          eq(students.schoolId, studentTransportAssignments.schoolId),
        ),
      )
      .where(and(...tenantFilters))
      .orderBy(asc(studentTransportAssignments.shift));
    const [summaryRow] = await database
      .select({
        assignments: count(),
        active: sql`count(*) filter (
          where ${students.lifecycleStatus} = 'ACTIVE'
            and ${students.isActive} = true
            and ${students.isSuspended} = false
        )`,
        suspended: sql`count(*) filter (where ${students.isSuspended} = true)`,
        routes: sql`count(distinct ${studentTransportAssignments.routeName})`,
      })
      .from(studentTransportAssignments)
      .innerJoin(
        students,
        and(
          eq(students.id, studentTransportAssignments.studentId),
          eq(students.schoolId, studentTransportAssignments.schoolId),
        ),
      )
      .where(and(...tenantFilters));
    const rows = await database
      .select({
        id: studentTransportAssignments.id,
        studentId: students.id,
        studentName: sql`btrim(concat_ws(' ', ${students.firstName}, ${students.middleName}, ${students.lastName}))`,
        admissionNo: students.admissionNo,
        lifecycleStatus: students.lifecycleStatus,
        isActive: students.isActive,
        isSuspended: students.isSuspended,
        routeId: studentTransportAssignments.routeId,
        vehicleId: studentTransportAssignments.vehicleId,
        driverId: studentTransportAssignments.driverId,
        shiftId: studentTransportAssignments.shiftId,
        routeName: studentTransportAssignments.routeName,
        shift: studentTransportAssignments.shift,
        vehicleRegistration: studentTransportAssignments.vehicleRegistration,
        pickupLocation: studentTransportAssignments.pickupLocation,
        dropoffLocation: studentTransportAssignments.dropoffLocation,
        driverName: studentTransportAssignments.driverName,
        driverPhone: studentTransportAssignments.driverPhone,
        className: classLevels.name,
        streamName: streams.name,
        updatedAt: studentTransportAssignments.updatedAt,
      })
      .from(studentTransportAssignments)
      .innerJoin(
        students,
        and(
          eq(students.id, studentTransportAssignments.studentId),
          eq(students.schoolId, studentTransportAssignments.schoolId),
        ),
      )
      .leftJoin(
        enrollments,
        and(
          eq(enrollments.studentId, students.id),
          eq(enrollments.schoolId, schoolId),
          eq(enrollments.status, "ACTIVE"),
        ),
      )
      .leftJoin(
        streams,
        and(
          eq(streams.id, enrollments.streamId),
          eq(streams.schoolId, schoolId),
        ),
      )
      .leftJoin(
        classLevels,
        and(
          eq(classLevels.id, streams.classLevelId),
          eq(classLevels.schoolId, schoolId),
        ),
      )
      .where(where)
      .orderBy(asc(students.lastName), asc(students.firstName))
      .limit(pageSize)
      .offset((page - 1) * pageSize);
    const total = Number(totalRow?.total || 0);
    return {
      items: rows.map((row) => ({
        ...row,
        status: row.isSuspended
          ? "SUSPENDED"
          : row.lifecycleStatus === "ACTIVE" && row.isActive
            ? "ACTIVE"
            : "INACTIVE",
      })),
      total,
      page,
      pageSize,
      pageCount: Math.max(1, Math.ceil(total / pageSize)),
      routes: routeRows.map(({ name }) => name),
      shifts: shiftRows.map(({ name }) => name),
      summary: {
        assignments: Number(summaryRow?.assignments || 0),
        active: Number(summaryRow?.active || 0),
        suspended: Number(summaryRow?.suspended || 0),
        routes: Number(summaryRow?.routes || 0),
      },
    };
  }

  static async assignTransport(schoolId, actor, input, auditContext = {}) {
    const database = getDatabase();
    const student = await findStudent(
      database,
      schoolId,
      input.studentId,
      actor,
    );
    if (
      student.lifecycleStatus !== "ACTIVE" ||
      !student.isActive ||
      student.isSuspended
    ) {
      throw new ConflictError(
        "Only active, non-suspended students can be assigned transport",
      );
    }
    const [route] = await database
      .select({
        id: transportRoutes.id,
        name: transportRoutes.name,
        isActive: transportRoutes.isActive,
        vehicleId: transportVehicles.id,
        vehicleRegistration: transportVehicles.registration,
        vehicleActive: transportVehicles.isActive,
        driverId: transportDrivers.id,
        driverName: transportDrivers.fullName,
        driverPhone: transportDrivers.phone,
        driverActive: transportDrivers.isActive,
        shiftId: transportShifts.id,
        shiftName: transportShifts.name,
        shiftActive: transportShifts.isActive,
      })
      .from(transportRoutes)
      .innerJoin(
        transportVehicles,
        and(
          eq(transportVehicles.id, transportRoutes.vehicleId),
          eq(transportVehicles.schoolId, transportRoutes.schoolId),
        ),
      )
      .innerJoin(
        transportShifts,
        and(
          eq(transportShifts.id, transportRoutes.shiftId),
          eq(transportShifts.schoolId, transportRoutes.schoolId),
        ),
      )
      .leftJoin(
        transportDrivers,
        and(
          eq(transportDrivers.id, transportVehicles.driverId),
          eq(transportDrivers.schoolId, transportVehicles.schoolId),
        ),
      )
      .where(
        and(
          eq(transportRoutes.id, input.routeId),
          eq(transportRoutes.schoolId, schoolId),
        ),
      )
      .limit(1);
    if (!route) throw new NotFoundError("Transport route not found");
    if (!route.isActive || !route.vehicleActive || !route.shiftActive) {
      throw new ConflictError(
        "The route, vehicle, and shift must all be active",
      );
    }
    if (route.driverId && !route.driverActive) {
      throw new ConflictError(
        "The route vehicle's assigned driver is inactive",
      );
    }
    const [existing] = await database
      .select({ id: studentTransportAssignments.id })
      .from(studentTransportAssignments)
      .where(
        and(
          eq(studentTransportAssignments.studentId, input.studentId),
          eq(studentTransportAssignments.schoolId, schoolId),
        ),
      )
      .limit(1);
    const [assignment] = await database
      .insert(studentTransportAssignments)
      .values({
        id: randomUUID(),
        schoolId,
        studentId: input.studentId,
        routeId: route.id,
        vehicleId: route.vehicleId,
        driverId: route.driverId,
        shiftId: route.shiftId,
        routeName: route.name,
        shift: route.shiftName,
        vehicleRegistration: route.vehicleRegistration,
        pickupLocation: input.pickupLocation,
        dropoffLocation: input.dropoffLocation,
        driverName: route.driverName,
        driverPhone: route.driverPhone,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: [
          studentTransportAssignments.studentId,
          studentTransportAssignments.schoolId,
        ],
        set: {
          routeId: route.id,
          vehicleId: route.vehicleId,
          driverId: route.driverId,
          shiftId: route.shiftId,
          routeName: route.name,
          shift: route.shiftName,
          vehicleRegistration: route.vehicleRegistration,
          pickupLocation: input.pickupLocation,
          dropoffLocation: input.dropoffLocation,
          driverName: route.driverName,
          driverPhone: route.driverPhone,
          updatedAt: new Date(),
        },
      })
      .returning();
    await recordAudit({
      action: existing ? "UPDATE" : "CREATE",
      actorId: actor.id,
      schoolId,
      entityType: "StudentTransportAssignment",
      entityId: assignment.id,
      metadata: {
        studentId: student.id,
        routeName: assignment.routeName,
        shift: assignment.shift,
      },
      ...auditContext,
    });
    return assignment;
  }

  static async list(
    schoolId,
    actor,
    {
      page,
      pageSize,
      isActive,
      lifecycleStatus,
      search,
      streamId,
      classLevelId,
      branchId,
    },
  ) {
    const database = getDatabase();
    const filters = [eq(students.schoolId, schoolId)];
    if (actor.role === "BRANCH_ADMIN") {
      filters.push(eq(students.branchId, actor.branchId));
    } else if (branchId) {
      filters.push(eq(students.branchId, branchId));
    }
    if (isActive && isActive !== "all") {
      filters.push(eq(students.isActive, isActive === "true"));
    }
    if (lifecycleStatus && lifecycleStatus !== "all") {
      filters.push(eq(students.lifecycleStatus, lifecycleStatus));
    }
    if (search) {
      const term = `%${search}%`;
      const fullName = sql`btrim(concat_ws(' ', ${students.firstName}, ${students.middleName}, ${students.lastName}))`;
      const tokens = search.split(/\s+/).filter(Boolean);
      const nameMatch =
        tokens.length > 1
          ? and(...tokens.map((token) => ilike(fullName, `%${token}%`)))
          : ilike(fullName, term);
      filters.push(
        or(
          nameMatch,
          ilike(students.firstName, term),
          ilike(students.lastName, term),
          ilike(students.admissionNo, term),
          ilike(students.birthCertificateNumber, term),
        ),
      );
    }
    if (streamId) {
      filters.push(
        sql`exists (select 1 from "enrollments" e where e.student_id = ${students.id} and e.status = 'ACTIVE' and e.stream_id = ${streamId})`,
      );
    }
    if (classLevelId) {
      filters.push(
        sql`exists (select 1 from "enrollments" e inner join "streams" s on s.id = e.stream_id where e.student_id = ${students.id} and e.status = 'ACTIVE' and s.class_level_id = ${classLevelId})`,
      );
    }
    const where = and(...filters);
    const [totalRow] = await database
      .select({ total: count() })
      .from(students)
      .where(where);
    const rows = await database
      .select({
        student: students,
        branchName: schoolBranches.name,
        placement: placementSubquery,
        guardians: guardiansSubquery,
      })
      .from(students)
      .leftJoin(
        schoolBranches,
        and(
          eq(schoolBranches.id, students.branchId),
          eq(schoolBranches.schoolId, students.schoolId),
        ),
      )
      .where(where)
      .orderBy(asc(students.lastName), asc(students.firstName))
      .limit(pageSize)
      .offset((page - 1) * pageSize);
    return {
      items: rows.map(({ student, branchName, placement, guardians }) => ({
        id: student.id,
        firstName: student.firstName,
        middleName: student.middleName,
        lastName: student.lastName,
        fullName: [student.firstName, student.middleName, student.lastName]
          .filter(Boolean)
          .join(" "),
        admissionNo: student.admissionNo,
        dateOfBirth: student.dateOfBirth,
        gender: student.gender,
        birthCertificateNumber: student.birthCertificateNumber,
        bloodGroup: student.bloodGroup,
        admissionDate: student.admissionDate,
        isActive: student.isActive,
        lifecycleStatus: student.lifecycleStatus,
        isSuspended: student.isSuspended,
        suspensionReason: student.suspensionReason,
        suspendedAt: student.suspendedAt,
        branchId: student.branchId,
        branchName: branchName || null,
        userId: student.userId,
        placement: placement || null,
        guardians: guardians || [],
      })),
      total: Number(totalRow?.total || 0),
      page,
      pageSize,
      pageCount: Math.max(
        1,
        Math.ceil(Number(totalRow?.total || 0) / pageSize),
      ),
    };
  }

  static async create(schoolId, actor, input, auditContext = {}) {
    const database = getDatabase();
    const branchId =
      actor.role === "BRANCH_ADMIN" ? actor.branchId : (input.branchId ?? null);
    if (branchId) {
      const [branch] = await database
        .select({ id: schoolBranches.id })
        .from(schoolBranches)
        .where(
          and(
            eq(schoolBranches.id, branchId),
            eq(schoolBranches.schoolId, schoolId),
          ),
        )
        .limit(1);
      if (!branch) throw new NotFoundError("Branch not found in this school");
    }
    let placement = null;
    if (input.placement) {
      await validateStream(database, schoolId, input.placement.streamId);
      await validateAcademicYear(
        database,
        schoolId,
        input.placement.academicYearId,
      );
      placement = input.placement;
    }
    if (input.guardianIds?.length) {
      const [guardianCount] = await database
        .select({ total: count() })
        .from(parents)
        .where(
          and(
            eq(parents.schoolId, schoolId),
            inArray(parents.id, input.guardianIds),
          ),
        );
      if (Number(guardianCount?.total || 0) !== input.guardianIds.length) {
        throw new NotFoundError(
          "One or more guardians were not found in this school",
        );
      }
    }
    const studentId = randomUUID();
    const student = await database.transaction(async (tx) => {
      let admissionNo = input.admissionNo;
      if (admissionNo) {
        const [duplicate] = await tx
          .select({ id: students.id })
          .from(students)
          .where(
            and(
              eq(students.schoolId, schoolId),
              eq(students.admissionNo, admissionNo),
            ),
          )
          .limit(1);
        if (duplicate)
          throw new ConflictError(
            "That admission number is already used by another student",
          );
      } else {
        admissionNo = await nextStudentAdmissionNo(tx, schoolId);
      }
      const [created] = await tx
        .insert(students)
        .values({
          id: studentId,
          schoolId,
          branchId,
          firstName: input.firstName,
          middleName: input.middleName ?? null,
          lastName: input.lastName,
          gender: input.gender,
          dateOfBirth: input.dateOfBirth,
          nationalIdNumber: input.nationalIdNumber ?? null,
          passportNumber: input.passportNumber ?? null,
          birthCertificateNumber: input.birthCertificateNumber ?? null,
          bloodGroup: input.bloodGroup ?? null,
          admissionNo,
          admissionDate:
            input.admissionDate ?? new Date().toISOString().slice(0, 10),
        })
        .returning();
      if (placement) {
        await tx.insert(enrollments).values({
          id: randomUUID(),
          schoolId,
          studentId: created.id,
          streamId: placement.streamId,
          academicYearId: placement.academicYearId,
          status: "ACTIVE",
        });
      }
      for (const [index, parentId] of (input.guardianIds || []).entries()) {
        await tx.insert(parentStudents).values({
          parentId,
          studentId: created.id,
          isPrimaryContact: index === 0,
          isFinanciallyResponsible: index === 0,
          canPickUp: true,
        });
      }
      return created;
    });
    await recordAudit({
      action: "CREATE",
      actorId: actor.id,
      schoolId,
      entityType: "Student",
      entityId: student.id,
      metadata: {
        admissionNo: student.admissionNo,
        source: "students-directory",
      },
      ...auditContext,
    });
    return student;
  }

  static async details(schoolId, studentId, actor) {
    const database = getDatabase();
    const student = await findStudent(database, schoolId, studentId, actor);
    const [branch, placements, guardians, application, lifecycleEvents] =
      await Promise.all([
        student.branchId
          ? database
              .select({ id: schoolBranches.id, name: schoolBranches.name })
              .from(schoolBranches)
              .where(
                and(
                  eq(schoolBranches.id, student.branchId),
                  eq(schoolBranches.schoolId, schoolId),
                ),
              )
              .limit(1)
          : Promise.resolve([]),
        database
          .select({
            enrollmentId: enrollments.id,
            status: enrollments.status,
            enrolledAt: enrollments.enrolledAt,
            streamId: streams.id,
            streamName: streams.name,
            classLevelId: classLevels.id,
            className: classLevels.name,
            academicYearId: academicYears.id,
            academicYear: academicYears.name,
          })
          .from(enrollments)
          .innerJoin(streams, eq(enrollments.streamId, streams.id))
          .innerJoin(classLevels, eq(streams.classLevelId, classLevels.id))
          .innerJoin(
            academicYears,
            eq(enrollments.academicYearId, academicYears.id),
          )
          .where(
            and(
              eq(enrollments.studentId, studentId),
              eq(enrollments.schoolId, schoolId),
            ),
          )
          .orderBy(desc(enrollments.enrolledAt)),
        database
          .select({
            id: parents.id,
            firstName: parents.firstName,
            middleName: parents.middleName,
            lastName: parents.lastName,
            relation: parents.relation,
            phone: parents.phone,
            email: parents.email,
            isPrimaryContact: parentStudents.isPrimaryContact,
          })
          .from(parentStudents)
          .innerJoin(parents, eq(parentStudents.parentId, parents.id))
          .where(
            and(
              eq(parentStudents.studentId, studentId),
              eq(parents.schoolId, schoolId),
            ),
          )
          .orderBy(
            desc(parentStudents.isPrimaryContact),
            asc(parents.lastName),
          ),
        database
          .select({
            id: admissionApplications.id,
            applicationNo: admissionApplications.applicationNo,
            status: admissionApplications.status,
            academicYear: academicYears.name,
          })
          .from(admissionApplications)
          .innerJoin(
            academicYears,
            and(
              eq(admissionApplications.academicYearId, academicYears.id),
              eq(admissionApplications.schoolId, academicYears.schoolId),
            ),
          )
          .where(
            and(
              eq(admissionApplications.convertedStudentId, studentId),
              eq(admissionApplications.schoolId, schoolId),
            ),
          )
          .limit(1),
        database
          .select({
            id: auditLogs.id,
            eventType: sql`${auditLogs.metadata}->>'lifecycleEvent'`,
            reason: sql`${auditLogs.metadata}->>'reason'`,
            fromBranchId: sql`${auditLogs.metadata}->>'fromBranchId'`,
            toBranchId: sql`${auditLogs.metadata}->>'toBranchId'`,
            fromBranchName: sql`${auditLogs.metadata}->>'fromBranchName'`,
            toBranchName: sql`${auditLogs.metadata}->>'toBranchName'`,
            fromStreamId: sql`${auditLogs.metadata}->>'fromStreamId'`,
            toStreamId: sql`${auditLogs.metadata}->>'toStreamId'`,
            fromClassName: sql`${auditLogs.metadata}->>'fromClassName'`,
            fromStreamName: sql`${auditLogs.metadata}->>'fromStreamName'`,
            toClassName: sql`${auditLogs.metadata}->>'toClassName'`,
            toStreamName: sql`${auditLogs.metadata}->>'toStreamName'`,
            fromAcademicYear: sql`${auditLogs.metadata}->>'fromAcademicYear'`,
            toAcademicYear: sql`${auditLogs.metadata}->>'toAcademicYear'`,
            createdAt: auditLogs.createdAt,
            actorName: users.fullName,
          })
          .from(auditLogs)
          .leftJoin(users, eq(users.id, auditLogs.actorId))
          .where(
            and(
              eq(auditLogs.schoolId, schoolId),
              eq(auditLogs.entityType, "Student"),
              eq(auditLogs.entityId, studentId),
              sql`${auditLogs.metadata}->>'lifecycleEvent' IS NOT NULL`,
            ),
          )
          .orderBy(desc(auditLogs.createdAt)),
      ]);
    return {
      ...student,
      fullName: [student.firstName, student.middleName, student.lastName]
        .filter(Boolean)
        .join(" "),
      branchName: branch[0]?.name || null,
      placements,
      lifecycleEvents,
      guardians: guardians.map((guardian) => ({
        ...guardian,
        name: [guardian.firstName, guardian.middleName, guardian.lastName]
          .filter(Boolean)
          .join(" "),
      })),
      application: application[0] || null,
    };
  }

  static async update(schoolId, studentId, actor, input, auditContext = {}) {
    const database = getDatabase();
    const existing = await findStudent(database, schoolId, studentId, actor);
    if (input.branchId !== undefined && actor.role === "BRANCH_ADMIN") {
      throw new ForbiddenError(
        "Branch administrators cannot move students between branches",
      );
    }
    const updates = {};
    for (const field of [
      "firstName",
      "middleName",
      "lastName",
      "gender",
      "dateOfBirth",
      "nationalIdNumber",
      "passportNumber",
      "birthCertificateNumber",
      "bloodGroup",
      "branchId",
    ]) {
      if (input[field] !== undefined) updates[field] = input[field];
    }
    if (updates.branchId) {
      const [branch] = await database
        .select({ id: schoolBranches.id })
        .from(schoolBranches)
        .where(
          and(
            eq(schoolBranches.id, updates.branchId),
            eq(schoolBranches.schoolId, schoolId),
          ),
        )
        .limit(1);
      if (!branch) throw new NotFoundError("Branch not found in this school");
    }
    const branchChanged =
      updates.branchId !== undefined &&
      (updates.branchId || null) !== (existing.branchId || null);
    if (branchChanged && existing.lifecycleStatus !== "ACTIVE") {
      throw new ConflictError(
        "A withdrawn or graduated student cannot be transferred",
      );
    }
    const [fromBranch, toBranch] = branchChanged
      ? await Promise.all([
          existing.branchId
            ? database
                .select({ name: schoolBranches.name })
                .from(schoolBranches)
                .where(eq(schoolBranches.id, existing.branchId))
                .limit(1)
            : Promise.resolve([]),
          updates.branchId
            ? database
                .select({ name: schoolBranches.name })
                .from(schoolBranches)
                .where(eq(schoolBranches.id, updates.branchId))
                .limit(1)
            : Promise.resolve([]),
        ])
      : [[], []];
    const student = await database.transaction(async (tx) => {
      const [updated] = await tx
        .update(students)
        .set({ ...updates })
        .where(and(eq(students.id, studentId), eq(students.schoolId, schoolId)))
        .returning();
      if (!updated) throw new NotFoundError("Student not found");
      const namesChanged =
        updates.firstName !== undefined ||
        updates.lastName !== undefined ||
        updates.middleName !== undefined;
      if (namesChanged && updated.userId) {
        await tx
          .update(users)
          .set({
            fullName: [updated.firstName, updated.middleName, updated.lastName]
              .filter(Boolean)
              .join(" "),
          })
          .where(eq(users.id, updated.userId));
      }
      if (branchChanged && updated.userId) {
        await tx
          .update(users)
          .set({ branchId: updated.branchId })
          .where(eq(users.id, updated.userId));
      }
      return updated;
    });
    await recordAudit({
      action: "UPDATE",
      actorId: actor.id,
      schoolId,
      entityType: "Student",
      entityId: student.id,
      metadata: branchChanged
        ? {
            fields: Object.keys(updates),
            lifecycleEvent: "BRANCH_TRANSFER",
            fromBranchId: existing.branchId,
            toBranchId: student.branchId,
            fromBranchName: fromBranch[0]?.name || "School-wide",
            toBranchName: toBranch[0]?.name || "School-wide",
          }
        : { fields: Object.keys(updates) },
      ...auditContext,
    });
    return student;
  }

  static async setPlacement(
    schoolId,
    studentId,
    actor,
    { streamId, academicYearId },
    auditContext = {},
  ) {
    const database = getDatabase();
    const student = await findStudent(database, schoolId, studentId, actor);
    if (student.lifecycleStatus !== "ACTIVE" || !student.isActive) {
      throw new ConflictError("Only active students can be promoted or placed");
    }
    const targetStream = await validateStream(database, schoolId, streamId);
    const targetYear = await validateAcademicYear(
      database,
      schoolId,
      academicYearId,
    );
    const [current] = await database
      .select({
        id: enrollments.id,
        streamId: enrollments.streamId,
        academicYearId: enrollments.academicYearId,
        yearStartDate: academicYears.startDate,
        yearName: academicYears.name,
        streamName: streams.name,
        className: classLevels.name,
      })
      .from(enrollments)
      .innerJoin(
        academicYears,
        eq(enrollments.academicYearId, academicYears.id),
      )
      .innerJoin(streams, eq(enrollments.streamId, streams.id))
      .innerJoin(classLevels, eq(streams.classLevelId, classLevels.id))
      .where(
        and(
          eq(enrollments.studentId, studentId),
          eq(enrollments.schoolId, schoolId),
          eq(enrollments.status, "ACTIVE"),
        ),
      )
      .limit(1);
    if (
      current &&
      current.academicYearId !== academicYearId &&
      targetYear.startDate <= current.yearStartDate
    ) {
      throw new BadRequestError(
        "Students can only be promoted into a later academic year.",
      );
    }
    if (current?.academicYearId !== academicYearId) {
      const [existingYearEnrollment] = await database
        .select({ id: enrollments.id })
        .from(enrollments)
        .where(
          and(
            eq(enrollments.studentId, studentId),
            eq(enrollments.schoolId, schoolId),
            eq(enrollments.academicYearId, academicYearId),
          ),
        )
        .limit(1);
      if (existingYearEnrollment) {
        throw new ConflictError(
          "The student already has enrollment history for the selected academic year",
        );
      }
    }
    if (current?.academicYearId === academicYearId) {
      if (current.streamId === streamId) {
        throw new ConflictError(
          "The student is already assigned to this stream for the selected year",
        );
      }
      const [updated] = await database
        .update(enrollments)
        .set({ streamId })
        .where(
          and(
            eq(enrollments.id, current.id),
            eq(enrollments.schoolId, schoolId),
          ),
        )
        .returning();
      await recordAudit({
        action: "UPDATE",
        actorId: actor.id,
        schoolId,
        entityType: "Student",
        entityId: studentId,
        metadata: {
          lifecycleEvent: "CLASS_TRANSFER",
          fromStreamId: current.streamId,
          toStreamId: streamId,
          fromClassName: current.className,
          fromStreamName: current.streamName,
          toClassName: targetStream.className,
          toStreamName: targetStream.name,
          academicYearId,
        },
        ...auditContext,
      });
      return updated;
    }
    const enrollment = await database.transaction(async (tx) => {
      if (current) {
        await tx
          .update(enrollments)
          .set({ status: "COMPLETED" })
          .where(eq(enrollments.id, current.id));
      }
      const [created] = await tx
        .insert(enrollments)
        .values({
          id: randomUUID(),
          schoolId,
          studentId,
          streamId,
          academicYearId,
          status: "ACTIVE",
        })
        .returning();
      return created;
    });
    await recordAudit({
      action: "UPDATE",
      actorId: actor.id,
      schoolId,
      entityType: "Student",
      entityId: studentId,
      metadata: {
        lifecycleEvent: current ? "PROMOTION" : "PLACEMENT_ASSIGNED",
        enrollmentId: enrollment.id,
        fromAcademicYearId: current?.academicYearId || null,
        toAcademicYearId: academicYearId,
        academicYear: targetYear.name,
        fromAcademicYear: current?.yearName || null,
        toAcademicYear: targetYear.name,
        fromClassName: current?.className || null,
        fromStreamName: current?.streamName || null,
        toClassName: targetStream.className,
        toStreamName: targetStream.name,
      },
      ...auditContext,
    });
    return enrollment;
  }

  static async bulkPromote(
    schoolId,
    actor,
    { studentIds, streamId, academicYearId },
    auditContext = {},
  ) {
    const database = getDatabase();
    const targetYear = await validateAcademicYear(
      database,
      schoolId,
      academicYearId,
    );
    const targetStream = await validateStream(database, schoolId, streamId);
    const studentFilters = [
      eq(students.schoolId, schoolId),
      inArray(students.id, studentIds),
    ];
    if (actor.role === "BRANCH_ADMIN") {
      studentFilters.push(eq(students.branchId, actor.branchId));
    }
    const candidates = await database
      .select({
        id: students.id,
        lifecycleStatus: students.lifecycleStatus,
        isActive: students.isActive,
      })
      .from(students)
      .where(and(...studentFilters));
    if (candidates.length !== studentIds.length) {
      throw new NotFoundError(
        "One or more selected students were not found in your school scope",
      );
    }
    if (
      candidates.some(
        (student) => student.lifecycleStatus !== "ACTIVE" || !student.isActive,
      )
    ) {
      throw new ConflictError("Only active students can be promoted");
    }
    const currentEnrollments = await database
      .select({
        id: enrollments.id,
        studentId: enrollments.studentId,
        academicYearId: enrollments.academicYearId,
        yearStartDate: academicYears.startDate,
        yearName: academicYears.name,
        streamName: streams.name,
        className: classLevels.name,
      })
      .from(enrollments)
      .innerJoin(
        academicYears,
        eq(enrollments.academicYearId, academicYears.id),
      )
      .innerJoin(streams, eq(enrollments.streamId, streams.id))
      .innerJoin(classLevels, eq(streams.classLevelId, classLevels.id))
      .where(
        and(
          eq(enrollments.schoolId, schoolId),
          inArray(enrollments.studentId, studentIds),
          eq(enrollments.status, "ACTIVE"),
        ),
      );
    const currentByStudent = new Map(
      currentEnrollments.map((enrollment) => [
        enrollment.studentId,
        enrollment,
      ]),
    );
    if (studentIds.some((id) => !currentByStudent.has(id))) {
      throw new ConflictError(
        "Every selected student must have a current class placement before promotion",
      );
    }
    if (
      studentIds.some(
        (id) => targetYear.startDate <= currentByStudent.get(id).yearStartDate,
      )
    ) {
      throw new BadRequestError(
        "The target academic year must be later than each student's current year.",
      );
    }
    const previousTargetEnrollments = await database
      .select({ studentId: enrollments.studentId })
      .from(enrollments)
      .where(
        and(
          eq(enrollments.schoolId, schoolId),
          inArray(enrollments.studentId, studentIds),
          eq(enrollments.academicYearId, academicYearId),
        ),
      );
    if (previousTargetEnrollments.length) {
      throw new ConflictError(
        "Some selected students already have enrollment history for the target academic year",
      );
    }

    const createdEnrollments = await database.transaction(async (tx) => {
      await tx
        .update(enrollments)
        .set({ status: "COMPLETED" })
        .where(
          and(
            eq(enrollments.schoolId, schoolId),
            inArray(enrollments.studentId, studentIds),
            eq(enrollments.status, "ACTIVE"),
          ),
        );
      const created = await tx
        .insert(enrollments)
        .values(
          studentIds.map((id) => ({
            id: randomUUID(),
            schoolId,
            studentId: id,
            streamId,
            academicYearId,
            status: "ACTIVE",
          })),
        )
        .returning();
      await tx.insert(auditLogs).values(
        created.map((enrollment) => ({
          id: randomUUID(),
          action: "UPDATE",
          actorId: actor.id,
          schoolId,
          entityType: "Student",
          entityId: enrollment.studentId,
          ipAddress: auditContext.ipAddress || null,
          userAgent: auditContext.userAgent || null,
          traceId: randomUUID().replaceAll("-", ""),
          metadata: {
            lifecycleEvent: "PROMOTION",
            enrollmentId: enrollment.id,
            fromAcademicYearId: currentByStudent.get(enrollment.studentId)
              .academicYearId,
            toAcademicYearId: academicYearId,
            academicYear: targetYear.name,
            fromAcademicYear: currentByStudent.get(enrollment.studentId)
              .yearName,
            toAcademicYear: targetYear.name,
            fromClassName: currentByStudent.get(enrollment.studentId).className,
            fromStreamName: currentByStudent.get(enrollment.studentId)
              .streamName,
            toClassName: targetStream.className,
            toStreamName: targetStream.name,
            bulk: true,
          },
        })),
      );
      return created;
    });
    return {
      promoted: createdEnrollments.length,
      academicYear: targetYear.name,
    };
  }

  static async setLifecycle(
    schoolId,
    studentId,
    actor,
    { status, reason },
    auditContext = {},
  ) {
    const database = getDatabase();
    const existing = await findStudent(database, schoolId, studentId, actor);
    if (existing.lifecycleStatus !== "ACTIVE") {
      throw new ConflictError("This student has already left the school");
    }
    const enrollmentStatus = status === "GRADUATED" ? "GRADUATED" : "WITHDRAWN";
    const student = await database.transaction(async (tx) => {
      const [updated] = await tx
        .update(students)
        .set({ lifecycleStatus: status, isActive: false })
        .where(
          and(
            eq(students.id, studentId),
            eq(students.schoolId, schoolId),
            eq(students.lifecycleStatus, "ACTIVE"),
          ),
        )
        .returning();
      if (!updated) {
        throw new ConflictError("This student has already left the school");
      }
      await tx
        .update(enrollments)
        .set({ status: enrollmentStatus })
        .where(
          and(
            eq(enrollments.studentId, studentId),
            eq(enrollments.schoolId, schoolId),
            eq(enrollments.status, "ACTIVE"),
          ),
        );
      if (existing.userId) {
        const now = new Date();
        await tx
          .update(users)
          .set({ isActive: false, currentSessionId: null })
          .where(eq(users.id, existing.userId));
        await tx
          .update(refreshSessions)
          .set({ revokedAt: now, updatedAt: now })
          .where(
            and(
              eq(refreshSessions.userId, existing.userId),
              isNull(refreshSessions.revokedAt),
            ),
          );
      }
      return updated;
    });
    await recordAudit({
      action: "UPDATE",
      actorId: actor.id,
      schoolId,
      entityType: "Student",
      entityId: studentId,
      metadata: { lifecycleEvent: status, reason },
      ...auditContext,
    });
    return student;
  }

  static async setActive(
    schoolId,
    studentId,
    actor,
    isActive,
    auditContext = {},
  ) {
    const database = getDatabase();
    const existing = await findStudent(database, schoolId, studentId, actor);
    if (isActive && existing.lifecycleStatus !== "ACTIVE") {
      throw new ConflictError(
        "Withdrawn or graduated students cannot be reactivated",
      );
    }
    const [student] = await database
      .update(students)
      .set({ isActive })
      .where(and(eq(students.id, studentId), eq(students.schoolId, schoolId)))
      .returning();
    if (!student) throw new NotFoundError("Student not found");
    await recordAudit({
      action: "UPDATE",
      actorId: actor.id,
      schoolId,
      entityType: "Student",
      entityId: studentId,
      metadata: { isActive },
      ...auditContext,
    });
    return student;
  }

  static async setSuspension(
    schoolId,
    studentId,
    actor,
    { isSuspended, reason },
    auditContext = {},
  ) {
    const database = getDatabase();
    const existing = await findStudent(database, schoolId, studentId, actor);
    if (existing.lifecycleStatus !== "ACTIVE") {
      throw new ConflictError(
        "Withdrawn or graduated students cannot be suspended",
      );
    }
    const now = new Date();
    const student = await database.transaction(async (tx) => {
      const [updated] = await tx
        .update(students)
        .set(
          isSuspended
            ? {
                isSuspended: true,
                suspensionReason: reason,
                suspendedAt: now,
                suspendedBy: actor.id,
              }
            : {
                isSuspended: false,
                suspensionReason: null,
                suspendedAt: null,
                suspendedBy: null,
              },
        )
        .where(and(eq(students.id, studentId), eq(students.schoolId, schoolId)))
        .returning();
      if (!updated) throw new NotFoundError("Student not found");

      if (isSuspended) {
        const linkedUsers = await tx
          .select({ id: users.id })
          .from(parentStudents)
          .innerJoin(parents, eq(parentStudents.parentId, parents.id))
          .innerJoin(
            users,
            and(eq(users.id, parents.userId), eq(users.role, "PARENT")),
          )
          .where(
            and(
              eq(parentStudents.studentId, studentId),
              eq(parents.schoolId, schoolId),
            ),
          );
        const userIds = [
          existing.userId,
          ...linkedUsers.map(({ id }) => id),
        ].filter(Boolean);

        if (userIds.length) {
          await tx
            .update(users)
            .set({ currentSessionId: null })
            .where(inArray(users.id, userIds));
          await tx
            .update(refreshSessions)
            .set({ revokedAt: now, updatedAt: now })
            .where(
              and(
                inArray(refreshSessions.userId, userIds),
                isNull(refreshSessions.revokedAt),
              ),
            );
        }
      }

      return updated;
    });

    await recordAudit({
      action: "UPDATE",
      actorId: actor.id,
      schoolId,
      entityType: "Student",
      entityId: studentId,
      metadata: {
        isSuspended,
        reason: isSuspended ? reason : null,
      },
      ...auditContext,
    });
    return student;
  }
}
