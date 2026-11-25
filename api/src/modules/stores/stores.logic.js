import { ConflictError } from "../../shared/errors/AppError.js";
import { fromCents, toCents } from "../finance/finance.logic.js";

export const ITEM_TYPES = ["CONSUMABLE", "SALEABLE", "ASSET"];
export const STOCK_ISSUE_RECIPIENTS = ["DEPARTMENT", "STAFF", "STUDENT"];
export const ASSET_STATUSES = ["IN_USE", "STORED", "UNDER_REPAIR", "DISPOSED"];

export function assertSufficientStock({
  itemName,
  availableQty,
  requestedQty,
  allowNegativeStock = false,
}) {
  const avail = Number(availableQty) || 0;
  const req = Number(requestedQty) || 0;
  if (!allowNegativeStock && avail < req) {
    throw new ConflictError(
      `Insufficient stock for "${itemName}": available ${avail.toFixed(2)}, requested ${req.toFixed(2)}.`,
    );
  }
}

export function detectLowStockItems(itemsWithBalances) {
  return itemsWithBalances
    .map((item) => {
      const totalOnHand = Number(item.totalOnHand || 0);
      const reorderLevel = Number(item.reorderLevel || 0);
      const deficit = Math.max(0, reorderLevel - totalOnHand);
      return {
        ...item,
        totalOnHand: totalOnHand.toFixed(2),
        reorderLevel: reorderLevel.toFixed(2),
        isLowStock: reorderLevel > 0 && totalOnHand <= reorderLevel,
        suggestedReorderQty: deficit > 0 ? deficit.toFixed(2) : "0.00",
      };
    })
    .filter((i) => i.isLowStock);
}

export function computeStocktakeVariance({ systemQty, countedQty, unitCost }) {
  const sys = Number(systemQty) || 0;
  const cnt = Number(countedQty) || 0;
  const varianceQty = cnt - sys;
  const unitCents = toCents(unitCost);
  const varianceValueCents = Math.round(varianceQty * unitCents);
  return {
    varianceQty: varianceQty.toFixed(2),
    varianceValue: fromCents(varianceValueCents),
    varianceValueCents,
  };
}
