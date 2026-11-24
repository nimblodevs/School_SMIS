import { BadRequestError } from "../../shared/errors/AppError.js";
import { CocurricularService } from "./cocurricular.service.js";
import {
  activityEventParamsSchema,
  activityIdParamsSchema,
  activitySessionParamsSchema,
  addActivityMemberSchema,
  addEventParticipantSchema,
  assignActivityStaffSchema,
  bulkAddActivityMembersSchema,
  cocurricularReportQuerySchema,
  createAchievementSchema,
  createActivityAchievementSchema,
  createActivitySchema,
  createEventSchema,
  createSessionSchema,
  eventParamsSchema,
  eventParticipantParamsSchema,
  listActivitiesQuerySchema,
  listEventsQuerySchema,
  listMembersQuerySchema,
  listSessionsQuerySchema,
  membershipParamsSchema,
  recordSessionAttendanceSchema,
  sessionParamsSchema,
  staffAssignmentParamsSchema,
  studentAchievementParamsSchema,
  studentParamsSchema,
  updateAchievementSchema,
  updateActivityMemberSchema,
  updateActivitySchema,
  updateEventParticipantSchema,
  updateEventSchema,
  updateSessionSchema,
} from "./cocurricular.validation.js";

function parseOrThrow(schema, payload) {
  const result = schema.safeParse(payload);
  if (!result.success) {
    throw new BadRequestError("Validation error", result.error.format());
  }
  return result.data;
}

function auditMeta(req) {
  return {
    ipAddress: req.ip,
    userAgent: req.headers["user-agent"],
  };
}

