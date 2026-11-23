import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowDownLeft,
  Banknote,
  Building2,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  CircleDollarSign,
  CreditCard,
  FileText,
  Printer,
  Smartphone,
  WalletCards,
  X,
} from "lucide-react";
import { NavLink } from "react-router-dom";
import { Button } from "../../components/ui/Button.jsx";
import { PageContainer } from "../../components/layout/PageContainer.jsx";
import {
  createFeePayment,
  getActiveMpesaStkRequest,
  getMpesaStkStatus,
  initiateMpesaStkPush,
  listFeeInvoices,
  listFeePayments,
  listFeeSummary,
} from "../../lib/feesApi.js";
import { notifyError, notifySuccess } from "../../lib/notifications.js";

const pageSize = 10;

const currencyFormatter = new Intl.NumberFormat("en-KE", {
  style: "currency",
  currency: "KES",
  maximumFractionDigits: 2,
});

function formatCurrency(value) {
  return currencyFormatter.format(Number(value || 0));
}

function formatDate(value) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleDateString();
}

function SummaryCard({ title, value, hint, icon: Icon, tone = "mint" }) {
  const tones = {
    mint: "bg-mint text-forest",
    green: "bg-forest text-on-forest",
    amber: "bg-warning-soft text-warning",
    red: "bg-error-soft text-error",
  };

  return (
    <article className="rounded-3xl border border-line bg-surface p-5 shadow-[0_12px_35px_-28px_rgba(13,47,34,0.35)] transition-shadow hover:shadow-[0_18px_40px_-28px_rgba(13,47,34,0.45)]">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted">
            {title}
          </p>
          <p className="mt-3 text-2xl font-semibold tracking-tight text-deep sm:text-[1.75rem]">
            {value}
          </p>
        </div>
        <span
          className={`flex size-11 items-center justify-center rounded-2xl ${tones[tone]}`}
        >
          <Icon aria-hidden="true" className="size-[18px]" strokeWidth={1.8} />
        </span>
      </div>
      <p className="mt-2 text-xs leading-5 text-muted">{hint}</p>
    </article>
  );
}

function FeesHeader({ active }) {
  const tabClass = ({ isActive }) =>
    `inline-flex flex-1 justify-center sm:flex-initial min-h-11 sm:min-h-10 items-center gap-2 rounded-xl px-3 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mint-strong ${
      isActive
        ? "bg-forest text-on-forest shadow-sm"
        : "text-muted hover:bg-soft hover:text-deep"
    }`;

  return (
    <header className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-accent">
          Finance <span className="mx-1 text-line-strong">/</span> Fees
        </p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight text-deep sm:text-4xl">
          {active === "payments" ? "Payments" : "Invoices"}
        </h1>
        <p className="mt-2 max-w-xl text-sm leading-6 text-muted">
          {active === "payments"
            ? "A clear record of every payment received."
            : "Track balances and collect fees with confidence."}
        </p>
      </div>
      <nav
        aria-label="Fees sections"
        className="flex w-full items-center gap-1 rounded-2xl border border-line bg-surface p-1.5 shadow-sm sm:inline-flex sm:w-fit"
      >
        <NavLink to="/fees" end className={tabClass}>
          <FileText aria-hidden="true" className="size-4" />
          Invoices
        </NavLink>
        <NavLink to="/fees/payments" className={tabClass}>
          <WalletCards aria-hidden="true" className="size-4" />
          Payments
        </NavLink>
      </nav>
    </header>
  );
}

