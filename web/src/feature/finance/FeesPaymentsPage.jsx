import { useQuery } from "@tanstack/react-query";
import {
  ArrowRight,
  Banknote,
  CreditCard,
  FileText,
  WalletCards,
} from "lucide-react";
import { PageContainer } from "../../components/layout/PageContainer.jsx";
import {
  listFeeInvoices,
  listFeePayments,
  listFeeSummary,
} from "../../lib/feesApi.js";

const numberFormatter = new Intl.NumberFormat("en-US", {
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

const currencyFormatter = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "KES",
  minimumFractionDigits: 2,
});

function formatCurrency(value) {
  return currencyFormatter.format(Number(value || 0));
}

function formatCount(value) {
  return numberFormatter.format(Number(value || 0));
}

function SummaryCard({ title, value, hint, icon: Icon, accent = "mint" }) {
  const accentClasses = {
    mint: "bg-mint text-forest",
    green: "bg-forest text-white",
    amber: "bg-[#fff4d6] text-[#9c6700]",
    red: "bg-[#fde7e9] text-[#b42318]",
  };

  return (
    <article className="rounded-2xl border border-line bg-white p-5 shadow-[0_12px_35px_-28px_rgba(13,47,34,0.35)]">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">
            {title}
          </p>
          <p className="mt-3 text-2xl font-semibold tracking-tight text-deep">
            {value}
          </p>
        </div>
        <span
          className={`flex size-10 items-center justify-center rounded-xl ${accentClasses[accent]}`}
        >
          <Icon aria-hidden="true" className="size-[18px]" strokeWidth={1.8} />
        </span>
      </div>
      <p className="mt-2 text-xs text-muted">{hint}</p>
    </article>
  );
}

export function FeesPaymentsPage() {
  const summaryQuery = useQuery({
    queryKey: ["fees-summary"],
    queryFn: ({ signal }) => listFeeSummary({ signal }),
  });

  const invoicesQuery = useQuery({
    queryKey: ["fees-invoices"],
    queryFn: ({ signal }) => listFeeInvoices({ page: 1, pageSize: 8, signal }),
  });

  const paymentsQuery = useQuery({
    queryKey: ["fees-payments"],
    queryFn: ({ signal }) => listFeePayments({ page: 1, pageSize: 8, signal }),
  });

  const summary = summaryQuery.data?.summary ?? {
    totalInvoices: 0,
    totalInvoiced: 0,
    totalCollected: 0,
    totalOutstanding: 0,
    dueSoonInvoices: 0,
    overdueInvoices: 0,
    totalPayments: 0,
    paymentCount: 0,
  };

  const invoices = invoicesQuery.data?.invoices ?? [];
  const payments = paymentsQuery.data?.payments ?? [];

  return (
    <PageContainer width="wide" className="space-y-6 pb-10">
      <section className="rounded-3xl border border-line bg-white p-6 shadow-[0_20px_55px_-35px_rgba(13,47,34,0.38)] sm:p-8">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-accent">
              Fee management
            </p>
            <h1 className="mt-3 text-3xl font-semibold tracking-tight text-deep sm:text-4xl">
              Fees & payments
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">
              Monitor receivables, collections, and payment activity across the school.
            </p>
          </div>
          <span className="inline-flex items-center gap-2 rounded-full border border-mint bg-mint/12 px-3 py-1.5 text-xs font-semibold text-forest">
            <Banknote aria-hidden="true" className="size-3.5" />
            Finance dashboard
          </span>
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <SummaryCard
          title="Receivables"
          value={formatCurrency(summary.totalOutstanding)}
          hint={`${formatCount(summary.totalInvoices)} invoices open`}
          icon={FileText}
          accent="amber"
        />
        <SummaryCard
          title="Collected"
          value={formatCurrency(summary.totalCollected)}
          hint={`${formatCount(summary.paymentCount)} payments recorded`}
          icon={WalletCards}
          accent="green"
        />
        <SummaryCard
          title="Due within 30 days"
          value={formatCount(summary.dueSoonInvoices)}
          hint="Students requiring follow-up"
          icon={ArrowRight}
          accent="mint"
        />
        <SummaryCard
          title="Overdue"
          value={formatCount(summary.overdueInvoices)}
          hint="Invoices past due date"
          icon={CreditCard}
          accent="red"
        />
      </section>

      <div className="grid gap-6 xl:grid-cols-2">
        <section className="rounded-2xl border border-line bg-white p-5 sm:p-6">
          <div className="mb-5 flex items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-deep">Recent invoices</h2>
              <p className="text-sm text-muted">Latest fee entries for the school</p>
            </div>
            <span className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">
              {formatCount(invoices.length)} shown
            </span>
          </div>

          <div className="overflow-hidden rounded-2xl border border-line">
            <table className="min-w-full divide-y divide-line text-left text-sm">
              <thead className="bg-soft text-muted">
                <tr>
                  <th className="px-3 py-2.5 font-semibold">Student</th>
                  <th className="px-3 py-2.5 font-semibold">Invoice</th>
                  <th className="px-3 py-2.5 font-semibold">Balance</th>
                  <th className="px-3 py-2.5 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line bg-white">
                {invoices.length ? (
                  invoices.map((invoice) => (
                    <tr key={invoice.id} className="align-top">
                      <td className="px-3 py-3 text-deep">{invoice.studentName}</td>
                      <td className="px-3 py-3 text-deep">
                        <div className="font-medium">{invoice.invoiceNumber}</div>
                        <div className="text-xs text-muted">
                          {invoice.dueDate
                            ? new Date(invoice.dueDate).toLocaleDateString()
                            : "No due date"}
                        </div>
                      </td>
                      <td className="px-3 py-3 text-deep">
                        {formatCurrency(invoice.balance)}
                      </td>
                      <td className="px-3 py-3">
                        <span className="inline-flex rounded-full bg-mint/12 px-2 py-1 text-[11px] font-semibold text-forest">
                          {invoice.status}
                        </span>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={4} className="px-3 py-6 text-center text-sm text-muted">
                      No invoice data available yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>

        <section className="rounded-2xl border border-line bg-white p-5 sm:p-6">
          <div className="mb-5 flex items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-deep">Recent payments</h2>
              <p className="text-sm text-muted">Latest cash and digital collections</p>
            </div>
            <span className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">
              {formatCount(payments.length)} shown
            </span>
          </div>

          <div className="overflow-hidden rounded-2xl border border-line">
            <table className="min-w-full divide-y divide-line text-left text-sm">
              <thead className="bg-soft text-muted">
                <tr>
                  <th className="px-3 py-2.5 font-semibold">Student</th>
                  <th className="px-3 py-2.5 font-semibold">Reference</th>
                  <th className="px-3 py-2.5 font-semibold">Amount</th>
                  <th className="px-3 py-2.5 font-semibold">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line bg-white">
                {payments.length ? (
                  payments.map((payment) => (
                    <tr key={payment.id} className="align-top">
                      <td className="px-3 py-3 text-deep">{payment.studentName}</td>
                      <td className="px-3 py-3 text-deep">
                        <div className="font-medium">{payment.reference || "—"}</div>
                        <div className="text-xs text-muted">{payment.method}</div>
                      </td>
                      <td className="px-3 py-3 text-deep">{formatCurrency(payment.amount)}</td>
                      <td className="px-3 py-3 text-muted">
                        {new Date(payment.transactionDate).toLocaleDateString()}
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={4} className="px-3 py-6 text-center text-sm text-muted">
                      No payment activity yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </PageContainer>
  );
}
