import { TimetableService } from "./timetable.service.js";
import {
  assignSubstitutionSchema,
  bulkAllocationsSchema,
  cloneVersionSchema,
  copyAllocationsSchema,
  createAllocationSchema,
  createEntrySchema,
  createPeriodSchema,
  createRoomSchema,
  createVersionSchema,
  lockEntrySchema,
  publishVersionSchema,
  reviewAvailabilitySchema,
  swapEntriesSchema,
  updateAllocationSchema,
  updateEntrySchema,
  updatePeriodSchema,
  updateRoomSchema,
  updateTimetableSettingsSchema,
  upsertAvailabilitySchema,
} from "./timetable.validation.js";

function parseBody(schema, body) {
  return schema.parse(body || {});
}

export class TimetableController {
  static async getMeta(req, res, next) {
    try {
      const data = await TimetableService.getMeta(req.schoolId, req.user);
      res.json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  static async getSettings(req, res, next) {
    try {
      const data = await TimetableService.getSettings(req.schoolId);
      res.json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  static async updateSettings(req, res, next) {
    try {
      const input = parseBody(updateTimetableSettingsSchema, req.body);
      const data = await TimetableService.updateSettings(
        req.schoolId,
        req.user,
        input,
      );
      res.json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  static async listPeriods(req, res, next) {
    try {
      const data = await TimetableService.listPeriods(req.schoolId);
      res.json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  static async createPeriod(req, res, next) {
    try {
      const input = parseBody(createPeriodSchema, req.body);
      const data = await TimetableService.createPeriod(
        req.schoolId,
        req.user,
        input,
      );
      res.status(201).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  static async updatePeriod(req, res, next) {
    try {
      const input = parseBody(updatePeriodSchema, req.body);
      const data = await TimetableService.updatePeriod(
        req.schoolId,
        req.user,
        req.params.id,
        input,
      );
      res.json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  static async deletePeriod(req, res, next) {
    try {
      const data = await TimetableService.deletePeriod(
        req.schoolId,
        req.user,
        req.params.id,
      );
      res.json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  static async listRooms(req, res, next) {
    try {
      const data = await TimetableService.listRooms(req.schoolId);
      res.json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  static async createRoom(req, res, next) {
    try {
      const input = parseBody(createRoomSchema, req.body);
      const data = await TimetableService.createRoom(
        req.schoolId,
        req.user,
        input,
      );
      res.status(201).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  static async updateRoom(req, res, next) {
    try {
      const input = parseBody(updateRoomSchema, req.body);
      const data = await TimetableService.updateRoom(
        req.schoolId,
        req.user,
        req.params.id,
        input,
      );
      res.json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  static async deleteRoom(req, res, next) {
    try {
      const data = await TimetableService.deleteRoom(
        req.schoolId,
        req.user,
        req.params.id,
      );
      res.json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  static async listAllocations(req, res, next) {
    try {
      const data = await TimetableService.listAllocations(req.schoolId, req.query);
      res.json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  static async createAllocation(req, res, next) {
    try {
      const input = parseBody(createAllocationSchema, req.body);
      const data = await TimetableService.createAllocation(
        req.schoolId,
        req.user,
        input,
      );
      res.status(201).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  static async updateAllocation(req, res, next) {
    try {
      const input = parseBody(updateAllocationSchema, req.body);
      const data = await TimetableService.updateAllocation(
        req.schoolId,
        req.user,
        req.params.id,
        input,
      );
      res.json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  static async deleteAllocation(req, res, next) {
    try {
      const data = await TimetableService.deleteAllocation(
        req.schoolId,
        req.user,
        req.params.id,
      );
      res.json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  static async copyAllocations(req, res, next) {
    try {
      const input = parseBody(copyAllocationsSchema, req.body);
      const data = await TimetableService.copyAllocationsFromTerm(
        req.schoolId,
        req.user,
        input,
      );
      res.json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  static async bulkCreateAllocations(req, res, next) {
    try {
      const input = parseBody(bulkAllocationsSchema, req.body);
      const data = await TimetableService.bulkCreateAllocations(
        req.schoolId,
        req.user,
        input,
      );
      res.status(201).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  static async listAvailabilities(req, res, next) {
    try {
      const data = await TimetableService.listAvailabilities(
        req.schoolId,
        req.user,
        req.query,
      );
      res.json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  static async upsertAvailability(req, res, next) {
    try {
      const input = parseBody(upsertAvailabilitySchema, req.body);
      const data = await TimetableService.upsertAvailability(
        req.schoolId,
        req.user,
        input,
      );
      res.json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  static async reviewAvailability(req, res, next) {
    try {
      const input = parseBody(reviewAvailabilitySchema, req.body);
      const data = await TimetableService.reviewAvailability(
        req.schoolId,
        req.user,
        req.params.id,
        input,
      );
      res.json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  static async listVersions(req, res, next) {
    try {
      const data = await TimetableService.listVersions(req.schoolId, req.query);
      res.json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  static async createVersion(req, res, next) {
    try {
      const input = parseBody(createVersionSchema, req.body);
      const data = await TimetableService.createVersion(
        req.schoolId,
        req.user,
        input,
      );
      res.status(201).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  static async cloneVersion(req, res, next) {
    try {
      const input = parseBody(cloneVersionSchema, req.body);
      const data = await TimetableService.cloneVersion(
        req.schoolId,
        req.user,
        req.params.id,
        input,
      );
      res.status(201).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  static async archiveVersion(req, res, next) {
    try {
      const data = await TimetableService.archiveVersion(
        req.schoolId,
        req.user,
        req.params.id,
      );
      res.json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  static async validateVersion(req, res, next) {
    try {
      const data = await TimetableService.validateVersion(
        req.schoolId,
        req.params.id,
      );
      res.json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  static async publishVersion(req, res, next) {
    try {
      const input = parseBody(publishVersionSchema, req.body);
      const data = await TimetableService.publishVersion(
        req.schoolId,
        req.user,
        req.params.id,
        input,
      );
      res.json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  static async exportVersion(req, res, next) {
    try {
      const exported = await TimetableService.exportVersion(
        req.schoolId,
        req.params.id,
        req.query,
      );
      res.setHeader("Content-Type", exported.contentType);
      res.setHeader(
        "Content-Disposition",
        `inline; filename="${exported.filename}"`,
      );
      res.send(exported.body);
    } catch (error) {
      next(error);
    }
  }

  static async listEntries(req, res, next) {
    try {
      const data = await TimetableService.listVersionEntries(
        req.schoolId,
        req.params.id,
        req.query,
      );
      res.json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  static async checkPlacement(req, res, next) {
    try {
      const data = await TimetableService.checkPlacement(
        req.schoolId,
        req.params.id,
        req.body || {},
      );
      res.json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  static async createEntry(req, res, next) {
    try {
      const input = parseBody(createEntrySchema, req.body);
      const data = await TimetableService.createEntry(
        req.schoolId,
        req.user,
        req.params.id,
        input,
      );
      res.status(201).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  static async updateEntry(req, res, next) {
    try {
      const input = parseBody(updateEntrySchema, req.body);
      const data = await TimetableService.updateEntry(
        req.schoolId,
        req.user,
        req.params.id,
        req.params.entryId,
        input,
      );
      res.json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  static async swapEntries(req, res, next) {
    try {
      const input = parseBody(swapEntriesSchema, req.body);
      const data = await TimetableService.swapEntries(
        req.schoolId,
        req.user,
        req.params.id,
        input,
      );
      res.json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  static async lockEntry(req, res, next) {
    try {
      const input = parseBody(lockEntrySchema, req.body);
      const data = await TimetableService.toggleLockEntry(
        req.schoolId,
        req.user,
        req.params.id,
        req.params.entryId,
        input,
      );
      res.json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  static async deleteEntry(req, res, next) {
    try {
      const data = await TimetableService.deleteEntry(
        req.schoolId,
        req.user,
        req.params.id,
        req.params.entryId,
        { reason: req.body?.reason || req.query?.reason || null },
      );
      res.json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  static async getClassView(req, res, next) {
    try {
      const data = await TimetableService.getEntityView(
        req.schoolId,
        "class",
        req.params.id,
        req.query,
      );
      res.json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  static async getTeacherView(req, res, next) {
    try {
      const data = await TimetableService.getEntityView(
        req.schoolId,
        "teacher",
        req.params.id,
        req.query,
      );
      res.json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  static async getRoomView(req, res, next) {
    try {
      const data = await TimetableService.getEntityView(
        req.schoolId,
        "room",
        req.params.id,
        req.query,
      );
      res.json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  static async getMyTimetable(req, res, next) {
    try {
      const data = await TimetableService.getMyTimetable(
        req.schoolId,
        req.user,
        req.query,
      );
      res.json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  static async getParentChildTimetable(req, res, next) {
    try {
      const data = await TimetableService.getParentChildTimetable(
        req.schoolId,
        req.user,
        req.params.id,
        req.query,
      );
      res.json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  static async listSubstitutions(req, res, next) {
    try {
      const data = await TimetableService.listSubstitutions(
        req.schoolId,
        req.user,
        req.query,
      );
      res.json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  static async suggestCovers(req, res, next) {
    try {
      const data = await TimetableService.suggestCovers(req.schoolId, req.query);
      res.json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  static async assignSubstitution(req, res, next) {
    try {
      const input = parseBody(assignSubstitutionSchema, req.body);
      const data = await TimetableService.assignSubstitution(
        req.schoolId,
        req.user,
        input,
      );
      res.json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  static async listChangeLogs(req, res, next) {
    try {
      const data = await TimetableService.listChangeLogs(req.schoolId, req.query);
      res.json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  static async getReports(req, res, next) {
    try {
      const data = await TimetableService.getReports(req.schoolId, req.query);
      res.json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }
}
