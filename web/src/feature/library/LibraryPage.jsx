import { useEffect, useId, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertCircle,
  BookCopy,
  BookMarked,
  BookOpen,
  BookPlus,
  CalendarClock,
  Check,
  ChevronLeft,
  ChevronRight,
  Download,
  FolderPlus,
  Layers,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Tag,
  UserCheck,
  X,
} from "lucide-react";
import { PageContainer } from "../../components/layout/PageContainer.jsx";
import { DatePicker } from "../../components/ui/DatePicker.jsx";
import { InputField } from "../../components/ui/InputField.jsx";
import { cn } from "../../lib/cn.js";
import { downloadCsvFile } from "../../lib/csvExport.js";
import {
  addLibraryBookCopies,
  createLibraryCategory,
  getLibraryBook,
  getLibrarySummary,
  listLibraryBooks,
  listLibraryCategories,
  listLibraryLoans,
  markLibraryFinePaid,
  renewLibraryLoan,
  returnLibraryLoan,
  updateLibraryCategory,
  updateLibraryCopy,
} from "../../lib/libraryApi.js";
import { notifyError, notifySuccess } from "../../lib/notifications.js";
import { useAuth } from "../../lib/useAuth.js";

const libraryQueryKeys = {
  all: ["library"],
  summary: (schoolId, branchId) => ["library", "summary", schoolId, branchId],
  categories: (schoolId) => ["library", "categories", schoolId],
  books: (schoolId, branchId, filters) => [
    "library",
    "books",
    schoolId,
    branchId,
    filters,
  ],
  bookDetail: (schoolId, bookId) => ["library", "book", schoolId, bookId],
  loans: (schoolId, branchId, filters) => [
    "library",
    "loans",
    schoolId,
    branchId,
    filters,
  ],
};

const selectClass =
  "h-11 w-full rounded-xl border border-line bg-surface px-3 text-sm text-deep outline-none transition focus:border-forest focus:ring-4 focus:ring-mint sm:h-10";

const numberFormatter = new Intl.NumberFormat("en-US");
const dateFormatter = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
  timeZone: "UTC",
});

function formatDate(value) {
  if (!value) return "—";
  const str = String(value).slice(0, 10);
  const parsed = new Date(`${str}T00:00:00.000Z`);
  return Number.isNaN(parsed.getTime()) ? str : dateFormatter.format(parsed);
}

function addDaysIso(isoDate, days) {
  const base = new Date(`${isoDate}T00:00:00.000Z`);
  return new Date(base.getTime() + days * 86_400_000)
    .toISOString()
    .slice(0, 10);
}

function ModalDialog({
  title,
  subtitle,
  onClose,
  children,
  footer = null,
  maxWidth = "max-w-2xl",
}) {
  const titleId = useId();

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const handleKeyDown = (event) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-[70] grid items-end justify-items-center overflow-y-auto bg-[#091410]/65 p-0 backdrop-blur-sm sm:place-items-center sm:p-4"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={cn(
          "flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-3xl border border-line bg-surface shadow-2xl sm:my-auto sm:rounded-3xl",
          maxWidth,
        )}
      >
        <div className="flex shrink-0 items-start justify-between gap-4 border-b border-line-soft px-5 pb-4 pt-5 sm:px-7 sm:pt-6">
          <div className="min-w-0">
            <h2 id={titleId} className="break-words text-lg font-semibold text-deep">
              {title}
            </h2>
            {subtitle ? (
              <p className="mt-1 text-xs leading-5 text-muted">{subtitle}</p>
            ) : null}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="grid size-11 shrink-0 place-items-center rounded-xl border border-line text-muted transition-colors hover:bg-soft hover:text-deep focus-visible:ring-2 focus-visible:ring-forest focus-visible:outline-none sm:size-9"
          >
            <X aria-hidden="true" className="size-4" />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-5 pt-4 sm:px-7 sm:pb-6">
          {children}
        </div>
        {footer ? (
          <div className="shrink-0 border-t border-line-soft bg-surface px-5 py-4 sm:px-7">
            {footer}
          </div>
        ) : null}
      </section>
    </div>
  );
}

function SummarySkeleton() {
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {[0, 1, 2, 3].map((idx) => (
        <div
          key={idx}
          className="rounded-2xl border border-line bg-surface p-5"
        >
          <div className="h-3 w-24 rounded bg-soft animate-pulse motion-reduce:animate-none" />
          <div className="mt-3 h-8 w-20 rounded bg-soft animate-pulse motion-reduce:animate-none" />
          <div className="mt-2 h-3 w-32 rounded bg-soft animate-pulse motion-reduce:animate-none" />
        </div>
      ))}
    </div>
  );
}

function TableSkeleton({ rows = 5 }) {
  return (
    <div aria-busy="true" className="divide-y divide-line-soft">
      {Array.from({ length: rows }).map((_, idx) => (
        <div key={idx} className="flex items-center justify-between gap-4 py-3.5">
          <div className="min-w-0 flex-1 space-y-2">
            <div className="h-4 w-56 rounded bg-soft animate-pulse motion-reduce:animate-none" />
            <div className="h-3 w-40 rounded bg-soft animate-pulse motion-reduce:animate-none" />
          </div>
          <div className="h-8 w-24 shrink-0 rounded-xl bg-soft animate-pulse motion-reduce:animate-none" />
        </div>
      ))}
    </div>
  );
}

function BookCopiesModal({
  bookId,
  schoolId,
  canManage,
  onClose,
  onQuickIssue,
}) {
  const queryClient = useQueryClient();
  const [addCount, setAddCount] = useState("1");
  const [addPrefix, setAddPrefix] = useState("LIB");

  const detailQuery = useQuery({
    queryKey: libraryQueryKeys.bookDetail(schoolId, bookId),
    queryFn: ({ signal }) => getLibraryBook(bookId, { schoolId, signal }),
    enabled: Boolean(bookId && schoolId),
  });

  const addCopiesMutation = useMutation({
    mutationFn: () =>
      addLibraryBookCopies(
        bookId,
        {
          count: Math.max(1, Number(addCount || 1)),
          accessionPrefix: addPrefix.trim() || "LIB",
        },
        { schoolId },
      ),
    onSuccess: async () => {
      notifySuccess("Book copies added to inventory.");
      await queryClient.invalidateQueries({ queryKey: libraryQueryKeys.all });
    },
    onError: notifyError,
  });

  const copyStatusMutation = useMutation({
    mutationFn: ({ copyId, status }) =>
      updateLibraryCopy(copyId, { status }, { schoolId }),
    onSuccess: async () => {
      notifySuccess("Copy status updated.");
      await queryClient.invalidateQueries({ queryKey: libraryQueryKeys.all });
    },
    onError: notifyError,
  });

  const book = detailQuery.data;
  const copies = book?.copies || [];

  return (
    <ModalDialog
      title={book?.title || "Book inventory"}
      subtitle={
        book
          ? `${book.author}${book.shelfLocation ? ` · ${book.shelfLocation}` : ""}${book.isbn ? ` · ISBN ${book.isbn}` : ""}`
          : "Inspect physical copies and accession numbers."
      }
      onClose={onClose}
    >
      {detailQuery.isLoading ? (
        <TableSkeleton rows={4} />
      ) : detailQuery.isError ? (
        <p role="alert" className="text-sm text-error">
          {detailQuery.error?.message || "Unable to load book inventory."}
        </p>
      ) : (
        <div className="space-y-5">
          {canManage ? (
            <form
              className="flex flex-wrap items-end gap-3 rounded-2xl border border-line bg-soft p-3.5"
              onSubmit={(event) => {
                event.preventDefault();
                addCopiesMutation.mutate();
              }}
            >
              <div className="w-full min-[380px]:w-28">
                <InputField
                  label="Add copies"
                  type="number"
                  min="1"
                  max="50"
                  value={addCount}
                  onChange={(event) => setAddCount(event.target.value)}
                />
              </div>
              <div className="w-full min-[380px]:w-36">
                <InputField
                  label="Accession prefix"
                  value={addPrefix}
                  onChange={(event) => setAddPrefix(event.target.value)}
                  maxLength={30}
                />
              </div>
              <button
                type="submit"
                disabled={addCopiesMutation.isPending}
                className="inline-flex h-11 w-full shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-forest px-4 text-xs font-semibold text-on-forest transition-colors hover:bg-forest-dark disabled:opacity-50 min-[380px]:w-auto sm:h-10"
              >
                <Plus aria-hidden="true" className="size-3.5" />
                {addCopiesMutation.isPending ? "Adding…" : "Add copies"}
              </button>
            </form>
          ) : null}

          <div className="divide-y divide-line-soft">
            {copies.map((copy) => (
              <div
                key={copy.id}
                className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
              >
                <div className="min-w-0">
                  <p className="font-mono text-xs font-semibold text-deep tabular-nums">
                    {copy.accessionNumber}
                  </p>
                  <p className="mt-0.5 text-xs text-muted">
                    {copy.status === "AVAILABLE" ? "Available" : copy.status.toLowerCase()}
                    {copy.acquiredDate ? ` · Acquired ${formatDate(copy.acquiredDate)}` : ""}
                    {copy.conditionNote ? ` · ${copy.conditionNote}` : ""}
                  </p>
                </div>

                {canManage ? (
                  <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
                    {copy.status === "AVAILABLE" ? (
                      <button
                        type="button"
                        onClick={() => onQuickIssue(book, copy)}
                        className="inline-flex min-h-11 items-center whitespace-nowrap rounded-lg bg-mint px-3 text-xs font-semibold text-forest transition-colors hover:bg-mint-strong/60 sm:min-h-8"
                      >
                        Issue copy
                      </button>
                    ) : null}
                    {copy.status !== "ISSUED" ? (
                      <select
                        aria-label={`Status for ${copy.accessionNumber}`}
                        value={copy.status}
                        disabled={copyStatusMutation.isPending}
                        onChange={(event) =>
                          copyStatusMutation.mutate({
                            copyId: copy.id,
                            status: event.target.value,
                          })
                        }
                        className="h-11 rounded-lg border border-line bg-surface px-2.5 text-xs font-medium text-deep outline-none focus:border-forest sm:h-8"
                      >
                        <option value="AVAILABLE">Available</option>
                        <option value="RESERVED">Reserved</option>
                        <option value="MAINTENANCE">Maintenance</option>
                        <option value="DAMAGED">Damaged</option>
                        <option value="LOST">Lost</option>
                      </select>
                    ) : (
                      <span className="text-xs font-medium text-muted">
                        Checked out
                      </span>
                    )}
                  </div>
                ) : null}
              </div>
            ))}
          </div>
        </div>
      )}
    </ModalDialog>
  );
}

