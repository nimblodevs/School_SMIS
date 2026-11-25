import {
  BadRequestError,
  ConflictError,
} from "../../shared/errors/AppError.js";
import { fromCents, toCents } from "../finance/finance.logic.js";

export const SUPPLIER_STATUSES = ["ACTIVE", "BLOCKED"];
export const REQUISITION_STATUSES = [
  "DRAFT",
  "SUBMITTED",
  "HOD_APPROVED",
  "APPROVED",
  "REJECTED",
  "ORDERED",
  "CLOSED",
];
export const PO_STATUSES = [
  "DRAFT",
  "APPROVED",
  "SENT",
  "PARTIALLY_RECEIVED",
  "RECEIVED",
  "CANCELLED",
];

export function assertSupplierActive(supplier) {
  if (!supplier) {
    throw new BadRequestError("Supplier is required.");
  }
  if (supplier.status === "BLOCKED") {
    throw new ConflictError(
      `Supplier "${supplier.name}" is BLOCKED${supplier.blockReason ? `: ${supplier.blockReason}` : ""} and cannot receive new orders.`,
    );
  }
}

export function computeWeightedAverageCost({
  currentQty,
  currentAvgCost,
  receivedQty,
  receivedUnitCost,
}) {
  const curQty = Math.max(0, Number(currentQty) || 0);
  const addQty = Math.max(0, Number(receivedQty) || 0);
  const nextQty = curQty + addQty;
  if (nextQty <= 0) return { quantityOnHand: "0.00", averageCost: "0.00" };

  const curTotalCents = Math.round(curQty * toCents(currentAvgCost));
  const addTotalCents = Math.round(addQty * toCents(receivedUnitCost));
  const nextAvgCents = Math.round((curTotalCents + addTotalCents) / nextQty);

  return {
    quantityOnHand: nextQty.toFixed(2),
    averageCost: fromCents(nextAvgCents),
  };
}

export function evaluateThreeWayMatch({
  poTotal,
  grnTotal,
  invoiceSubtotal,
  toleranceCents = 100,
}) {
  const invCents = toCents(invoiceSubtotal);
  if (poTotal === null || poTotal === undefined || grnTotal === null || grnTotal === undefined) {
    return {
      matchStatus: "PENDING",
      notes: "Linked PO or Goods Receipt is missing for three-way comparison.",
    };
  }
  const poCents = toCents(poTotal);
  const grnCents = toCents(grnTotal);
  const diffPo = Math.abs(invCents - poCents);
  const diffGrn = Math.abs(invCents - grnCents);

  if (diffPo <= toleranceCents && diffGrn <= toleranceCents) {
    return {
      matchStatus: "MATCHED",
      notes: "PO total, Goods Receipt value, and Supplier Invoice subtotal match within tolerance.",
    };
  }

  return {
    matchStatus: "MISMATCH",
    notes: `Mismatch detected — PO: ${fromCents(poCents)}, GRN: ${fromCents(grnCents)}, Invoice Subtotal: ${fromCents(invCents)}.`,
  };
}