export class CocurricularController {
  static async meta(req, res, next) {
    try {
      const data = await CocurricularService.getMetadata(req.schoolId);
      return res.json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  static async patronDashboard(req, res, next) {
    try {
      const data = await CocurricularService.getPatronDashboard(
        req.schoolId,
        req.user,
      );
      return res.json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  static async listActivities(req, res, next) {
    try {
      const query = parseOrThrow(listActivitiesQuerySchema, req.query);
      const data = await CocurricularService.listActivities(
        req.schoolId,
        req.user,
        query,
      );
      return res.json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  static async getActivity(req, res, next) {
    try {
      const { activityId } = parseOrThrow(activityIdParamsSchema, req.params);
      const data = await CocurricularService.getActivityDetails(
        req.schoolId,
        activityId,
        req.user,
      );
      return res.json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  static async createActivity(req, res, next) {
    try {
      const body = parseOrThrow(createActivitySchema, req.body);
      const data = await CocurricularService.createActivity(
        req.schoolId,
        req.user,
        body,
        auditMeta(req),
      );
      return res.status(201).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  static async updateActivity(req, res, next) {
    try {
      const { activityId } = parseOrThrow(activityIdParamsSchema, req.params);
      const body = parseOrThrow(updateActivitySchema, req.body);
      const data = await CocurricularService.updateActivity(
        req.schoolId,
        activityId,
        req.user,
        body,
        auditMeta(req),
      );
      return res.json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  static async deleteActivity(req, res, next) {
    try {
      const { activityId } = parseOrThrow(activityIdParamsSchema, req.params);
      const data = await CocurricularService.deleteActivity(
        req.schoolId,
        activityId,
        req.user,
        auditMeta(req),
      );
      return res.json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  static async listStaff(req, res, next) {
    try {
      const { activityId } = parseOrThrow(activityIdParamsSchema, req.params);
      const data = await CocurricularService.listStaff(req.schoolId, activityId);
      return res.json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  static async assignStaff(req, res, next) {
    try {
      const { activityId } = parseOrThrow(activityIdParamsSchema, req.params);
      const body = parseOrThrow(assignActivityStaffSchema, req.body);
      const data = await CocurricularService.assignStaff(
        req.schoolId,
        activityId,
        req.user,
        body,
        auditMeta(req),
      );
      return res.status(201).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  static async removeStaff(req, res, next) {
    try {
      const { activityId, staffAssignmentId } = parseOrThrow(
        staffAssignmentParamsSchema,
        req.params,
      );
      const data = await CocurricularService.removeStaff(
        req.schoolId,
        activityId,
        staffAssignmentId,
        req.user,
        auditMeta(req),
      );
      return res.json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  static async listMembers(req, res, next) {
    try {
      const { activityId } = parseOrThrow(activityIdParamsSchema, req.params);
      const query = parseOrThrow(listMembersQuerySchema, req.query);
      const data = await CocurricularService.listMembers(
        req.schoolId,
        activityId,
        query,
      );
      return res.json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  static async addMember(req, res, next) {
    try {
      const { activityId } = parseOrThrow(activityIdParamsSchema, req.params);
      const body = parseOrThrow(addActivityMemberSchema, req.body);
      const data = await CocurricularService.addMember(
        req.schoolId,
        activityId,
        req.user,
        body,
        auditMeta(req),
      );
      return res.status(201).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  static async bulkAddMembers(req, res, next) {
    try {
      const { activityId } = parseOrThrow(activityIdParamsSchema, req.params);
      const body = parseOrThrow(bulkAddActivityMembersSchema, req.body);
      const data = await CocurricularService.bulkAddMembers(
        req.schoolId,
        activityId,
        req.user,
        body,
        auditMeta(req),
      );
      return res.status(201).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  static async updateMember(req, res, next) {
    try {
      const { activityId, membershipId } = parseOrThrow(
        membershipParamsSchema,
        req.params,
      );
      const body = parseOrThrow(updateActivityMemberSchema, req.body);
      const data = await CocurricularService.updateMember(
        req.schoolId,
        activityId,
        membershipId,
        req.user,
        body,
        auditMeta(req),
      );
      return res.json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  static async withdrawMember(req, res, next) {
    try {
      const { activityId, membershipId } = parseOrThrow(
        membershipParamsSchema,
        req.params,
      );
      const data = await CocurricularService.withdrawMember(
        req.schoolId,
        activityId,
        membershipId,
        req.user,
        auditMeta(req),
      );
      return res.json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  static async listSessions(req, res, next) {
    try {
      const { activityId } = parseOrThrow(activityIdParamsSchema, req.params);
      const query = parseOrThrow(listSessionsQuerySchema, req.query);
      const data = await CocurricularService.listSessions(
        req.schoolId,
        activityId,
        query,
      );
      return res.json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  static async createSession(req, res, next) {
    try {
      const { activityId } = parseOrThrow(activityIdParamsSchema, req.params);
      const body = parseOrThrow(createSessionSchema, req.body);
      const data = await CocurricularService.createSession(
        req.schoolId,
        activityId,
        req.user,
        body,
        auditMeta(req),
      );
      return res.status(201).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  static async updateSession(req, res, next) {
    try {
      const { activityId, sessionId } = parseOrThrow(
        activitySessionParamsSchema,
        req.params,
      );
      const body = parseOrThrow(updateSessionSchema, req.body);
      const data = await CocurricularService.updateSession(
        req.schoolId,
        activityId,
        sessionId,
        req.user,
        body,
        auditMeta(req),
      );
      return res.json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  static async deleteSession(req, res, next) {
    try {
      const { activityId, sessionId } = parseOrThrow(
        activitySessionParamsSchema,
        req.params,
      );
      const data = await CocurricularService.deleteSession(
        req.schoolId,
        activityId,
        sessionId,
        req.user,
        auditMeta(req),
      );
      return res.json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  static async getSessionAttendance(req, res, next) {
    try {
      const { sessionId } = parseOrThrow(sessionParamsSchema, req.params);
      const data = await CocurricularService.getSessionAttendance(
        req.schoolId,
        sessionId,
      );
      return res.json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  static async recordSessionAttendance(req, res, next) {
    try {
      const { sessionId } = parseOrThrow(sessionParamsSchema, req.params);
      const body = parseOrThrow(recordSessionAttendanceSchema, req.body);
      const data = await CocurricularService.recordSessionAttendance(
        req.schoolId,
        sessionId,
        req.user,
        body,
        auditMeta(req),
      );
      return res.json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  static async listEvents(req, res, next) {
    try {
      const { activityId } = parseOrThrow(activityIdParamsSchema, req.params);
      const query = parseOrThrow(listEventsQuerySchema, req.query);
      const data = await CocurricularService.listEvents(
        req.schoolId,
        activityId,
        query,
      );
      return res.json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  static async createEvent(req, res, next) {
    try {
      const { activityId } = parseOrThrow(activityIdParamsSchema, req.params);
      const body = parseOrThrow(createEventSchema, req.body);
      const data = await CocurricularService.createEvent(
        req.schoolId,
        activityId,
        req.user,
        body,
        auditMeta(req),
      );
      return res.status(201).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  static async updateEvent(req, res, next) {
    try {
      const { activityId, eventId } = parseOrThrow(
        activityEventParamsSchema,
        req.params,
      );
      const body = parseOrThrow(updateEventSchema, req.body);
      const data = await CocurricularService.updateEvent(
        req.schoolId,
        activityId,
        eventId,
        req.user,
        body,
        auditMeta(req),
      );
      return res.json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  static async deleteEvent(req, res, next) {
    try {
      const { activityId, eventId } = parseOrThrow(
        activityEventParamsSchema,
        req.params,
      );
      const data = await CocurricularService.deleteEvent(
        req.schoolId,
        activityId,
        eventId,
        req.user,
        auditMeta(req),
      );
      return res.json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  static async notifyEvent(req, res, next) {
    try {
      const { activityId, eventId } = parseOrThrow(
        activityEventParamsSchema,
        req.params,
      );
      const data = await CocurricularService.sendEventNotification(
        req.schoolId,
        activityId,
        eventId,
        req.user,
        auditMeta(req),
      );
      return res.json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  static async listEventParticipants(req, res, next) {
    try {
      const { eventId } = parseOrThrow(eventParamsSchema, req.params);
      const data = await CocurricularService.listEventParticipants(
        req.schoolId,
        eventId,
      );
      return res.json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  static async addEventParticipant(req, res, next) {
    try {
      const { eventId } = parseOrThrow(eventParamsSchema, req.params);
      const body = parseOrThrow(addEventParticipantSchema, req.body);
      const data = await CocurricularService.addEventParticipant(
        req.schoolId,
        eventId,
        req.user,
        body,
        auditMeta(req),
      );
      return res.status(201).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  static async updateEventParticipant(req, res, next) {
    try {
      const { eventId, participantId } = parseOrThrow(
        eventParticipantParamsSchema,
        req.params,
      );
      const body = parseOrThrow(updateEventParticipantSchema, req.body);
      const data = await CocurricularService.updateEventParticipant(
        req.schoolId,
        eventId,
        participantId,
        req.user,
        body,
        auditMeta(req),
      );
      return res.json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  static async removeEventParticipant(req, res, next) {
    try {
      const { eventId, participantId } = parseOrThrow(
        eventParticipantParamsSchema,
        req.params,
      );
      const data = await CocurricularService.removeEventParticipant(
        req.schoolId,
        eventId,
        participantId,
        req.user,
        auditMeta(req),
      );
      return res.json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  static async getStudentActivities(req, res, next) {
    try {
      const { studentId } = parseOrThrow(studentParamsSchema, req.params);
      const data = await CocurricularService.getStudentActivities(
        req.schoolId,
        studentId,
        req.user,
      );
      return res.json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  static async listStudentAchievements(req, res, next) {
    try {
      const { studentId } = parseOrThrow(studentParamsSchema, req.params);
      const data = await CocurricularService.listStudentAchievements(
        req.schoolId,
        studentId,
        req.user,
      );
      return res.json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  static async createStudentAchievement(req, res, next) {
    try {
      const { studentId } = parseOrThrow(studentParamsSchema, req.params);
      const body = parseOrThrow(createAchievementSchema, req.body);
      const data = await CocurricularService.createAchievement(
        req.schoolId,
        { studentId },
        req.user,
        body,
        auditMeta(req),
      );
      return res.status(201).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  static async createActivityAchievement(req, res, next) {
    try {
      const { activityId } = parseOrThrow(activityIdParamsSchema, req.params);
      const body = parseOrThrow(createActivityAchievementSchema, req.body);
      const data = await CocurricularService.createAchievement(
        req.schoolId,
        { activityId },
        req.user,
        body,
        auditMeta(req),
      );
      return res.status(201).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  static async updateStudentAchievement(req, res, next) {
    try {
      const { studentId, achievementId } = parseOrThrow(
        studentAchievementParamsSchema,
        req.params,
      );
      const body = parseOrThrow(updateAchievementSchema, req.body);
      const data = await CocurricularService.updateAchievement(
        req.schoolId,
        studentId,
        achievementId,
        req.user,
        body,
        auditMeta(req),
      );
      return res.json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  static async deleteStudentAchievement(req, res, next) {
    try {
      const { studentId, achievementId } = parseOrThrow(
        studentAchievementParamsSchema,
        req.params,
      );
      const data = await CocurricularService.deleteAchievement(
        req.schoolId,
        studentId,
        achievementId,
        req.user,
        auditMeta(req),
      );
      return res.json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  static async listParentChildren(req, res, next) {
    try {
      const data = await CocurricularService.listParentChildren(
        req.schoolId,
        req.user,
      );
      return res.json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  static async getParentChildActivities(req, res, next) {
    try {
      const { studentId } = parseOrThrow(studentParamsSchema, req.params);
      const data = await CocurricularService.getParentChildActivities(
        req.schoolId,
        studentId,
        req.user,
      );
      return res.json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  static async reports(req, res, next) {
    try {
      const query = parseOrThrow(cocurricularReportQuerySchema, req.query);
      const data = await CocurricularService.getReports(
        req.schoolId,
        req.user,
        query,
      );
      return res.json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }
}