function BookDetailsModal({
  initialBook,
  schoolId,
  canManage,
  onClose,
  onEdit,
  onManageCopies,
  onQuickIssue,
}) {
  const detailQuery = useQuery({
    queryKey: libraryQueryKeys.bookDetail(schoolId, initialBook?.id),
    queryFn: ({ signal }) =>
      getLibraryBook(initialBook.id, { schoolId, signal }),
    enabled: Boolean(initialBook?.id && schoolId),
  });

  const book = detailQuery.data || initialBook;
  const copies = detailQuery.data?.copies || [];
  const totalCopies = book?.totalCopies ?? copies.length ?? 0;
  const availableCopies =
    book?.availableCopies ??
    copies.filter((copy) => copy.status === "AVAILABLE").length;

  const metadataItems = [
    { label: "Author", value: book?.author || "—" },
    { label: "Category", value: book?.categoryName || "Uncategorized" },
    { label: "Subject area", value: book?.subjectArea || "—" },
    { label: "Grade / class level", value: book?.gradeLevel || "—" },
    { label: "ISBN", value: book?.isbn || "—", mono: Boolean(book?.isbn) },
    { label: "Publisher", value: book?.publisher || "—" },
    {
      label: "Publication year",
      value: book?.publicationYear ? String(book.publicationYear) : "—",
      tabular: true,
    },
    { label: "Edition", value: book?.edition || "—" },
    ...(book?.branchName
      ? [{ label: "Campus / branch", value: book.branchName }]
      : []),
    ...(book?.createdAt
      ? [{ label: "Cataloged on", value: formatDate(book.createdAt), tabular: true }]
      : []),
  ];

  const subtitle = [
    book?.subtitle,
    book?.author,
    book?.categoryName || book?.subjectArea,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <ModalDialog
      title={book?.title || "Book details"}
      subtitle={subtitle || "Catalog details and copy availability."}
      onClose={onClose}
      maxWidth="max-w-3xl"
    >
      <div className="space-y-5">
        <div className="grid gap-4 border-b border-line-soft pb-5 sm:grid-cols-3">
          <div>
            <p className="text-xs font-medium text-muted">Availability</p>
            <p className="mt-1 text-base font-semibold text-deep tabular-nums">
              <span
                className={
                  availableCopies > 0 ? "text-forest" : "text-error"
                }
              >
                {availableCopies}
              </span>{" "}
              <span className="text-sm font-normal text-muted">
                / {totalCopies} {totalCopies === 1 ? "copy" : "copies"}
              </span>
            </p>
            <p className="mt-0.5 text-xs text-muted">
              {availableCopies > 0 ? "Available for checkout" : "All copies checked out"}
            </p>
          </div>

          <div>
            <p className="text-xs font-medium text-muted">Shelf location</p>
            <p className="mt-1 text-base font-semibold text-deep">
              {book?.shelfLocation || "Not assigned"}
            </p>
            <p className="mt-0.5 text-xs text-muted">
              {book?.isActive === false ? "Archived title" : "Active catalog title"}
            </p>
          </div>

          <div>
            <p className="text-xs font-medium text-muted">Daily overdue fine</p>
            <p className="mt-1 text-base font-semibold text-deep tabular-nums">
              {Number(book?.dailyFineAmount || 0) > 0
                ? `KSh ${numberFormatter.format(Number(book.dailyFineAmount))}`
                : "No daily fine"}
            </p>
            <p className="mt-0.5 text-xs text-muted">Per overdue day</p>
          </div>
        </div>

        <dl className="grid gap-x-6 gap-y-4 border-b border-line-soft pb-5 sm:grid-cols-2 lg:grid-cols-3">
          {metadataItems.map((item) => (
            <div key={item.label} className="min-w-0">
              <dt className="text-xs font-medium text-muted">{item.label}</dt>
              <dd
                className={cn(
                  "mt-1 break-words text-sm font-medium text-deep",
                  item.mono && "font-mono text-xs tabular-nums",
                  item.tabular && "tabular-nums",
                )}
              >
                {item.value}
              </dd>
            </div>
          ))}
        </dl>

        <div className="border-b border-line-soft pb-5">
          <h3 className="text-xs font-semibold text-muted">
            Description &amp; notes
          </h3>
          <p className="mt-1.5 text-sm leading-6 text-deep">
            {book?.description ||
              "No catalog description or notes recorded for this title."}
          </p>
        </div>

        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-deep tabular-nums">
              Physical copies ({copies.length || totalCopies})
            </h3>
            {canManage && book?.id ? (
              <button
                type="button"
                onClick={() => onManageCopies(book.id)}
                className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-line bg-surface px-3 text-xs font-semibold text-deep transition-colors hover:bg-soft focus-visible:ring-2 focus-visible:ring-forest focus-visible:outline-none"
              >
                <BookCopy aria-hidden="true" className="size-3.5" />
                Manage copies
              </button>
            ) : null}
          </div>

          {detailQuery.isLoading && copies.length === 0 ? (
            <TableSkeleton rows={3} />
          ) : detailQuery.isError ? (
            <p role="alert" className="text-xs text-error">
              {detailQuery.error?.message || "Unable to load copy inventory."}
            </p>
          ) : copies.length === 0 ? (
            <p className="text-xs text-muted">
              No individual copy records returned for this title.
            </p>
          ) : (
            <ul className="divide-y divide-line-soft">
              {copies.map((copy) => (
                <li
                  key={copy.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
                >
                  <div className="min-w-0">
                    <p className="font-mono text-xs font-semibold text-deep tabular-nums">
                      {copy.accessionNumber}
                    </p>
                    <p className="mt-0.5 text-xs text-muted">
                      <span>
                        {copy.status === "AVAILABLE"
                          ? "Available"
                          : copy.status === "ISSUED"
                            ? "Checked out"
                            : copy.status.toLowerCase()}
                      </span>
                      {copy.acquiredDate
                        ? ` · Acquired ${formatDate(copy.acquiredDate)}`
                        : ""}
                      {copy.conditionNote ? ` · ${copy.conditionNote}` : ""}
                      {copy.activeLoan?.borrowerName
                        ? ` · Borrower: ${copy.activeLoan.borrowerName}`
                        : ""}
                    </p>
                  </div>
                  {canManage && copy.status === "AVAILABLE" ? (
                    <button
                      type="button"
                      onClick={() => onQuickIssue(book, copy)}
                      className="inline-flex min-h-8 items-center whitespace-nowrap rounded-lg bg-mint px-3 text-xs font-semibold text-forest transition-colors hover:bg-mint-strong/60 focus-visible:ring-2 focus-visible:ring-forest focus-visible:outline-none"
                    >
                      Issue copy
                    </button>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="flex flex-col-reverse gap-2 border-t border-line-soft pt-4 sm:flex-row sm:items-center sm:justify-between">
          {canManage && book ? (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => onEdit(book)}
                className="inline-flex min-h-10 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-line bg-surface px-3.5 text-xs font-semibold text-deep transition-colors hover:bg-soft focus-visible:ring-2 focus-visible:ring-forest focus-visible:outline-none"
              >
                <Pencil aria-hidden="true" className="size-3.5" />
                Edit book
              </button>
              <button
                type="button"
                disabled={availableCopies < 1}
                onClick={() => onQuickIssue(book, null)}
                className="inline-flex min-h-10 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-forest px-4 text-xs font-semibold text-on-forest transition-colors hover:bg-forest-dark focus-visible:ring-2 focus-visible:ring-forest focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-45"
              >
                <UserCheck aria-hidden="true" className="size-3.5" />
                Issue book
              </button>
            </div>
          ) : (
            <span />
          )}
          <button
            type="button"
            onClick={onClose}
            className="min-h-10 w-full whitespace-nowrap rounded-xl border border-line px-4 text-xs font-semibold text-deep transition-colors hover:bg-soft focus-visible:ring-2 focus-visible:ring-forest focus-visible:outline-none sm:w-auto"
          >
            Close
          </button>
        </div>
      </div>
    </ModalDialog>
  );
}

function ReturnLoanModal({ loan, schoolId, onClose }) {
  const queryClient = useQueryClient();
  const [condition, setCondition] = useState("GOOD");
  const [fineAmountOverride, setFineAmountOverride] = useState(
    String(loan?.estimatedFine ?? 0),
  );
  const [finePaid, setFinePaid] = useState(Number(loan?.estimatedFine ?? 0) === 0);
  const [notes, setNotes] = useState("");

  const returnMutation = useMutation({
    mutationFn: () =>
      returnLibraryLoan(
        loan.id,
        {
          condition,
          fineAmountOverride: Number(fineAmountOverride || 0),
          finePaid: Number(fineAmountOverride || 0) === 0 ? true : finePaid,
          notes: notes.trim() || undefined,
        },
        { schoolId },
      ),
    onSuccess: async () => {
      notifySuccess("Book return recorded.");
      await queryClient.invalidateQueries({ queryKey: libraryQueryKeys.all });
      onClose();
    },
    onError: notifyError,
  });

  return (
    <ModalDialog
      title="Return library book"
      subtitle={`${loan.bookTitle} (${loan.accessionNumber}) · Borrowed by ${loan.borrowerName}`}
      onClose={onClose}
      maxWidth="max-w-lg"
    >
      <form
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          returnMutation.mutate();
        }}
      >
        {loan.daysOverdue > 0 ? (
          <div className="rounded-xl border border-error-border bg-error-soft px-3.5 py-2.5 text-xs text-error">
            Overdue by <span className="font-semibold tabular-nums">{loan.daysOverdue}</span>{" "}
            {loan.daysOverdue === 1 ? "day" : "days"} · Suggested fine:{" "}
            <span className="font-semibold tabular-nums">
              KSh {numberFormatter.format(loan.estimatedFine)}
            </span>
          </div>
        ) : null}

        <label className="grid gap-1.5 text-xs font-semibold text-deep">
          Returned copy condition
          <select
            className={selectClass}
            value={condition}
            onChange={(event) => setCondition(event.target.value)}
          >
            <option value="GOOD">Good condition (return to shelf)</option>
            <option value="DAMAGED">Damaged (needs repair)</option>
            <option value="LOST">Lost (mark copy lost)</option>
          </select>
        </label>

        <InputField
          label="Fine amount (KSh)"
          type="number"
          min="0"
          step="1"
          value={fineAmountOverride}
          onChange={(event) => setFineAmountOverride(event.target.value)}
        />

        {Number(fineAmountOverride || 0) > 0 ? (
          <label className="flex min-h-10 items-center gap-2.5 text-xs font-medium text-deep">
            <input
              type="checkbox"
              checked={finePaid}
              onChange={(event) => setFinePaid(event.target.checked)}
              className="size-4 rounded border-line accent-forest"
            />
            Fine paid upon return
          </label>
        ) : null}

        <InputField
          label="Condition / return note (optional)"
          value={notes}
          onChange={(event) => setNotes(event.target.value)}
          maxLength={300}
        />

        <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onClose}
            className="min-h-11 w-full whitespace-nowrap rounded-xl border border-line px-4 text-sm font-semibold text-deep transition-colors hover:bg-soft sm:min-h-10 sm:w-auto"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={returnMutation.isPending}
            className="min-h-11 w-full whitespace-nowrap rounded-xl bg-forest px-4 text-sm font-semibold text-on-forest transition-colors hover:bg-forest-dark disabled:opacity-50 sm:min-h-10 sm:w-auto"
          >
            {returnMutation.isPending ? "Saving…" : "Complete return"}
          </button>
        </div>
      </form>
    </ModalDialog>
  );
}

function RenewLoanModal({ loan, schoolId, todayIso, onClose }) {
  const queryClient = useQueryClient();
  const baseDate = loan.dueDate >= todayIso ? loan.dueDate : todayIso;
  const [dueDate, setDueDate] = useState(() => addDaysIso(baseDate, 7));

  const renewMutation = useMutation({
    mutationFn: () => renewLibraryLoan(loan.id, { dueDate }, { schoolId }),
    onSuccess: async () => {
      notifySuccess("Loan due date extended.");
      await queryClient.invalidateQueries({ queryKey: libraryQueryKeys.all });
      onClose();
    },
    onError: notifyError,
  });

  return (
    <ModalDialog
      title="Renew book loan"
      subtitle={`${loan.bookTitle} (${loan.accessionNumber}) · Current due date ${formatDate(loan.dueDate)}`}
      onClose={onClose}
      maxWidth="max-w-md"
    >
      <form
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          renewMutation.mutate();
        }}
      >
        <DatePicker
          label="New due date"
          name="renewLoanDueDate"
          value={dueDate}
          minDate={todayIso}
          onChange={(nextDate) => setDueDate(nextDate)}
          required
        />
        <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onClose}
            className="min-h-11 w-full whitespace-nowrap rounded-xl border border-line px-4 text-sm font-semibold text-deep transition-colors hover:bg-soft sm:min-h-10 sm:w-auto"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={renewMutation.isPending || !dueDate}
            className="min-h-11 w-full whitespace-nowrap rounded-xl bg-forest px-4 text-sm font-semibold text-on-forest transition-colors hover:bg-forest-dark disabled:opacity-50 sm:min-h-10 sm:w-auto"
          >
            {renewMutation.isPending ? "Renewing…" : "Save new due date"}
          </button>
        </div>
      </form>
    </ModalDialog>
  );
}

export function LibraryPage() {
  const user = useAuth((state) => state.user);
  const queryClient = useQueryClient();
  const isSuperAdmin = user?.role === "SUPER_ADMIN" && !user.isImpersonated;
  const schoolId = isSuperAdmin
    ? window.sessionStorage.getItem("schoolSmisSupportSchoolId") || ""
    : user?.schoolId || "";
  const branchId = isSuperAdmin
    ? window.sessionStorage.getItem("schoolSmisSupportBranchId") || "all"
    : user?.role === "BRANCH_ADMIN"
      ? user?.branchId
      : "all";

  const canManageLibrary =
    ["ADMIN", "SUPER_ADMIN", "BRANCH_ADMIN", "MANAGER"].includes(user?.role) ||
    (user?.role === "STAFF" && user?.modulePermissions?.includes("LIBRARY"));

  const [todayIso] = useState(() => new Date().toISOString().slice(0, 10));
  const [activeTab, setActiveTab] = useState("catalog");

  const [bookSearch, setBookSearch] = useState("");
  const [debouncedBookSearch, setDebouncedBookSearch] = useState("");
  const [bookSearchBy, setBookSearchBy] = useState("all");
  const [bookCategoryId, setBookCategoryId] = useState("");
  const [bookSubjectArea, setBookSubjectArea] = useState("");
  const [bookAvailability, setBookAvailability] = useState("all");
  const [bookSort, setBookSort] = useState("title_asc");
  const [bookPage, setBookPage] = useState(1);
  const catalogSearchInputRef = useRef(null);

  useEffect(() => {
    const timer = window.setTimeout(
      () => {
        setDebouncedBookSearch(bookSearch);
      },
      bookSearch === "" ? 0 : 200,
    );
    return () => window.clearTimeout(timer);
  }, [bookSearch]);

  useEffect(() => {
    if (activeTab !== "catalog") return undefined;
    const handleKeyDown = (event) => {
      if (event.key !== "/" || event.ctrlKey || event.metaKey || event.altKey) {
        return;
      }
      const tag = event.target?.tagName;
      if (
        tag === "INPUT" ||
        tag === "TEXTAREA" ||
        tag === "SELECT" ||
        event.target?.isContentEditable
      ) {
        return;
      }
      event.preventDefault();
      catalogSearchInputRef.current?.focus();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [activeTab]);

  const navigate = useNavigate();
  const [loanSearch, setLoanSearch] = useState("");
  const [loanStatus, setLoanStatus] = useState("ACTIVE");
  const [loanBorrowerType, setLoanBorrowerType] = useState("all");
  const [loanPage, setLoanPage] = useState(1);

  const [viewingBook, setViewingBook] = useState(null);
  const [inspectingBookId, setInspectingBookId] = useState(null);
  const [returningLoan, setReturningLoan] = useState(null);
  const [renewingLoan, setRenewingLoan] = useState(null);
  const [isExportingCsv, setIsExportingCsv] = useState(false);

  const openIssueBookPage = (book = null, copy = null) => {
    const params = new URLSearchParams();
    if (book?.id) params.set("bookId", book.id);
    if (copy?.id) params.set("copyId", copy.id);
    const query = params.toString();
    navigate(query ? `/library/issue?${query}` : "/library/issue", {
      state: book ? { book, copy } : undefined,
    });
  };

  const [newCategoryName, setNewCategoryName] = useState("");
  const [newCategoryCode, setNewCategoryCode] = useState("");
  const [newCategoryDescription, setNewCategoryDescription] = useState("");

  const summaryQuery = useQuery({
    queryKey: libraryQueryKeys.summary(schoolId, branchId),
    queryFn: ({ signal }) => getLibrarySummary({ schoolId, branchId, signal }),
    enabled: Boolean(schoolId),
  });

  const categoriesQuery = useQuery({
    queryKey: libraryQueryKeys.categories(schoolId),
    queryFn: ({ signal }) =>
      listLibraryCategories({
        schoolId,
        includeInactive: canManageLibrary,
        signal,
      }),
    enabled: Boolean(schoolId),
  });

  const booksQuery = useQuery({
    queryKey: libraryQueryKeys.books(schoolId, branchId, {
      page: bookPage,
      search: debouncedBookSearch,
      searchBy: bookSearchBy,
      categoryId: bookCategoryId,
      subjectArea: bookSubjectArea,
      availability: bookAvailability,
      sort: bookSort,
    }),
    queryFn: ({ signal }) =>
      listLibraryBooks(
        {
          schoolId,
          branchId,
          page: bookPage,
          pageSize: 12,
          search: debouncedBookSearch,
          searchBy: bookSearchBy,
          categoryId: bookCategoryId || undefined,
          subjectArea: bookSubjectArea || undefined,
          availability: bookAvailability,
          sort: bookSort,
        },
        { signal },
      ),
    enabled: Boolean(schoolId),
  });

  const catalogSubjectsQuery = useQuery({
    queryKey: ["library", "book-subjects", schoolId, branchId],
    queryFn: ({ signal }) =>
      listLibraryBooks(
        { schoolId, branchId, page: 1, pageSize: 100 },
        { signal },
      ),
    enabled: Boolean(schoolId),
    staleTime: 60_000,
  });

  const loansQuery = useQuery({
    queryKey: libraryQueryKeys.loans(schoolId, branchId, {
      page: loanPage,
      search: loanSearch,
      status: loanStatus,
      borrowerType: loanBorrowerType,
    }),
    queryFn: ({ signal }) =>
      listLibraryLoans(
        {
          schoolId,
          branchId,
          page: loanPage,
          pageSize: 15,
          search: loanSearch,
          status: loanStatus,
          borrowerType: loanBorrowerType,
        },
        { signal },
      ),
    enabled: Boolean(schoolId),
  });

  const createCategoryMutation = useMutation({
    mutationFn: () =>
      createLibraryCategory(
        {
          name: newCategoryName.trim(),
          code: newCategoryCode.trim() || undefined,
          description: newCategoryDescription.trim() || undefined,
        },
        { schoolId },
      ),
    onSuccess: async () => {
      notifySuccess("Library category created.");
      setNewCategoryName("");
      setNewCategoryCode("");
      setNewCategoryDescription("");
      await queryClient.invalidateQueries({ queryKey: libraryQueryKeys.all });
    },
    onError: notifyError,
  });

  const toggleCategoryMutation = useMutation({
    mutationFn: ({ id, isActive }) =>
      updateLibraryCategory(id, { isActive }, { schoolId }),
    onSuccess: async () => {
      notifySuccess("Category status updated.");
      await queryClient.invalidateQueries({ queryKey: libraryQueryKeys.all });
    },
    onError: notifyError,
  });

  const markFinePaidMutation = useMutation({
    mutationFn: (loanId) => markLibraryFinePaid(loanId, true, { schoolId }),
    onSuccess: async () => {
      notifySuccess("Overdue fine marked as paid.");
      await queryClient.invalidateQueries({ queryKey: libraryQueryKeys.all });
    },
    onError: notifyError,
  });

  const summary = summaryQuery.data;
  const categories = categoriesQuery.data?.categories || [];
  const activeCategories = categories.filter((c) => c.isActive);
  const books = booksQuery.data?.items || [];
  const bookPagination = booksQuery.data?.pagination;
  const loans = loansQuery.data?.items || [];
  const loanPagination = loansQuery.data?.pagination;

  const subjectOptions = useMemo(() => {
    const set = new Set();
    for (const item of catalogSubjectsQuery.data?.items || []) {
      if (item.subjectArea?.trim()) set.add(item.subjectArea.trim());
    }
    if (bookSubjectArea.trim()) set.add(bookSubjectArea.trim());
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [catalogSubjectsQuery.data?.items, bookSubjectArea]);

  const hasActiveCatalogFilters = Boolean(
    bookSearch.trim() ||
      bookSearchBy !== "all" ||
      bookCategoryId ||
      bookSubjectArea ||
      bookAvailability !== "all" ||
      bookSort !== "title_asc",
  );

  const resetCatalogFilters = () => {
    setBookSearch("");
    setDebouncedBookSearch("");
    setBookSearchBy("all");
    setBookCategoryId("");
    setBookSubjectArea("");
    setBookAvailability("all");
    setBookSort("title_asc");
    setBookPage(1);
  };

  const handleExportBooksCsv = async () => {
    if (isExportingCsv || booksQuery.isLoading || books.length === 0) return;
    setIsExportingCsv(true);
    try {
      let exportRows = books;
      if ((bookPagination?.totalPages ?? 1) > 1) {
        const collected = [];
        let page = 1;
        let totalPages = 1;
        do {
          const response = await listLibraryBooks({
            schoolId,
            branchId,
            page,
            pageSize: 100,
            search: debouncedBookSearch,
            searchBy: bookSearchBy,
            categoryId: bookCategoryId || undefined,
            subjectArea: bookSubjectArea || undefined,
            availability: bookAvailability,
            sort: bookSort,
          });
          collected.push(...(response?.items || []));
          totalPages = response?.pagination?.totalPages ?? 1;
          page += 1;
        } while (page <= totalPages && page <= 100);
        exportRows = collected;
      }

      downloadCsvFile({
        filename: `library-books-${todayIso}.csv`,
        columns: [
          { header: "Title", accessor: "title" },
          { header: "Subtitle", accessor: "subtitle" },
          { header: "Author", accessor: "author" },
          { header: "ISBN", accessor: "isbn" },
          {
            header: "Category",
            accessor: (row) => row.categoryName || row.subjectArea || "General",
          },
          { header: "Subject Area", accessor: "subjectArea" },
          { header: "Grade Level", accessor: "gradeLevel" },
          { header: "Publisher", accessor: "publisher" },
          { header: "Publication Year", accessor: "publicationYear" },
          { header: "Edition", accessor: "edition" },
          { header: "Shelf Location", accessor: "shelfLocation" },
          { header: "Available Copies", accessor: "availableCopies" },
          { header: "Total Copies", accessor: "totalCopies" },
          {
            header: "Daily Fine (KSh)",
            accessor: (row) => Number(row.dailyFineAmount ?? 0),
          },
        ],
        rows: exportRows,
      });

      notifySuccess(
        `Exported ${exportRows.length} ${exportRows.length === 1 ? "book" : "books"} to CSV.`,
      );
    } catch (error) {
      notifyError(error);
    } finally {
      setIsExportingCsv(false);
    }
  };

  const searchPlaceholder =
    bookSearchBy === "isbn"
      ? "Enter ISBN-10 or ISBN-13 (hyphens optional, e.g. 978-9966-46-123-0)…"
      : bookSearchBy === "title"
        ? "Search by book title or subtitle…"
        : bookSearchBy === "author"
          ? "Search by author name…"
          : "Search by ISBN, title, author, subject, or shelf…";

  const selectedCategoryName = activeCategories.find(
    (c) => c.id === bookCategoryId,
  )?.name;

  if (!schoolId) {
    return (
      <PageContainer width="wide">
        <section className="rounded-2xl border border-line bg-surface p-6">
          <h1 className="text-xl font-semibold text-deep">Library</h1>
          <p className="mt-2 text-sm text-muted">
            Select a school from the workspace bar to manage its library catalog
            and circulation records.
          </p>
        </section>
      </PageContainer>
    );
  }

  return (
    <PageContainer width="wide" className="space-y-6 pb-10">
      <header className="relative overflow-hidden rounded-3xl bg-sidebar p-6 text-white shadow-[0_20px_55px_-35px_rgba(13,47,34,0.75)] sm:p-7">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-60"
          style={{
            background:
              "radial-gradient(circle at 88% 12%, rgba(102,190,137,0.3), transparent 36%), radial-gradient(circle at 6% 100%, rgba(232,244,238,0.08), transparent 40%)",
          }}
        />
        <div className="relative flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-semibold tracking-wide text-mint-strong">
              Learning resources
            </p>
            <h1 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">
              Library management
            </h1>
            <p className="mt-1.5 max-w-2xl text-sm leading-6 text-white/70">
              {canManageLibrary
                ? "Catalog school books, track accession copies, and manage student and staff borrowing."
                : "Browse the school book catalog and review your active library loans."}
            </p>
          </div>
          {canManageLibrary ? (
            <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:flex-wrap sm:items-center">
              <Link
                to="/library/issue"
                className="inline-flex min-h-11 w-full shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-white/25 bg-white/10 px-4 text-sm font-semibold text-white transition-colors hover:bg-white/20 focus-visible:ring-2 focus-visible:ring-mint-strong focus-visible:outline-none sm:min-h-10 sm:w-auto"
              >
                <UserCheck aria-hidden="true" className="size-4" />
                Issue book
              </Link>
              <Link
                to="/library/new"
                className="inline-flex min-h-11 w-full shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-mint-strong px-4 text-sm font-semibold text-forest transition-colors hover:bg-white focus-visible:ring-2 focus-visible:ring-mint-strong focus-visible:outline-none sm:min-h-10 sm:w-auto"
              >
                <BookPlus aria-hidden="true" className="size-4" />
                Add book
              </Link>
            </div>
          ) : null}
        </div>
      </header>

      {summaryQuery.isLoading ? (
        <SummarySkeleton />
      ) : (
        <section
          aria-label="Library overview metrics"
          className="grid gap-4 min-[480px]:grid-cols-2 xl:grid-cols-4"
        >
          <article className="rounded-2xl border border-line bg-surface p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-medium text-muted">Catalog titles</p>
                <p className="mt-2 text-3xl font-semibold tracking-tight text-deep tabular-nums">
                  {numberFormatter.format(summary?.totalTitles ?? 0)}
                </p>
              </div>
              <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-mint text-forest">
                <BookOpen aria-hidden="true" className="size-[18px]" />
              </span>
            </div>
            <p className="mt-2 text-xs text-muted tabular-nums">
              {numberFormatter.format(summary?.totalCopies ?? 0)} total copies ·{" "}
              {numberFormatter.format(summary?.categoriesCount ?? 0)} categories
            </p>
          </article>

          <article className="rounded-2xl border border-line bg-surface p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-medium text-muted">
                  Available on shelf
                </p>
                <p className="mt-2 text-3xl font-semibold tracking-tight text-deep tabular-nums">
                  {numberFormatter.format(summary?.availableCopies ?? 0)}
                </p>
              </div>
              <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-mint text-forest">
                <BookCopy aria-hidden="true" className="size-[18px]" />
              </span>
            </div>
            <p className="mt-2 text-xs text-muted">Ready for checkout</p>
          </article>

          <article className="rounded-2xl border border-line bg-surface p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-medium text-muted">
                  {summary?.scopedToBorrower ? "My active loans" : "Books issued"}
                </p>
                <p className="mt-2 text-3xl font-semibold tracking-tight text-deep tabular-nums">
                  {numberFormatter.format(summary?.activeLoans ?? 0)}
                </p>
              </div>
              <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-mint text-forest">
                <BookMarked aria-hidden="true" className="size-[18px]" />
              </span>
            </div>
            <p className="mt-2 text-xs text-muted">
              Currently checked out
            </p>
          </article>

          <article className="rounded-2xl border border-line bg-surface p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-medium text-muted">
                  Overdue &amp; unpaid fines
                </p>
                <p
                  className={cn(
                    "mt-2 text-3xl font-semibold tracking-tight tabular-nums",
                    (summary?.overdueLoans ?? 0) > 0
                      ? "text-error"
                      : "text-deep",
                  )}
                >
                  {numberFormatter.format(summary?.overdueLoans ?? 0)}
                </p>
              </div>
              <span
                className={cn(
                  "flex size-10 shrink-0 items-center justify-center rounded-xl",
                  (summary?.overdueLoans ?? 0) > 0
                    ? "bg-error-soft text-error"
                    : "bg-mint text-forest",
                )}
              >
                <CalendarClock aria-hidden="true" className="size-[18px]" />
              </span>
            </div>
            <p className="mt-2 text-xs text-muted tabular-nums">
              KSh {numberFormatter.format(summary?.outstandingFines ?? 0)} unpaid
              fines
            </p>
          </article>
        </section>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="Library workspace sections"
          className="flex w-full items-center gap-1 overflow-x-auto rounded-xl border border-line-soft bg-soft p-1 sm:inline-flex sm:w-auto sm:flex-wrap"
        >
          {[
            { id: "catalog", label: "Book catalog", icon: BookOpen },
            {
              id: "loans",
              label: canManageLibrary ? "Circulation & loans" : "My borrowed books",
              icon: BookMarked,
            },
            ...(canManageLibrary
              ? [{ id: "categories", label: "Categories", icon: Layers }]
              : []),
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(tab.id)}
                className={cn(
                  "inline-flex min-h-11 shrink-0 items-center gap-2 whitespace-nowrap rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors focus-visible:ring-2 focus-visible:ring-forest focus-visible:outline-none sm:min-h-9",
                  active
                    ? "bg-surface text-deep shadow-xs"
                    : "text-muted hover:text-deep",
                )}
              >
                <Icon aria-hidden="true" className="size-3.5" />
                {tab.label}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() =>
            void queryClient.invalidateQueries({ queryKey: libraryQueryKeys.all })
          }
          className="inline-flex min-h-11 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border border-line bg-surface px-3.5 py-1.5 text-xs font-semibold text-deep transition-colors hover:bg-soft sm:min-h-9"
        >
          <RefreshCw
            aria-hidden="true"
            className={cn(
              "size-3.5",
              booksQuery.isFetching || loansQuery.isFetching
                ? "animate-spin"
                : "",
            )}
          />
          Refresh
        </button>
      </div>

      {activeTab === "catalog" ? (
        <section className="rounded-2xl border border-line bg-surface p-5 sm:p-6 space-y-5">
          <form
            role="search"
            aria-label="Search and filter library catalog"
            onSubmit={(event) => {
              event.preventDefault();
              setDebouncedBookSearch(bookSearch);
              setBookPage(1);
            }}
            className="space-y-3"
          >
            <div className="flex flex-col gap-3 xl:flex-row xl:items-center">
              <div className="relative flex-1">
                <Search
                  aria-hidden="true"
                  className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted"
                />
                <input
                  ref={catalogSearchInputRef}
                  type="search"
                  aria-label="Search library catalog"
                  aria-keyshortcuts="/"
                  placeholder={searchPlaceholder}
                  value={bookSearch}
                  onChange={(event) => {
                    setBookSearch(event.target.value);
                    setBookPage(1);
                  }}
                  className="h-11 w-full rounded-xl border border-line bg-surface pr-12 pl-10 text-sm text-deep outline-none transition placeholder:text-muted/75 hover:border-mint-strong focus:border-forest focus:ring-4 focus:ring-mint sm:pr-20"
                />
                <div className="absolute top-1/2 right-1.5 flex -translate-y-1/2 items-center gap-1.5 sm:right-2.5">
                  {bookSearch ? (
                    <button
                      type="button"
                      aria-label="Clear search query"
                      onClick={() => {
                        setBookSearch("");
                        setDebouncedBookSearch("");
                        setBookPage(1);
                        catalogSearchInputRef.current?.focus();
                      }}
                      className="grid size-10 place-items-center rounded-lg text-muted transition-colors hover:bg-soft hover:text-deep focus-visible:ring-2 focus-visible:ring-forest focus-visible:outline-none sm:size-7"
                    >
                      <X aria-hidden="true" className="size-3.5" />
                    </button>
                  ) : (
                    <kbd
                      aria-hidden="true"
                      className="hidden sm:inline-flex h-6 min-w-6 items-center justify-center rounded-md border border-line bg-soft px-1.5 font-mono text-[11px] font-medium text-muted"
                    >
                      /
                    </kbd>
                  )}
                </div>
              </div>

              <div
                role="group"
                aria-label="Search field scope"
                className="inline-flex w-full shrink-0 flex-wrap items-center gap-1 rounded-xl bg-soft p-1 sm:w-auto"
              >
                {[
                  { id: "all", label: "All fields" },
                  { id: "title", label: "Title" },
                  { id: "author", label: "Author" },
                  { id: "isbn", label: "ISBN" },
                ].map((scope) => (
                  <button
                    key={scope.id}
                    type="button"
                    aria-pressed={bookSearchBy === scope.id}
                    onClick={() => {
                      setBookSearchBy(scope.id);
                      setBookPage(1);
                    }}
                    className={cn(
                      "min-h-10 flex-1 shrink-0 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors focus-visible:ring-2 focus-visible:ring-forest focus-visible:outline-none sm:min-h-9 sm:flex-initial",
                      bookSearchBy === scope.id
                        ? "bg-surface text-deep shadow-xs"
                        : "text-muted hover:text-deep",
                    )}
                  >
                    {scope.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <div className="grid flex-1 gap-3 sm:grid-cols-3">
                <label className="relative block">
                  <span className="sr-only">Filter by category</span>
                  <select
                    aria-label="Filter by category"
                    value={bookCategoryId}
                    onChange={(event) => {
                      setBookCategoryId(event.target.value);
                      setBookPage(1);
                    }}
                    className={selectClass}
                  >
                    <option value="">All categories</option>
                    {activeCategories.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.name}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="relative block">
                  <span className="sr-only">Filter by subject</span>
                  <select
                    aria-label="Filter by subject"
                    value={bookSubjectArea}
                    onChange={(event) => {
                      setBookSubjectArea(event.target.value);
                      setBookPage(1);
                    }}
                    className={selectClass}
                  >
                    <option value="">All subjects</option>
                    {subjectOptions.map((subject) => (
                      <option key={subject} value={subject}>
                        {subject}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="relative block">
                  <span className="sr-only">Sort catalog books</span>
                  <select
                    aria-label="Sort catalog books"
                    value={bookSort}
                    onChange={(event) => {
                      setBookSort(event.target.value);
                      setBookPage(1);
                    }}
                    className={selectClass}
                  >
                    <option value="title_asc">Sort: Title A–Z</option>
                    <option value="title_desc">Sort: Title Z–A</option>
                    <option value="author_asc">Sort: Author A–Z</option>
                    <option value="available_desc">Sort: Most available</option>
                    <option value="newest">Sort: Recently added</option>
                  </select>
                </label>
              </div>

              <div
                role="group"
                aria-label="Filter by availability"
                className="inline-flex w-full shrink-0 flex-wrap items-center gap-1 rounded-xl bg-soft p-1 lg:w-auto"
              >
                {[
                  { id: "all", label: "All books" },
                  { id: "available", label: "Available" },
                  { id: "out", label: "Checked out" },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={bookAvailability === opt.id}
                    onClick={() => {
                      setBookAvailability(opt.id);
                      setBookPage(1);
                    }}
                    className={cn(
                      "min-h-10 flex-1 shrink-0 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors focus-visible:ring-2 focus-visible:ring-forest focus-visible:outline-none sm:min-h-8 lg:flex-initial",
                      bookAvailability === opt.id
                        ? "bg-surface text-deep shadow-xs"
                        : "text-muted hover:text-deep",
                    )}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line-soft pb-3.5 text-xs text-muted">
              <p className="tabular-nums">
                {booksQuery.isLoading ? (
                  "Loading catalog…"
                ) : (
                  <>
                    <span className="font-semibold text-deep">
                      {`${numberFormatter.format(bookPagination?.total ?? books.length)} ${
                        (bookPagination?.total ?? books.length) === 1
                          ? "matching title"
                          : "matching titles"
                      }`}
                    </span>
                    {debouncedBookSearch.trim() ? (
                      <>
                        {" "}
                        ·{" "}
                        {bookSearchBy === "all"
                          ? "All fields"
                          : bookSearchBy === "isbn"
                            ? "ISBN"
                            : bookSearchBy === "title"
                              ? "Title"
                              : "Author"}
                        : “{debouncedBookSearch.trim()}”
                      </>
                    ) : null}
                    {selectedCategoryName ? ` · ${selectedCategoryName}` : ""}
                    {bookSubjectArea ? ` · ${bookSubjectArea}` : ""}
                    {bookAvailability === "available"
                      ? " · Available only"
                      : bookAvailability === "out"
                        ? " · All copies issued"
                        : ""}
                  </>
                )}
              </p>

              <div className="flex flex-wrap items-center gap-2">
                {hasActiveCatalogFilters ? (
                  <button
                    type="button"
                    onClick={resetCatalogFilters}
                    className="inline-flex min-h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-1 text-xs font-semibold text-forest transition-colors hover:bg-mint/60 focus-visible:ring-2 focus-visible:ring-forest focus-visible:outline-none sm:min-h-8 sm:px-2"
                  >
                    <RotateCcw aria-hidden="true" className="size-3" />
                    Clear filters
                  </button>
                ) : null}
                <button
                  type="button"
                  onClick={() => void handleExportBooksCsv()}
                  disabled={isExportingCsv || booksQuery.isLoading || books.length === 0}
                  className="inline-flex min-h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border border-line bg-surface px-3 text-xs font-semibold text-deep transition-colors hover:bg-soft focus-visible:ring-2 focus-visible:ring-forest focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-45 sm:min-h-8"
                >
                  <Download aria-hidden="true" className="size-3.5" />
                  {isExportingCsv ? "Exporting…" : "Export to CSV"}
                </button>
              </div>
            </div>
          </form>

          {booksQuery.isLoading ? (
            <TableSkeleton rows={5} />
          ) : booksQuery.isError ? (
            <div
              role="alert"
              className="flex flex-col items-start justify-between gap-4 rounded-xl border border-error-border bg-error-soft p-4 sm:flex-row sm:items-center"
            >
              <div className="flex items-center gap-3 text-sm text-error">
                <AlertCircle aria-hidden="true" className="size-5 shrink-0" />
                <span>
                  {booksQuery.error?.message || "Unable to load catalog."}
                </span>
              </div>
              <button
                type="button"
                onClick={() => void booksQuery.refetch()}
                className="min-h-11 w-full whitespace-nowrap rounded-xl border border-error-border bg-surface px-3.5 text-xs font-semibold text-error hover:bg-soft sm:min-h-9 sm:w-auto"
              >
                Retry
              </button>
            </div>
          ) : books.length === 0 ? (
            <div className="flex flex-col items-start justify-between gap-4 py-6 sm:flex-row sm:items-center">
              <div>
                <p className="text-sm font-semibold text-deep">
                  No books match your current search or filters
                </p>
                <p className="mt-1 text-xs text-muted">
                  Try searching by a partial title, author surname, or ISBN with
                  or without hyphens, or reset active filters.
                </p>
              </div>
              <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
                {hasActiveCatalogFilters ? (
                  <button
                    type="button"
                    onClick={resetCatalogFilters}
                    className="inline-flex min-h-11 w-full shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-line bg-surface px-4 text-xs font-semibold text-deep hover:bg-soft sm:min-h-10 sm:w-auto"
                  >
                    <RotateCcw aria-hidden="true" className="size-3.5" />
                    Reset search &amp; filters
                  </button>
                ) : null}
                {canManageLibrary ? (
                  <Link
                    to="/library/new"
                    className="inline-flex min-h-11 w-full shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-forest px-4 text-xs font-semibold text-on-forest hover:bg-forest-dark sm:min-h-10 sm:w-auto"
                  >
                    <BookPlus aria-hidden="true" className="size-4" />
                    Add book
                  </Link>
                ) : null}
              </div>
            </div>
          ) : (
            <>
              <div className="md:overflow-x-auto">
                <table className="w-full border-collapse text-left text-sm md:min-w-[680px]">
                  <thead className="hidden md:table-header-group">
                    <tr className="border-b border-line-soft text-xs font-semibold text-muted">
                      <th className="py-2.5 pr-4">Title &amp; details</th>
                      <th className="py-2.5 px-4">Category</th>
                      <th className="py-2.5 px-4">Shelf</th>
                      <th className="py-2.5 px-4 text-right">Copies</th>
                      <th className="py-2.5 pl-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line-soft">
                    {books.map((book) => (
                      <tr
                        key={book.id}
                        className="grid gap-3 py-4 transition-colors hover:bg-soft/70 md:table-row md:py-0"
                      >
                        <td className="block min-w-0 align-middle md:table-cell md:py-3.5 md:pr-4">
                          <button
                            type="button"
                            onClick={() => setViewingBook(book)}
                            className="cursor-pointer rounded-md text-left break-words font-semibold text-deep underline-offset-4 transition-colors hover:text-forest hover:underline focus-visible:ring-2 focus-visible:ring-forest focus-visible:outline-none"
                          >
                            {book.title}
                          </button>
                          <p className="mt-0.5 text-xs text-muted">
                            <span>{book.author}</span>
                            {book.isbn ? (
                              <>
                                <span aria-hidden="true"> · </span>
                                <span className="font-mono tabular-nums">
                                  ISBN {book.isbn}
                                </span>
                              </>
                            ) : null}
                            {book.gradeLevel ? (
                              <>
                                <span aria-hidden="true"> · </span>
                                <span>{book.gradeLevel}</span>
                              </>
                            ) : null}
                          </p>
                        </td>
                        <td className="block align-middle text-xs text-muted md:table-cell md:px-4 md:py-3.5">
                          <span className="mr-1.5 font-semibold text-muted/80 md:hidden">Category:</span>
                          {book.categoryName || book.subjectArea || "General"}
                        </td>
                        <td className="block align-middle text-xs font-medium text-deep md:table-cell md:px-4 md:py-3.5">
                          <span className="mr-1.5 font-semibold text-muted md:hidden">Shelf:</span>
                          {book.shelfLocation || "—"}
                        </td>
                        <td className="block align-middle tabular-nums md:table-cell md:px-4 md:py-3.5 md:text-right">
                          <span className="mr-1.5 text-xs font-semibold text-muted md:hidden">Available:</span>
                          <span
                            className={cn(
                              "font-semibold",
                              book.availableCopies > 0
                                ? "text-forest"
                                : "text-error",
                            )}
                          >
                            {book.availableCopies}
                          </span>
                          <span className="text-xs text-muted">
                            {" "}
                            / {book.totalCopies}
                          </span>
                        </td>
                        <td className="block align-middle md:table-cell md:py-3.5 md:pl-4 md:text-right">
                          <div className="flex flex-wrap items-center gap-2 md:inline-flex md:justify-end md:gap-1.5">
                            <button
                              type="button"
                              onClick={() => setInspectingBookId(book.id)}
                              className="min-h-11 flex-1 whitespace-nowrap rounded-lg border border-line bg-surface px-3 text-xs font-semibold text-deep transition-colors hover:bg-soft md:min-h-8 md:flex-initial md:px-2.5"
                            >
                              Copies
                            </button>
                            {canManageLibrary ? (
                              <>
                                <button
                                  type="button"
                                  disabled={book.availableCopies < 1}
                                  onClick={() => openIssueBookPage(book, null)}
                                  className="min-h-11 flex-1 whitespace-nowrap rounded-lg bg-mint px-3 text-xs font-semibold text-forest transition-colors hover:bg-mint-strong/60 disabled:cursor-not-allowed disabled:opacity-45 md:min-h-8 md:flex-initial md:px-2.5"
                                >
                                  Issue
                                </button>
                                <Link
                                  to={`/library/books/${book.id}/edit`}
                                  state={{ book }}
                                  aria-label={`Edit ${book.title}`}
                                  className="grid size-11 shrink-0 place-items-center rounded-lg border border-line text-muted transition-colors hover:bg-soft hover:text-deep focus-visible:ring-2 focus-visible:ring-forest focus-visible:outline-none md:size-8"
                                >
                                  <Pencil aria-hidden="true" className="size-3.5" />
                                </Link>
                              </>
                            ) : null}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {bookPagination && bookPagination.totalPages > 1 ? (
                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line-soft pt-4 text-xs text-muted tabular-nums">
                  <span>
                    Page {bookPagination.page} of {bookPagination.totalPages} ·{" "}
                    {numberFormatter.format(bookPagination.total)} titles
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={bookPage <= 1}
                      onClick={() => setBookPage((p) => Math.max(1, p - 1))}
                      className="grid size-11 place-items-center rounded-lg border border-line text-deep hover:bg-soft disabled:opacity-45 sm:size-8"
                    >
                      <ChevronLeft aria-hidden="true" className="size-4" />
                    </button>
                    <button
                      type="button"
                      disabled={bookPage >= bookPagination.totalPages}
                      onClick={() => setBookPage((p) => p + 1)}
                      className="grid size-11 place-items-center rounded-lg border border-line text-deep hover:bg-soft disabled:opacity-45 sm:size-8"
                    >
                      <ChevronRight aria-hidden="true" className="size-4" />
                    </button>
                  </div>
                </div>
              ) : null}
            </>
          )}
        </section>
      ) : null}

      {activeTab === "loans" ? (
        <section className="rounded-2xl border border-line bg-surface p-5 sm:p-6 space-y-5">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="grid flex-1 gap-3 sm:grid-cols-[1.5fr_1fr]">
              <InputField
                label="Search loans"
                icon={Search}
                placeholder="Book title, accession no., or borrower…"
                value={loanSearch}
                onChange={(event) => {
                  setLoanSearch(event.target.value);
                  setLoanPage(1);
                }}
              />
              {canManageLibrary ? (
                <select
                  aria-label="Filter by borrower type"
                  value={loanBorrowerType}
                  onChange={(event) => {
                    setLoanBorrowerType(event.target.value);
                    setLoanPage(1);
                  }}
                  className={selectClass}
                >
                  <option value="all">All borrowers</option>
                  <option value="STUDENT">Students</option>
                  <option value="TEACHER">Teachers</option>
                  <option value="STAFF">Staff</option>
                </select>
              ) : null}
            </div>

            <div
              role="group"
              aria-label="Filter loans by status"
              className="inline-flex w-full shrink-0 flex-wrap items-center gap-1 rounded-xl bg-soft p-1 lg:w-auto"
            >
              {[
                { id: "ACTIVE", label: "Active" },
                { id: "OVERDUE", label: "Overdue" },
                { id: "RETURNED", label: "Returned" },
                { id: "LOST", label: "Lost" },
                { id: "all", label: "All" },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  aria-pressed={loanStatus === opt.id}
                  onClick={() => {
                    setLoanStatus(opt.id);
                    setLoanPage(1);
                  }}
                  className={cn(
                    "min-h-10 flex-1 shrink-0 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors sm:min-h-8 lg:flex-initial",
                    loanStatus === opt.id
                      ? "bg-surface text-deep shadow-xs"
                      : "text-muted hover:text-deep",
                  )}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {loansQuery.isLoading ? (
            <TableSkeleton rows={5} />
          ) : loansQuery.isError ? (
            <div
              role="alert"
              className="flex flex-col items-start justify-between gap-4 rounded-xl border border-error-border bg-error-soft p-4 sm:flex-row sm:items-center"
            >
              <span className="text-sm text-error">
                {loansQuery.error?.message || "Unable to load circulation records."}
              </span>
              <button
                type="button"
                onClick={() => void loansQuery.refetch()}
                className="min-h-11 w-full rounded-xl border border-error-border bg-surface px-3.5 text-xs font-semibold text-error sm:min-h-9 sm:w-auto"
              >
                Retry
              </button>
            </div>
          ) : loans.length === 0 ? (
            <div className="flex flex-col items-start justify-between gap-4 py-6 sm:flex-row sm:items-center">
              <div>
                <p className="text-sm font-semibold text-deep">
                  No loan records in this view
                </p>
                <p className="mt-1 text-xs text-muted">
                  Checked-out books, overdue items, and return history will
                  appear here.
                </p>
              </div>
              {canManageLibrary ? (
                <Link
                  to="/library/issue"
                  className="inline-flex min-h-11 w-full items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-forest px-4 text-xs font-semibold text-on-forest hover:bg-forest-dark sm:min-h-10 sm:w-auto"
                >
                  <UserCheck aria-hidden="true" className="size-4" />
                  Issue a book
                </Link>
              ) : null}
            </div>
          ) : (
            <>
              <div className="md:overflow-x-auto">
                <table className="w-full border-collapse text-left text-sm md:min-w-[740px]">
                  <thead className="hidden md:table-header-group">
                    <tr className="border-b border-line-soft text-xs font-semibold text-muted">
                      <th className="py-2.5 pr-4">Book &amp; copy</th>
                      <th className="py-2.5 px-4">Borrower</th>
                      <th className="py-2.5 px-4">Due date</th>
                      <th className="py-2.5 px-4">Status</th>
                      <th className="py-2.5 px-4 text-right">Fine</th>
                      {canManageLibrary ? (
                        <th className="py-2.5 pl-4 text-right">Actions</th>
                      ) : null}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line-soft">
                    {loans.map((loan) => {
                      const isOpen =
                        loan.status === "ISSUED" || loan.status === "OVERDUE";
                      const fineValue = isOpen
                        ? loan.estimatedFine
                        : loan.fineAmount;

                      return (
                        <tr
                          key={loan.id}
                          className="grid gap-3 py-4 transition-colors hover:bg-soft/70 md:table-row md:py-0"
                        >
                          <td className="block min-w-0 align-middle md:table-cell md:py-3.5 md:pr-4">
                            {loan.bookId ? (
                              <button
                                type="button"
                                onClick={() =>
                                  setViewingBook({
                                    id: loan.bookId,
                                    title: loan.bookTitle,
                                    author: loan.bookAuthor,
                                  })
                                }
                                className="cursor-pointer rounded-md text-left break-words font-semibold text-deep underline-offset-4 transition-colors hover:text-forest hover:underline focus-visible:ring-2 focus-visible:ring-forest focus-visible:outline-none"
                              >
                                {loan.bookTitle}
                              </button>
                            ) : (
                              <p className="break-words font-semibold text-deep">
                                {loan.bookTitle}
                              </p>
                            )}
                            <p className="mt-0.5 text-xs text-muted">
                              <span className="font-mono tabular-nums">
                                {loan.accessionNumber}
                              </span>
                              <span aria-hidden="true"> · </span>
                              <span>{loan.bookAuthor}</span>
                            </p>
                          </td>
                          <td className="block align-middle md:table-cell md:px-4 md:py-3.5">
                            <p className="font-medium text-deep">
                              {loan.borrowerName}
                            </p>
                            <p className="mt-0.5 text-xs text-muted">
                              {loan.borrowerType.toLowerCase()} ·{" "}
                              {loan.borrowerIdentifier}
                            </p>
                          </td>
                          <td className="block align-middle text-xs tabular-nums text-deep md:table-cell md:px-4 md:py-3.5">
                            <span className="mr-1.5 font-semibold text-muted md:hidden">Due:</span>
                            {formatDate(loan.dueDate)}
                          </td>
                          <td className="block align-middle text-xs font-semibold md:table-cell md:px-4 md:py-3.5">
                            <span className="mr-1.5 font-semibold text-muted md:hidden">Status:</span>
                            {loan.status === "OVERDUE" ? (
                              <span className="text-error tabular-nums">
                                Overdue ({loan.daysOverdue}d)
                              </span>
                            ) : loan.status === "ISSUED" ? (
                              <span className="text-forest">Issued</span>
                            ) : loan.status === "LOST" ? (
                              <span className="text-error">Lost</span>
                            ) : (
                              <span className="text-muted">Returned</span>
                            )}
                          </td>
                          <td className="block align-middle text-xs tabular-nums md:table-cell md:px-4 md:py-3.5 md:text-right">
                            <span className="mr-1.5 font-semibold text-muted md:hidden">Fine:</span>
                            {fineValue > 0 ? (
                              <span
                                className={
                                  loan.finePaid ? "text-muted" : "font-semibold text-error"
                                }
                              >
                                KSh {numberFormatter.format(fineValue)}
                                {loan.finePaid ? " · Paid" : ""}
                              </span>
                            ) : (
                              <span className="text-muted">—</span>
                            )}
                          </td>
                          {canManageLibrary ? (
                            <td className="block align-middle md:table-cell md:py-3.5 md:pl-4 md:text-right">
                              <div className="flex flex-wrap items-center gap-2 md:inline-flex md:justify-end md:gap-1.5">
                                {isOpen ? (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() => setRenewingLoan(loan)}
                                      className="inline-flex min-h-11 flex-1 items-center justify-center gap-1 whitespace-nowrap rounded-lg border border-line bg-surface px-3 text-xs font-semibold text-deep hover:bg-soft md:min-h-8 md:flex-initial md:px-2.5"
                                    >
                                      <RotateCcw
                                        aria-hidden="true"
                                        className="size-3"
                                      />
                                      Renew
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setReturningLoan(loan)}
                                      className="inline-flex min-h-11 flex-1 items-center justify-center gap-1 whitespace-nowrap rounded-lg bg-forest px-3 text-xs font-semibold text-on-forest hover:bg-forest-dark md:min-h-8 md:flex-initial md:px-2.5"
                                    >
                                      <Check aria-hidden="true" className="size-3" />
                                      Return
                                    </button>
                                  </>
                                ) : loan.fineAmount > 0 && !loan.finePaid ? (
                                  <button
                                    type="button"
                                    disabled={markFinePaidMutation.isPending}
                                    onClick={() =>
                                      markFinePaidMutation.mutate(loan.id)
                                    }
                                    className="min-h-11 w-full whitespace-nowrap rounded-lg bg-mint px-3 text-xs font-semibold text-forest hover:bg-mint-strong/60 md:min-h-8 md:w-auto md:px-2.5"
                                  >
                                    Mark fine paid
                                  </button>
                                ) : (
                                  <span className="text-xs text-muted">
                                    Closed
                                  </span>
                                )}
                              </div>
                            </td>
                          ) : null}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {loanPagination && loanPagination.totalPages > 1 ? (
                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line-soft pt-4 text-xs text-muted tabular-nums">
                  <span>
                    Page {loanPagination.page} of {loanPagination.totalPages} ·{" "}
                    {numberFormatter.format(loanPagination.total)} loans
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={loanPage <= 1}
                      onClick={() => setLoanPage((p) => Math.max(1, p - 1))}
                      className="grid size-11 place-items-center rounded-lg border border-line text-deep hover:bg-soft disabled:opacity-45 sm:size-8"
                    >
                      <ChevronLeft aria-hidden="true" className="size-4" />
                    </button>
                    <button
                      type="button"
                      disabled={loanPage >= loanPagination.totalPages}
                      onClick={() => setLoanPage((p) => p + 1)}
                      className="grid size-11 place-items-center rounded-lg border border-line text-deep hover:bg-soft disabled:opacity-45 sm:size-8"
                    >
                      <ChevronRight aria-hidden="true" className="size-4" />
                    </button>
                  </div>
                </div>
              ) : null}
            </>
          )}
        </section>
      ) : null}

      {activeTab === "categories" && canManageLibrary ? (
        <section className="grid gap-6 lg:grid-cols-[0.9fr_1.1fr]">
          <form
            className="rounded-2xl border border-line bg-surface p-5 sm:p-6 space-y-4 self-start"
            onSubmit={(event) => {
              event.preventDefault();
              if (newCategoryName.trim().length >= 2) {
                createCategoryMutation.mutate();
              }
            }}
          >
            <div>
              <h2 className="text-base font-semibold text-deep">
                New book category
              </h2>
              <p className="mt-1 text-xs text-muted">
                Organize holdings by subject, reading level, or section.
              </p>
            </div>
            <InputField
              label="Category name"
              icon={Tag}
              placeholder="e.g. Science & Reference"
              value={newCategoryName}
              onChange={(event) => setNewCategoryName(event.target.value)}
              required
              minLength={2}
              maxLength={80}
            />
            <InputField
              label="Short code (optional)"
              placeholder="e.g. SCI"
              value={newCategoryCode}
              onChange={(event) => setNewCategoryCode(event.target.value)}
              maxLength={20}
            />
            <InputField
              label="Description (optional)"
              value={newCategoryDescription}
              onChange={(event) => setNewCategoryDescription(event.target.value)}
              maxLength={300}
            />
            <button
              type="submit"
              disabled={
                createCategoryMutation.isPending ||
                newCategoryName.trim().length < 2
              }
              className="inline-flex min-h-11 w-full items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-forest px-4 text-sm font-semibold text-on-forest transition-colors hover:bg-forest-dark disabled:opacity-50 sm:min-h-10"
            >
              <FolderPlus aria-hidden="true" className="size-4" />
              {createCategoryMutation.isPending
                ? "Creating…"
                : "Create category"}
            </button>
          </form>

          <div className="rounded-2xl border border-line bg-surface p-5 sm:p-6">
            <h2 className="text-base font-semibold text-deep">
              Catalog categories
            </h2>
            <p className="mt-1 text-xs text-muted">
              Active and archived shelf classifications for this school.
            </p>
            {categoriesQuery.isLoading ? (
              <div className="mt-4">
                <TableSkeleton rows={3} />
              </div>
            ) : categories.length === 0 ? (
              <p className="mt-4 text-sm text-muted">
                No categories created yet. Add your first category using the
                form.
              </p>
            ) : (
              <ul className="mt-4 divide-y divide-line-soft">
                {categories.map((cat) => (
                  <li
                    key={cat.id}
                    className="flex flex-col gap-3 py-3.5 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-deep">
                        {cat.name}
                        {cat.code ? (
                          <span className="ml-2 font-mono text-xs font-normal text-muted">
                            {cat.code}
                          </span>
                        ) : null}
                      </p>
                      <p className="mt-0.5 text-xs text-muted tabular-nums">
                        {cat.bookCount ?? 0}{" "}
                        {(cat.bookCount ?? 0) === 1 ? "title" : "titles"}
                        {cat.description ? ` · ${cat.description}` : ""}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={toggleCategoryMutation.isPending}
                      onClick={() =>
                        toggleCategoryMutation.mutate({
                          id: cat.id,
                          isActive: !cat.isActive,
                        })
                      }
                      className="min-h-11 w-full shrink-0 whitespace-nowrap rounded-lg border border-line bg-surface px-3 text-xs font-semibold text-deep hover:bg-soft sm:min-h-8 sm:w-auto"
                    >
                      {cat.isActive ? "Archive" : "Restore"}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      ) : null}

      {viewingBook ? (
        <BookDetailsModal
          initialBook={viewingBook}
          schoolId={schoolId}
          canManage={canManageLibrary}
          onClose={() => setViewingBook(null)}
          onEdit={(book) => {
            setViewingBook(null);
            navigate(`/library/books/${book.id}/edit`, { state: { book } });
          }}
          onManageCopies={(bookId) => {
            setViewingBook(null);
            setInspectingBookId(bookId);
          }}
          onQuickIssue={(book, copy) => {
            setViewingBook(null);
            openIssueBookPage(book, copy);
          }}
        />
      ) : null}

      {inspectingBookId ? (
        <BookCopiesModal
          bookId={inspectingBookId}
          schoolId={schoolId}
          canManage={canManageLibrary}
          onClose={() => setInspectingBookId(null)}
          onQuickIssue={(book, copy) => {
            setInspectingBookId(null);
            openIssueBookPage(book, copy);
          }}
        />
      ) : null}

      {returningLoan ? (
        <ReturnLoanModal
          loan={returningLoan}
          schoolId={schoolId}
          onClose={() => setReturningLoan(null)}
        />
      ) : null}

      {renewingLoan ? (
        <RenewLoanModal
          loan={renewingLoan}
          schoolId={schoolId}
          todayIso={todayIso}
          onClose={() => setRenewingLoan(null)}
        />
      ) : null}
    </PageContainer>
  );
}
