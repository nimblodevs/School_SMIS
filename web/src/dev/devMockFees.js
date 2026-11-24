// [DEV MOCK - DELETE AFTER DEVELOPMENT]
// Mock handlers for Fee Invoices, Fee Payments, Fee Summary, and M-Pesa STK Push.

import {
  isoDaysFromToday,
  prependAuditActivity,
  readStore,
  saveStore,
} from "./devMockStore.js";

function computeSummary(store) {
  const today = isoDaysFromToday(0);
  const dueSoonCutoff = isoDaysFromToday(7);

  let dueSoonInvoices = 0;
  let overdueInvoices = 0;
  let totalOutstanding = 0;

  for (const inv of store.invoices) {
    const bal = Number(inv.balance || 0);
    if (bal > 0) {
      totalOutstanding += bal;
      const due = String(inv.dueDate || "").slice(0, 10);
      if (due && due < today) {
        overdueInvoices += 1;
      } else if (due && due <= dueSoonCutoff) {
        dueSoonInvoices += 1;
      }
    }
  }

  const totalCollected = store.payments.reduce(
    (sum, pay) => sum + Number(pay.amount || 0),
    0,
  );

  return {
    summary: {
      totalInvoices: store.invoices.length,
      paymentCount: store.payments.length,
      dueSoonInvoices,
      overdueInvoices,
      totalOutstanding,
      totalCollected,
      outstandingTrend: {
        direction: "down",
        tone: "positive",
        percentChange: -12.5,
        periodLabel: "from last month",
      },
    },
  };
}

function recordPaymentInternal(store, { invoiceId, amount, method, reference, idempotencyKey }) {
  if (idempotencyKey && store.paymentIdempotencyKeys?.[idempotencyKey]) {
    const existingId = store.paymentIdempotencyKeys[idempotencyKey];
    const existingPayment = store.payments.find((p) => p.id === existingId);
    if (existingPayment) return existingPayment;
  }

  const invoice = store.invoices.find((inv) => inv.id === invoiceId);
  if (!invoice) throw new Error("Invoice not found.");

  const paidAmount = Number(amount);
  if (!Number.isFinite(paidAmount) || paidAmount <= 0) {
    throw new Error("Payment amount must be greater than zero.");
  }
  if (paidAmount > Number(invoice.balance || 0)) {
    throw new Error("Payment exceeds remaining invoice balance.");
  }

  invoice.amountPaid = Number(invoice.amountPaid || 0) + paidAmount;
  invoice.balance = Math.max(0, Number(invoice.amount || invoice.totalAmount) - invoice.amountPaid);
  invoice.status =
    invoice.balance === 0
      ? "PAID"
      : invoice.amountPaid > 0
        ? "PARTIALLY_PAID"
        : "PENDING";

  const paymentId = `dev-pay-${Date.now()}`;
  const receiptNumber = `RCP-2026-${String(312 + store.payments.length).padStart(4, "0")}`;
  const nowIso = new Date().toISOString();

  const payment = {
    id: paymentId,
    receiptNumber,
    invoiceId: invoice.id,
    invoiceNumber: invoice.invoiceNumber,
    studentName: invoice.studentName,
    amount: paidAmount,
    amountPaid: invoice.amountPaid,
    balance: invoice.balance,
    method: method || "CASH",
    reference:
      reference ||
      (method === "MPESA"
        ? `TK${String(Date.now()).slice(-7)}M`
        : `${String(method || "CSH").slice(0, 3)}-${String(Date.now()).slice(-5)}`),
    transactionDate: nowIso,
    paidAt: nowIso,
    status: "COMPLETED",
  };

  store.payments.unshift(payment);
  if (idempotencyKey) {
    store.paymentIdempotencyKeys = store.paymentIdempotencyKeys || {};
    store.paymentIdempotencyKeys[idempotencyKey] = paymentId;
  }

  prependAuditActivity(store, {
    action: "PAYMENT_RECORDED",
    entityType: "Payment",
    entityId: paymentId,
    activity: {
      category: "finance",
      categoryLabel: "Finance",
      title: "Payment Recorded",
      description: `${invoice.invoiceNumber} · KES ${paidAmount.toLocaleString()} (${payment.method})`,
      href: "/fees/payments",
    },
  });

  return payment;
}

