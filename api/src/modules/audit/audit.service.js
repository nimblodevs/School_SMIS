import { and, count, desc, eq, gte, ilike, lte, or } from "drizzle-orm";
import { getDatabase } from "../../db/client.js";
import { auditLogs, users } from "../../db/schema.js";

export class AuditService {
  static async list({ schoolId, action, search, from, to, page, pageSize }) {
    const filters = [eq(auditLogs.schoolId, schoolId)];
    if (action) filters.push(eq(auditLogs.action, action));
    if (from) filters.push(gte(auditLogs.createdAt, from));
    if (to) {
      const endOfDay = new Date(to);
      endOfDay.setUTCHours(23, 59, 59, 999);
      filters.push(lte(auditLogs.createdAt, endOfDay));
    }
    if (search) {
      const term = `%${search}%`;
      filters.push(
        or(
          ilike(auditLogs.entityType, term),
          ilike(auditLogs.entityId, term),
          ilike(users.fullName, term),
        ),
      );
    }
    const where = and(...filters);
    const [rows, [{ total }]] = await Promise.all([
      getDatabase()
        .select({
          id: auditLogs.id,
          action: auditLogs.action,
          entityType: auditLogs.entityType,
          entityId: auditLogs.entityId,
          traceId: auditLogs.traceId,
          createdAt: auditLogs.createdAt,
          actorName: users.fullName,
        })
        .from(auditLogs)
        .leftJoin(users, eq(users.id, auditLogs.actorId))
        .where(where)
        .orderBy(desc(auditLogs.createdAt))
        .limit(pageSize)
        .offset((page - 1) * pageSize),
      getDatabase()
        .select({ total: count() })
        .from(auditLogs)
        .leftJoin(users, eq(users.id, auditLogs.actorId))
        .where(where),
    ]);

    return {
      logs: rows,
      total: Number(total),
      page,
      pageSize,
      totalPages: Math.ceil(Number(total) / pageSize),
    };
  }
}
