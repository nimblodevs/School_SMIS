import { and, eq } from "drizzle-orm";
import { parentStudents, parents, students } from "../db/schema.js";
import { UnauthorizedError } from "./errors/AppError.js";

export async function assertNoSuspendedStudentAccess(database, user) {
  let suspendedStudent;

  if (user.role === "STUDENT") {
    [suspendedStudent] = await database
      .select({ id: students.id })
      .from(students)
      .where(and(eq(students.userId, user.id), eq(students.isSuspended, true)))
      .limit(1);
  } else if (user.role === "PARENT") {
    [suspendedStudent] = await database
      .select({ id: students.id })
      .from(parents)
      .innerJoin(parentStudents, eq(parentStudents.parentId, parents.id))
      .innerJoin(
        students,
        and(
          eq(students.id, parentStudents.studentId),
          eq(students.schoolId, parents.schoolId),
        ),
      )
      .where(
        and(
          eq(parents.userId, user.id),
          eq(students.isSuspended, true),
        ),
      )
      .limit(1);
  }

  if (suspendedStudent) {
    throw new UnauthorizedError(
      user.role === "STUDENT"
        ? "Your account is suspended. Contact your school administrator."
        : "Access is unavailable while a linked student is suspended. Contact your school administrator.",
    );
  }
}
