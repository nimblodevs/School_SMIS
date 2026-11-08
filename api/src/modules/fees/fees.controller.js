import { FeesService } from "./fees.service.js";

export class FeesController {
  static async summary(req, res, next) {
    try {
      const data = await FeesService.summary(req.selectedSchoolId, req.user);
      return res.json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  static async invoices(req, res, next) {
    try {
      const data = await FeesService.listInvoices(req.selectedSchoolId, req.user, {
        page: req.query.page,
        pageSize: req.query.pageSize,
      });
      return res.json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  static async payments(req, res, next) {
    try {
      const data = await FeesService.listPayments(req.selectedSchoolId, req.user, {
        page: req.query.page,
        pageSize: req.query.pageSize,
      });
      return res.json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }
}