export const devMockFeesApi = {
  feeSummary() {
    return computeSummary(readStore());
  },

  feeInvoices({ page = 1, pageSize = 10 } = {}) {
    const store = readStore();
    const total = store.invoices.length;
    const size = Math.max(1, Number(pageSize) || 10);
    const currentPage = Math.max(1, Number(page) || 1);
    const start = (currentPage - 1) * size;
    const sliced = store.invoices.slice(start, start + size);
    const totalPages = Math.max(1, Math.ceil(total / size));
    return {
      invoices: sliced,
      page: currentPage,
      pageSize: size,
      total,
      totalPages,
      pagination: { page: currentPage, pageSize: size, total, totalPages },
    };
  },

  feePayments({ page = 1, pageSize = 10 } = {}) {
    const store = readStore();
    const total = store.payments.length;
    const size = Math.max(1, Number(pageSize) || 10);
    const currentPage = Math.max(1, Number(page) || 1);
    const start = (currentPage - 1) * size;
    const sliced = store.payments.slice(start, start + size);
    const totalPages = Math.max(1, Math.ceil(total / size));
    return {
      payments: sliced,
      page: currentPage,
      pageSize: size,
      total,
      totalPages,
      pagination: { page: currentPage, pageSize: size, total, totalPages },
    };
  },

  createFeePayment(payload) {
    const store = readStore();
    const payment = recordPaymentInternal(store, payload);
    saveStore(store);
    return payment;
  },

  initiateMpesaStkPush({ invoiceId, amount, phoneNumber, idempotencyKey }) {
    const store = readStore();
    store.mpesaRequests = store.mpesaRequests || [];
    const existing = idempotencyKey
      ? store.mpesaRequests.find((r) => r.idempotencyKey === idempotencyKey)
      : null;
    if (existing) return existing;

    const req = {
      id: `dev-stk-${Date.now()}`,
      invoiceId,
      amount: Number(amount),
      phoneNumber,
      idempotencyKey,
      status: "PENDING",
      pollCount: 0,
      message: `STK push sent to ${phoneNumber}. Enter M-Pesa PIN on your phone to confirm.`,
      receiptNumber: null,
      payment: null,
      createdAt: new Date().toISOString(),
    };
    store.mpesaRequests.unshift(req);
    saveStore(store);
    return req;
  },

  getActiveMpesaStkRequest({ invoiceId }) {
    const store = readStore();
    const req = (store.mpesaRequests || []).find(
      (r) => r.invoiceId === invoiceId && ["INITIATING", "PENDING"].includes(r.status),
    );
    return req || null;
  },

  getMpesaStkStatus({ requestId }) {
    const store = readStore();
    const req = (store.mpesaRequests || []).find((r) => r.id === requestId);
    if (!req) throw new Error("M-Pesa request not found.");

    if (["INITIATING", "PENDING"].includes(req.status)) {
      req.pollCount = (req.pollCount || 0) + 1;
      if (req.pollCount >= 1) {
        const payment = recordPaymentInternal(store, {
          invoiceId: req.invoiceId,
          amount: req.amount,
          method: "MPESA",
          reference: `TKM${String(Date.now()).slice(-6)}Q`,
          idempotencyKey: req.idempotencyKey,
        });
        req.status = "COMPLETED";
        req.receiptNumber = payment.receiptNumber;
        req.payment = payment;
        req.message = "M-Pesa payment confirmed.";
        saveStore(store);
      } else {
        saveStore(store);
      }
    }
    return req;
  },
};