function StatusBadge({ status, overdue = false }) {
  const normalized = String(status || "UNKNOWN").toUpperCase();
  const label = overdue ? "Overdue" : normalized.replaceAll("_", " ");
  const classes = overdue
    ? "bg-error-soft text-error"
    : normalized === "PAID" || normalized === "COMPLETED"
      ? "bg-mint text-forest"
      : normalized === "PARTIALLY_PAID" || normalized === "PENDING"
        ? "bg-warning-soft text-warning"
        : "bg-soft text-muted";

  return (
    <span
      className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-semibold ${classes}`}
    >
      {label}
    </span>
  );
}

function Pagination({ page, totalPages, total, onPageChange }) {
  if (totalPages <= 1) return null;

  return (
    <div className="flex flex-col gap-3 border-t border-line px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
      <p className="text-xs text-muted">
        Page {page} of {totalPages} · {total} records
      </p>
      <div className="flex gap-2">
        <Button
          variant="outline"
          size="sm"
          className="min-h-11 flex-1 sm:min-h-9 sm:flex-initial"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
        >
          <ChevronLeft aria-hidden="true" className="size-4" />
          Previous
        </Button>
        <Button
          variant="outline"
          size="sm"
          className="min-h-11 flex-1 sm:min-h-9 sm:flex-initial"
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
        >
          Next
          <ChevronRight aria-hidden="true" className="size-4" />
        </Button>
      </div>
    </div>
  );
}

function QueryMessage({ isPending, isError, error, empty, emptyLabel }) {
  if (isPending) {
    return (
      <p className="px-4 py-10 text-center text-sm text-muted" role="status">
        Loading records…
      </p>
    );
  }
  if (isError) {
    return (
      <p className="px-4 py-10 text-center text-sm text-error" role="alert">
        {error?.message || "Records could not be loaded. Please try again."}
      </p>
    );
  }
  if (empty) {
    return (
      <p className="px-4 py-10 text-center text-sm text-muted">{emptyLabel}</p>
    );
  }
  return null;
}

function PaymentMethodDialog({ invoice, onClose }) {
  const [method, setMethod] = useState("CASH");
  const [amount, setAmount] = useState(String(invoice.balance));
  const [reference, setReference] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [stkRequest, setStkRequest] = useState(null);
  const [completedPayment, setCompletedPayment] = useState(null);
  const closeRef = useRef(null);
  const completedPaymentRef = useRef(false);
  const idempotencyRef = useRef({ fingerprint: "", key: "" });
  const queryClient = useQueryClient();
  const titleId = "payment-method-title";
  const descriptionId = "payment-method-description";
  const paymentMutation = useMutation({
    mutationFn: createFeePayment,
    onSuccess: async (payment) => {
      completedPaymentRef.current = true;
      setCompletedPayment(payment);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["fees-summary"] }),
        queryClient.invalidateQueries({ queryKey: ["fees-invoices"] }),
        queryClient.invalidateQueries({ queryKey: ["fees-payments"] }),
      ]);
      notifySuccess("Payment recorded", {
        description: `${formatCurrency(payment.amount)} recorded for ${invoice.invoiceNumber}.`,
      });
    },
    onError: (error) =>
      notifyError(error, {
        description:
          "The payment was not recorded. Retry with the same details or review the error.",
      }),
  });
  const mpesaMutation = useMutation({
    mutationFn: initiateMpesaStkPush,
    onSuccess: setStkRequest,
    onError: async (error) => {
      notifyError(error, {
        description:
          "The M-Pesa request was not confirmed. Retrying with the same details will safely reuse this request.",
      });
      await queryClient.invalidateQueries({
        queryKey: ["fees-mpesa-active", invoice.id],
      });
    },
  });
  const activeStkRequestQuery = useQuery({
    queryKey: ["fees-mpesa-active", invoice.id],
    queryFn: () => getActiveMpesaStkRequest({ invoiceId: invoice.id }),
    enabled: method === "MPESA" && !stkRequest,
  });
  const requestToPoll = stkRequest || activeStkRequestQuery.data;
  const mpesaStatusQuery = useQuery({
    queryKey: ["fees-mpesa-status", requestToPoll?.id],
    queryFn: () => getMpesaStkStatus({ requestId: requestToPoll.id }),
    enabled: Boolean(requestToPoll?.id),
    refetchInterval: (query) =>
      ["INITIATING", "PENDING"].includes(query.state.data?.status)
        ? 3000
        : false,
  });
  const currentStkStatus = mpesaStatusQuery.data || requestToPoll;
  const isStkPending = ["INITIATING", "PENDING"].includes(
    currentStkStatus?.status,
  );
  const isStkReconciliationRequired =
    currentStkStatus?.status === "RECONCILIATION_REQUIRED";
  const isPaymentPending = paymentMutation.isPending || mpesaMutation.isPending;
  const closeDialog = () => {
    if (!isPaymentPending && !isStkPending) onClose();
  };

  useEffect(() => {
    const payment = currentStkStatus?.payment;
    if (
      currentStkStatus?.status !== "COMPLETED" ||
      !payment ||
      completedPaymentRef.current
    ) {
      return;
    }

    completedPaymentRef.current = true;
    setCompletedPayment(payment);
    void Promise.all([
      queryClient.invalidateQueries({ queryKey: ["fees-summary"] }),
      queryClient.invalidateQueries({ queryKey: ["fees-invoices"] }),
      queryClient.invalidateQueries({ queryKey: ["fees-payments"] }),
    ]).catch((error) =>
      notifyError(error, {
        description:
          "The payment is confirmed, but the fees records could not be refreshed.",
      }),
    );
    notifySuccess("Payment confirmed", {
      description: `${formatCurrency(payment.amount)} received for ${invoice.invoiceNumber}.`,
    });
  }, [currentStkStatus, invoice.invoiceNumber, queryClient]);

  const completedPaymentView = completedPayment ? (
    <div className="fixed inset-0 z-[80] grid items-end justify-items-center overflow-y-auto bg-[#091410]/65 p-0 backdrop-blur-sm sm:place-items-center sm:p-4">
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="payment-complete-title"
        className="fees-no-print flex max-h-[92dvh] w-full max-w-md flex-col overflow-y-auto rounded-t-3xl border border-line bg-surface p-5 text-center shadow-2xl sm:rounded-3xl sm:p-8"
      >
        <span className="mx-auto grid size-14 shrink-0 place-items-center rounded-2xl bg-mint text-forest">
          <Check aria-hidden="true" className="size-7" />
        </span>
        <p className="mt-5 text-xs font-semibold uppercase tracking-[0.16em] text-forest">
          Payment complete
        </p>
        <h2
          id="payment-complete-title"
          className="mt-2 text-2xl font-semibold tracking-tight text-deep"
        >
          Payment recorded
        </h2>
        <p className="mt-2 text-sm leading-6 text-muted">
          {formatCurrency(completedPayment.amount)} received for{" "}
          {completedPayment.invoiceNumber || invoice.invoiceNumber}.
        </p>
        <div className="mt-6 grid grid-cols-1 gap-3 text-left min-[360px]:grid-cols-2">
          <div className="rounded-2xl bg-soft p-4">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-muted">
              Invoice
            </p>
            <p className="mt-1 truncate text-sm font-semibold text-deep">
              {completedPayment.invoiceNumber || invoice.invoiceNumber}
            </p>
          </div>
          <div className="rounded-2xl bg-soft p-4">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-muted">
              Balance due
            </p>
            <p className="mt-1 text-sm font-semibold text-deep">
              {formatCurrency(completedPayment.balance)}
            </p>
          </div>
        </div>
        <div className="mt-7 flex flex-col-reverse justify-center gap-2 sm:flex-row">
          <Button
            variant="outline"
            className="min-h-11 w-full sm:min-h-10 sm:w-auto"
            onClick={onClose}
          >
            Done
          </Button>
          <Button
            className="min-h-11 w-full sm:min-h-10 sm:w-auto"
            onClick={() => window.print()}
          >
            <Printer aria-hidden="true" className="size-4" />
            Print invoice
          </Button>
        </div>
      </section>
      <PrintableInvoice invoice={invoice} payment={completedPayment} />
    </div>
  ) : null;

  useEffect(() => {
    closeRef.current?.focus();
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, []);

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === "Escape" && !isPaymentPending && !isStkPending)
        onClose();
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [isPaymentPending, isStkPending, onClose]);

  const submitPayment = (event) => {
    event.preventDefault();
    const payload =
      method === "MPESA"
        ? { invoiceId: invoice.id, amount, phoneNumber: phoneNumber.trim() }
        : {
            invoiceId: invoice.id,
            amount,
            method,
            ...(reference.trim() ? { reference: reference.trim() } : {}),
          };
    const fingerprint = JSON.stringify(payload);
    if (
      idempotencyRef.current.fingerprint !== fingerprint ||
      (method === "MPESA" && currentStkStatus?.status === "FAILED")
    ) {
      const key = globalThis.crypto?.randomUUID?.();
      if (!key) {
        notifyError(
          new Error(
            "Secure payment request keys are unavailable in this browser.",
          ),
        );
        return;
      }
      idempotencyRef.current = {
        fingerprint,
        key,
      };
    }

    if (method === "MPESA") {
      mpesaMutation.mutate({
        ...payload,
        idempotencyKey: idempotencyRef.current.key,
      });
    } else {
      paymentMutation.mutate({
        ...payload,
        idempotencyKey: idempotencyRef.current.key,
      });
    }
  };

  const methods = [
    {
      id: "CASH",
      title: "Cash",
      detail: "Pay in person at the school office.",
      icon: Banknote,
    },
    {
      id: "BANK_TRANSFER",
      title: "Bank transfer",
      detail: "Transfer funds to the school bank account.",
      icon: Building2,
    },
    {
      id: "MPESA",
      title: "M-Pesa",
      detail: "Send a secure prompt for whole-KES payments.",
      icon: Smartphone,
    },
  ];

  if (completedPaymentView) return completedPaymentView;

  return (
    <div
      className="fixed inset-0 z-[80] grid items-end justify-items-center overflow-y-auto bg-[#091410]/65 p-0 backdrop-blur-sm sm:place-items-center sm:p-4"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) closeDialog();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
        className="flex max-h-[92dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl border border-line bg-surface shadow-2xl sm:rounded-3xl"
      >
        <div className="flex shrink-0 items-start justify-between gap-4 border-b border-line px-5 pb-4 pt-5 sm:px-7 sm:pt-6">
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-accent">
              Invoice {invoice.invoiceNumber}
            </p>
            <h2 id={titleId} className="mt-2 break-words text-xl font-semibold text-deep">
              {method === "MPESA" ? "Pay with M-Pesa" : "Record a payment"}
            </h2>
            <p id={descriptionId} className="mt-1 text-sm text-muted">
              {invoice.studentName} · Balance {formatCurrency(invoice.balance)}
            </p>
          </div>
          <button
            ref={closeRef}
            type="button"
            aria-label="Close payment methods"
            onClick={closeDialog}
            disabled={isPaymentPending || isStkPending}
            className="grid size-11 shrink-0 place-items-center rounded-xl text-muted transition hover:bg-soft hover:text-deep focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mint-strong sm:size-9"
          >
            <X aria-hidden="true" className="size-4" />
          </button>
        </div>

        <form onSubmit={submitPayment} className="min-h-0 flex-1 overflow-y-auto px-5 pb-5 pt-5 sm:px-7 sm:pb-7">
          <div className="space-y-3">
            {methods.map(({ id, title, detail, icon: Icon }) => {
              const selected = method === id;
              return (
                <button
                  key={id}
                  type="button"
                  aria-pressed={selected}
                  disabled={
                    isPaymentPending ||
                    isStkPending ||
                    (id === "MPESA" && Number(invoice.balance) < 1)
                  }
                  onClick={() => {
                    setMethod(id);
                    setReference("");
                    setStkRequest(null);
                  }}
                  className={`flex w-full items-center gap-4 rounded-2xl border p-4 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mint-strong ${
                    selected
                      ? "border-forest bg-mint/10"
                      : "border-line bg-surface hover:border-forest/40 hover:bg-soft"
                  }`}
                >
                  <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-soft text-forest">
                    <Icon aria-hidden="true" className="size-5" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold text-deep">
                      {title}
                    </span>
                    <span className="mt-1 block text-xs text-muted">
                      {detail}
                    </span>
                  </span>
                  <span
                    className={`grid size-5 shrink-0 place-items-center rounded-full border ${
                      selected
                        ? "border-forest bg-forest text-on-forest"
                        : "border-line text-transparent"
                    }`}
                  >
                    {selected ? (
                      <Check aria-hidden="true" className="size-3" />
                    ) : null}
                  </span>
                </button>
              );
            })}
          </div>

          <label
            className="mt-5 block text-sm font-semibold text-deep"
            htmlFor="fee-payment-amount"
          >
            {method === "MPESA"
              ? "Amount to pay (KES)"
              : "Amount received (KES)"}
            <input
              id="fee-payment-amount"
              type="number"
              min={method === "MPESA" ? "1" : "0.01"}
              max={invoice.balance}
              step={method === "MPESA" ? "1" : "0.01"}
              required
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
              disabled={isPaymentPending || isStkPending}
              className="mt-2 h-11 w-full rounded-xl border border-line bg-surface px-3 text-sm font-normal text-deep outline-none focus:border-forest focus:ring-4 focus:ring-mint/40 disabled:opacity-60"
            />
          </label>

          {method === "MPESA" ? (
            <label
              className="mt-4 block text-sm font-semibold text-deep"
              htmlFor="fee-payment-phone"
            >
              M-Pesa phone number
              <input
                id="fee-payment-phone"
                type="tel"
                autoComplete="tel"
                inputMode="tel"
                placeholder="0712345678"
                maxLength={13}
                required
                value={phoneNumber}
                onChange={(event) => setPhoneNumber(event.target.value)}
                disabled={isPaymentPending || isStkPending}
                className="mt-2 h-11 w-full rounded-xl border border-line bg-surface px-3 text-sm font-normal text-deep outline-none focus:border-forest focus:ring-4 focus:ring-mint/40 disabled:opacity-60"
              />
            </label>
          ) : method === "BANK_TRANSFER" ? (
            <label
              className="mt-4 block text-sm font-semibold text-deep"
              htmlFor="fee-payment-reference"
            >
              Bank transfer reference
              <input
                id="fee-payment-reference"
                type="text"
                autoComplete="off"
                maxLength={120}
                required
                value={reference}
                onChange={(event) => setReference(event.target.value)}
                disabled={isPaymentPending}
                className="mt-2 h-11 w-full rounded-xl border border-line bg-surface px-3 text-sm font-normal text-deep outline-none focus:border-forest focus:ring-4 focus:ring-mint/40 disabled:opacity-60"
              />
            </label>
          ) : null}

          {method === "MPESA" && currentStkStatus ? (
            <div
              className={`mt-4 rounded-xl border px-3 py-3 text-sm ${
                currentStkStatus.status === "FAILED" ||
                currentStkStatus.status === "RECONCILIATION_REQUIRED"
                  ? "border-error/20 bg-error-soft text-error"
                  : "border-line bg-soft text-deep"
              }`}
              role={
                currentStkStatus.status === "FAILED" ||
                currentStkStatus.status === "RECONCILIATION_REQUIRED"
                  ? "alert"
                  : "status"
              }
            >
              <p className="font-semibold">
                {currentStkStatus.status === "COMPLETED"
                  ? "Payment confirmed"
                  : currentStkStatus.status === "FAILED"
                    ? "Payment not completed"
                    : currentStkStatus.status === "RECONCILIATION_REQUIRED"
                      ? "Payment needs review"
                      : "Waiting for M-Pesa"}
              </p>
              <p className="mt-1 text-xs leading-5">
                {currentStkStatus.message}
                {currentStkStatus.receiptNumber
                  ? ` Receipt: ${currentStkStatus.receiptNumber}.`
                  : ""}
              </p>
              {mpesaStatusQuery.isError ? (
                <p className="mt-2 text-xs" role="alert">
                  Status refresh failed: {mpesaStatusQuery.error?.message}
                </p>
              ) : null}
            </div>
          ) : null}

          <div className="mt-5 flex items-start gap-3 rounded-xl bg-soft p-3 text-xs leading-5 text-muted">
            <CircleDollarSign
              aria-hidden="true"
              className="mt-0.5 size-4 shrink-0 text-forest"
            />
            <p>
              {method === "MPESA"
                ? "The invoice will update only after M-Pesa confirms the payment."
                : method === "BANK_TRANSFER"
                  ? "Record the transfer only after funds are received and the reference is verified."
                  : "Record cash only after it has been received at the school office."}
            </p>
          </div>
          {method === "MPESA"
            ? mpesaMutation.isError && (
                <p
                  className="mt-4 rounded-xl border border-error/20 bg-error-soft px-3 py-2 text-sm text-error"
                  role="alert"
                >
                  {mpesaMutation.error?.message ||
                    "The M-Pesa request could not be started."}
                </p>
              )
            : paymentMutation.isError && (
                <p
                  className="mt-4 rounded-xl border border-error/20 bg-error-soft px-3 py-2 text-sm text-error"
                  role="alert"
                >
                  {paymentMutation.error?.message ||
                    "Payment could not be recorded."}
                </p>
              )}
          <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="outline"
              className="min-h-11 w-full sm:min-h-10 sm:w-auto"
              onClick={closeDialog}
              disabled={isPaymentPending || isStkPending}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              className="min-h-11 w-full sm:min-h-10 sm:w-auto"
              disabled={
                isPaymentPending || isStkPending || isStkReconciliationRequired
              }
            >
              {isPaymentPending
                ? method === "MPESA"
                  ? "Sending prompt…"
                  : "Recording…"
                : isStkPending
                  ? "Waiting for M-Pesa…"
                  : isStkReconciliationRequired
                    ? "Payment needs review"
                    : method === "MPESA"
                      ? currentStkStatus?.status === "FAILED"
                        ? "Try again"
                        : "Send M-Pesa prompt"
                      : "Record payment"}
            </Button>
          </div>
        </form>
      </section>
    </div>
  );
}

function PrintableInvoice({ invoice, payment }) {
  const previousPaid = Math.max(
    0,
    Number(payment.amountPaid || 0) - Number(payment.amount || 0),
  );

  return (
    <section className="fees-printable hidden" aria-hidden="true">
      <header className="flex items-start justify-between border-b-2 border-[#1a6b45] pb-6">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#1a6b45]">
            School fees
          </p>
          <h1 className="mt-2 text-3xl font-semibold text-[#142019]">
            Fee invoice
          </h1>
          <p className="mt-1 text-sm text-[#66756b]">
            Payment receipt · {payment.status}
          </p>
        </div>
        <div className="text-right">
          <p className="text-xs uppercase tracking-wide text-[#66756b]">
            Invoice number
          </p>
          <p className="mt-1 text-lg font-semibold text-[#142019]">
            {payment.invoiceNumber || invoice.invoiceNumber}
          </p>
        </div>
      </header>

      <div className="mt-8 grid grid-cols-2 gap-x-10 gap-y-6">
        <div>
          <p className="text-xs uppercase tracking-wide text-[#66756b]">
            Student
          </p>
          <p className="mt-1 text-base font-semibold text-[#142019]">
            {payment.studentName || invoice.studentName}
          </p>
        </div>
        <div>
          <p className="text-xs uppercase tracking-wide text-[#66756b]">
            Payment date
          </p>
          <p className="mt-1 text-base font-semibold text-[#142019]">
            {formatDate(payment.transactionDate)}
          </p>
        </div>
        <div>
          <p className="text-xs uppercase tracking-wide text-[#66756b]">
            Issued
          </p>
          <p className="mt-1 text-base font-semibold text-[#142019]">
            {formatDate(invoice.issuedAt)}
          </p>
        </div>
        <div>
          <p className="text-xs uppercase tracking-wide text-[#66756b]">
            Due date
          </p>
          <p className="mt-1 text-base font-semibold text-[#142019]">
            {formatDate(invoice.dueDate)}
          </p>
        </div>
      </div>

      <table className="mt-10 w-full border-collapse text-left text-sm">
        <thead>
          <tr className="border-y border-[#d7ddd9] text-xs uppercase tracking-wide text-[#66756b]">
            <th className="py-3 font-semibold">Description</th>
            <th className="py-3 text-right font-semibold">Amount</th>
          </tr>
        </thead>
        <tbody>
          <tr className="border-b border-[#e8eee9]">
            <td className="py-4 text-[#142019]">Invoice total</td>
            <td className="py-4 text-right text-[#142019]">
              {formatCurrency(invoice.amount)}
            </td>
          </tr>
          <tr className="border-b border-[#e8eee9]">
            <td className="py-4 text-[#142019]">
              Paid before this transaction
            </td>
            <td className="py-4 text-right text-[#142019]">
              {formatCurrency(previousPaid)}
            </td>
          </tr>
          <tr className="border-b border-[#e8eee9] font-semibold">
            <td className="py-4 text-[#142019]">Payment received</td>
            <td className="py-4 text-right text-[#142019]">
              {formatCurrency(payment.amount)}
            </td>
          </tr>
          <tr className="border-b-2 border-[#1a6b45] font-semibold">
            <td className="py-4 text-[#142019]">Balance due</td>
            <td className="py-4 text-right text-[#142019]">
              {formatCurrency(payment.balance)}
            </td>
          </tr>
        </tbody>
      </table>

      <div className="mt-8 grid grid-cols-2 gap-6 rounded-xl bg-[#f3f5f4] p-5 text-sm">
        <div>
          <p className="text-xs uppercase tracking-wide text-[#66756b]">
            Method
          </p>
          <p className="mt-1 font-semibold text-[#142019]">
            {String(payment.method || "—").replaceAll("_", " ")}
          </p>
        </div>
        <div>
          <p className="text-xs uppercase tracking-wide text-[#66756b]">
            Reference
          </p>
          <p className="mt-1 font-semibold text-[#142019]">
            {payment.reference || "—"}
          </p>
        </div>
        <p className="col-span-2 text-xs text-[#66756b]">
          This document confirms the payment recorded against the invoice above.
        </p>
      </div>
    </section>
  );
}

export function FeesPaymentsPage() {
  const [page, setPage] = useState(1);
  const [invoiceToPay, setInvoiceToPay] = useState(null);
  const summaryQuery = useQuery({
    queryKey: ["fees-summary"],
    queryFn: ({ signal }) => listFeeSummary({ signal }),
  });
  const invoicesQuery = useQuery({
    queryKey: ["fees-invoices", page],
    queryFn: ({ signal }) => listFeeInvoices({ page, pageSize, signal }),
  });
  const summary = summaryQuery.data?.summary ?? {};
  const data = invoicesQuery.data;
  const invoices = data?.invoices ?? [];

  return (
    <PageContainer width="wide" className="space-y-7 pb-10">
      <FeesHeader active="invoices" />

      {summaryQuery.isError ? (
        <p
          className="rounded-xl border border-error/20 bg-error-soft px-4 py-3 text-sm text-error"
          role="alert"
        >
          {summaryQuery.error?.message || "Fee summary could not be loaded."}
        </p>
      ) : null}
      <section className="grid gap-4 min-[480px]:grid-cols-2 xl:grid-cols-4">
        <SummaryCard
          title="Outstanding"
          value={formatCurrency(summary.totalOutstanding)}
          hint={`${summary.totalInvoices || 0} invoices on record`}
          icon={FileText}
          tone="amber"
        />
        <SummaryCard
          title="Collected"
          value={formatCurrency(summary.totalCollected)}
          hint={`${summary.paymentCount || 0} payments recorded`}
          icon={WalletCards}
          tone="green"
        />
        <SummaryCard
          title="Due soon"
          value={summary.dueSoonInvoices ?? 0}
          hint="Invoices due within 30 days"
          icon={CalendarDays}
        />
        <SummaryCard
          title="Overdue"
          value={summary.overdueInvoices ?? 0}
          hint="Invoices past their due date"
          icon={ArrowDownLeft}
          tone="red"
        />
      </section>

      <section className="overflow-hidden rounded-3xl border border-line bg-surface shadow-sm">
        <div className="flex flex-col gap-1 border-b border-line px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6 sm:py-5">
          <div>
            <h2 className="text-base font-semibold text-deep">Invoices</h2>
            <p className="text-sm text-muted">
              Review balances and choose an invoice to pay.
            </p>
          </div>
          {data ? (
            <span className="text-xs font-medium text-muted">
              {data.total} total invoices
            </span>
          ) : null}
        </div>
        {invoices.length ? (
          <>
            <div className="divide-y divide-line md:hidden">
              {invoices.map((invoice) => {
                const isOverdue =
                  Number(invoice.balance) > 0 &&
                  invoice.dueDate &&
                  new Date(invoice.dueDate) <
                    new Date(new Date().toDateString());
                return (
                  <article key={invoice.id} className="space-y-3.5 p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="font-semibold text-deep">
                          {invoice.studentName}
                        </p>
                        <p className="mt-0.5 text-xs font-medium text-deep">
                          {invoice.invoiceNumber}
                        </p>
                        <p className="mt-0.5 text-xs text-muted">
                          Issued {formatDate(invoice.issuedAt)}
                        </p>
                      </div>
                      <StatusBadge
                        status={invoice.status}
                        overdue={isOverdue}
                      />
                    </div>
                    <dl className="grid grid-cols-2 gap-3 text-xs min-[420px]:grid-cols-3">
                      <div>
                        <dt className="text-muted">Due date</dt>
                        <dd className="mt-0.5 font-medium text-deep">
                          {formatDate(invoice.dueDate)}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-muted">Amount</dt>
                        <dd className="mt-0.5 font-medium text-deep">
                          {formatCurrency(invoice.amount)}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-muted">Balance</dt>
                        <dd className="mt-0.5 font-semibold text-deep">
                          {formatCurrency(invoice.balance)}
                        </dd>
                      </div>
                    </dl>
                    <div className="pt-0.5">
                      {Number(invoice.balance) > 0 ? (
                        <Button
                          size="sm"
                          className="min-h-11 w-full justify-center"
                          onClick={() => setInvoiceToPay(invoice)}
                        >
                          <CreditCard aria-hidden="true" className="size-4" />
                          Pay invoice
                        </Button>
                      ) : (
                        <p className="rounded-xl bg-soft py-2.5 text-center text-xs font-medium text-muted">
                          Settled
                        </p>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>

            <div className="hidden overflow-x-auto md:block">
              <table className="min-w-[850px] w-full divide-y divide-line text-left text-sm">
                <thead className="bg-soft/80 text-[11px] uppercase tracking-[0.12em] text-muted">
                  <tr>
                    <th scope="col" className="px-4 py-3 font-semibold">
                      Student
                    </th>
                    <th scope="col" className="px-4 py-3 font-semibold">
                      Invoice
                    </th>
                    <th scope="col" className="px-4 py-3 font-semibold">
                      Due date
                    </th>
                    <th scope="col" className="px-4 py-3 text-right font-semibold">
                      Amount
                    </th>
                    <th scope="col" className="px-4 py-3 text-right font-semibold">
                      Balance
                    </th>
                    <th scope="col" className="px-4 py-3 font-semibold">
                      Status
                    </th>
                    <th scope="col" className="px-4 py-3 text-right font-semibold">
                      Action
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {invoices.map((invoice) => {
                    const isOverdue =
                      Number(invoice.balance) > 0 &&
                      invoice.dueDate &&
                      new Date(invoice.dueDate) <
                        new Date(new Date().toDateString());
                    return (
                      <tr
                        key={invoice.id}
                        className="transition-colors hover:bg-mint-soft/40"
                      >
                        <td className="px-4 py-3.5 font-medium text-deep">
                          {invoice.studentName}
                        </td>
                        <td className="px-4 py-3.5 text-deep">
                          <span className="font-medium">
                            {invoice.invoiceNumber}
                          </span>
                          <span className="mt-0.5 block text-xs text-muted">
                            Issued {formatDate(invoice.issuedAt)}
                          </span>
                        </td>
                        <td className="px-4 py-3.5 text-muted">
                          {formatDate(invoice.dueDate)}
                        </td>
                        <td className="px-4 py-3.5 text-right text-deep">
                          {formatCurrency(invoice.amount)}
                        </td>
                        <td className="px-4 py-3.5 text-right font-semibold text-deep">
                          {formatCurrency(invoice.balance)}
                        </td>
                        <td className="px-4 py-3.5">
                          <StatusBadge
                            status={invoice.status}
                            overdue={isOverdue}
                          />
                        </td>
                        <td className="px-4 py-3.5 text-right">
                          {Number(invoice.balance) > 0 ? (
                            <Button
                              size="sm"
                              onClick={() => setInvoiceToPay(invoice)}
                            >
                              <CreditCard aria-hidden="true" className="size-3.5" />
                              Pay
                            </Button>
                          ) : (
                            <span className="text-xs font-medium text-muted">
                              Settled
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        ) : null}
        <QueryMessage
          isPending={invoicesQuery.isPending}
          isError={invoicesQuery.isError}
          error={invoicesQuery.error}
          empty={
            !invoicesQuery.isPending &&
            !invoicesQuery.isError &&
            !invoices.length
          }
          emptyLabel="No invoices yet."
        />
        {data ? (
          <Pagination
            page={data.page}
            totalPages={data.totalPages}
            total={data.total}
            onPageChange={setPage}
          />
        ) : null}
      </section>
      {invoiceToPay ? (
        <PaymentMethodDialog
          invoice={invoiceToPay}
          onClose={() => setInvoiceToPay(null)}
        />
      ) : null}
    </PageContainer>
  );
}

export function FeesPaymentsHistoryPage() {
  const [page, setPage] = useState(1);
  const paymentsQuery = useQuery({
    queryKey: ["fees-payments", page],
    queryFn: ({ signal }) => listFeePayments({ page, pageSize, signal }),
  });
  const summaryQuery = useQuery({
    queryKey: ["fees-summary"],
    queryFn: ({ signal }) => listFeeSummary({ signal }),
  });
  const payments = paymentsQuery.data?.payments ?? [];
  const total = paymentsQuery.data?.total ?? 0;

  return (
    <PageContainer width="wide" className="space-y-7 pb-10">
      <FeesHeader active="payments" />
      {summaryQuery.isError ? (
        <p
          className="rounded-xl border border-error/20 bg-error-soft px-4 py-3 text-sm text-error"
          role="alert"
        >
          {summaryQuery.error?.message ||
            "Payment summary could not be loaded."}
        </p>
      ) : null}
      <section className="grid gap-4 sm:grid-cols-2">
        <SummaryCard
          title="Total collected"
          value={formatCurrency(summaryQuery.data?.summary?.totalCollected)}
          hint="Across all recorded payments"
          icon={WalletCards}
          tone="green"
        />
        <SummaryCard
          title="Payments recorded"
          value={summaryQuery.data?.summary?.paymentCount ?? 0}
          hint="All payment methods"
          icon={Banknote}
        />
      </section>

      <section className="overflow-hidden rounded-3xl border border-line bg-surface shadow-sm">
        <div className="flex flex-col gap-1 border-b border-line px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6 sm:py-5">
          <div>
            <h2 className="text-base font-semibold text-deep">
              Payment history
            </h2>
            <p className="text-sm text-muted">
              Payments recorded against student accounts.
            </p>
          </div>
          {paymentsQuery.data ? (
            <span className="text-xs font-medium text-muted">
              {total} total payments
            </span>
          ) : null}
        </div>
        {payments.length ? (
          <>
            <div className="divide-y divide-line md:hidden">
              {payments.map((payment) => (
                <article key={payment.id} className="space-y-3 p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-semibold text-deep">
                        {payment.studentName}
                      </p>
                      <p className="mt-0.5 text-sm font-semibold text-forest">
                        {formatCurrency(payment.amount)}
                      </p>
                    </div>
                    <StatusBadge status={payment.status} />
                  </div>
                  <dl className="grid grid-cols-2 gap-3 text-xs min-[420px]:grid-cols-3">
                    <div>
                      <dt className="text-muted">Method</dt>
                      <dd className="mt-0.5 font-medium text-deep">
                        {String(payment.method || "—").replaceAll("_", " ")}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-muted">Reference</dt>
                      <dd className="mt-0.5 break-all font-medium text-deep">
                        {payment.reference || "—"}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-muted">Date</dt>
                      <dd className="mt-0.5 font-medium text-deep">
                        {formatDate(payment.transactionDate)}
                      </dd>
                    </div>
                  </dl>
                </article>
              ))}
            </div>

            <div className="hidden overflow-x-auto md:block">
              <table className="min-w-[750px] w-full divide-y divide-line text-left text-sm">
                <thead className="bg-soft/80 text-[11px] uppercase tracking-[0.12em] text-muted">
                  <tr>
                    <th scope="col" className="px-4 py-3 font-semibold">
                      Student
                    </th>
                    <th scope="col" className="px-4 py-3 text-right font-semibold">
                      Amount
                    </th>
                    <th scope="col" className="px-4 py-3 font-semibold">
                      Method
                    </th>
                    <th scope="col" className="px-4 py-3 font-semibold">
                      Reference
                    </th>
                    <th scope="col" className="px-4 py-3 font-semibold">
                      Date
                    </th>
                    <th scope="col" className="px-4 py-3 font-semibold">
                      Status
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {payments.map((payment) => (
                    <tr
                      key={payment.id}
                      className="transition-colors hover:bg-mint-soft/40"
                    >
                      <td className="px-4 py-3.5 font-medium text-deep">
                        {payment.studentName}
                      </td>
                      <td className="px-4 py-3.5 text-right font-semibold text-deep">
                        {formatCurrency(payment.amount)}
                      </td>
                      <td className="px-4 py-3.5 text-deep">
                        {String(payment.method || "—").replaceAll("_", " ")}
                      </td>
                      <td className="px-4 py-3.5 text-muted">
                        {payment.reference || "—"}
                      </td>
                      <td className="px-4 py-3.5 text-muted">
                        {formatDate(payment.transactionDate)}
                      </td>
                      <td className="px-4 py-3.5">
                        <StatusBadge status={payment.status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        ) : null}
        <QueryMessage
          isPending={paymentsQuery.isPending}
          isError={paymentsQuery.isError}
          error={paymentsQuery.error}
          empty={
            !paymentsQuery.isPending &&
            !paymentsQuery.isError &&
            !payments.length
          }
          emptyLabel="No payments have been recorded yet."
        />
        {paymentsQuery.data ? (
          <Pagination
            page={paymentsQuery.data.page}
            totalPages={paymentsQuery.data.totalPages}
            total={total}
            onPageChange={setPage}
          />
        ) : null}
      </section>
    </PageContainer>
  );
}
