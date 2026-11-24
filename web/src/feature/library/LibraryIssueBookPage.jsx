import { useEffect, useId, useMemo, useRef, useState } from "react";
import {
  Link,
  useLocation,
  useNavigate,
  useSearchParams,
} from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Check, Search } from "lucide-react";
import { PageContainer } from "../../components/layout/PageContainer.jsx";
import { DatePicker } from "../../components/ui/DatePicker.jsx";
import { cn } from "../../lib/cn.js";
import {
  getLibraryBook,
  issueLibraryLoan,
  listLibraryBooks,
  listLibraryBorrowers,
} from "../../lib/libraryApi.js";
import { notifyError, notifySuccess } from "../../lib/notifications.js";
import { useAuth } from "../../lib/useAuth.js";

const controlClass =
  "h-11 w-full rounded-xl border bg-surface px-3.5 text-sm text-deep outline-none transition placeholder:text-muted/65 sm:h-10";
const textareaClass =
  "w-full rounded-xl border bg-surface px-3.5 py-2.5 text-sm text-deep outline-none transition placeholder:text-muted/65";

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

function daysBetweenIso(startIso, endIso) {
  if (!startIso || !endIso) return null;
  const startMs = Date.parse(`${startIso}T00:00:00.000Z`);
  const endMs = Date.parse(`${endIso}T00:00:00.000Z`);
  if (Number.isNaN(startMs) || Number.isNaN(endMs)) return null;
  return Math.round((endMs - startMs) / 86_400_000);
}

function IssueField({
  id,
  label,
  required = false,
  labelRight = null,
  error = "",
  hint = "",
  className = "",
  children,
}) {
  return (
    <div className={cn("space-y-1.5", className)}>
      <div className="flex items-baseline justify-between gap-2">
        <label htmlFor={id} className="text-xs font-semibold text-deep">
          {label}
          {required ? (
            <span aria-hidden="true" className="ml-0.5 text-error">
              *
            </span>
          ) : null}
        </label>
        {labelRight ? (
          <span className="text-[11px] font-medium text-muted tabular-nums">
            {labelRight}
          </span>
        ) : null}
      </div>
      {children}
      {error ? (
        <p id={`${id}-error`} role="alert" className="text-xs font-medium text-error">
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="text-xs text-muted">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

const BORROWER_ROLES = [
  { id: "STUDENT", label: "Student" },
  { id: "TEACHER", label: "Teacher" },
  { id: "STAFF", label: "Staff" },
];

const LOAN_PRESET_DAYS = [7, 14, 30];

export function LibraryIssueBookPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const queryClient = useQueryClient();
  const user = useAuth((state) => state.user);

  const isSuperAdmin = user?.role === "SUPER_ADMIN" && !user.isImpersonated;
  const schoolId = isSuperAdmin
    ? window.sessionStorage.getItem("schoolSmisSupportSchoolId") || ""
    : user?.schoolId || "";
  const branchId = isSuperAdmin
    ? window.sessionStorage.getItem("schoolSmisSupportBranchId") || "all"
    : user?.role === "BRANCH_ADMIN"
      ? user?.branchId
      : "all";

  const seededBook = location.state?.book || null;
  const seededCopy = location.state?.copy || null;
  const initialBookId =
    seededBook?.id || searchParams.get("bookId") || "";
  const initialCopyId =
    seededCopy?.id || searchParams.get("copyId") || "";

  const [todayIso] = useState(() => new Date().toISOString().slice(0, 10));
  const [bookSearch, setBookSearch] = useState("");
  const [bookId, setBookId] = useState(initialBookId);
  const [copyId, setCopyId] = useState(initialCopyId);
  const [borrowerType, setBorrowerType] = useState("STUDENT");
  const [borrowerSearch, setBorrowerSearch] = useState("");
  const [borrowerId, setBorrowerId] = useState("");
  const [dueDate, setDueDate] = useState(() => addDaysIso(todayIso, 14));
  const [notes, setNotes] = useState("");
  const [issueAnother, setIssueAnother] = useState(false);
  const [touched, setTouched] = useState({});
  const [submitAttempted, setSubmitAttempted] = useState(false);

  const formId = useId();
  const baseId = useId();
  const bookSelectRef = useRef(null);
  const borrowerSelectRef = useRef(null);

  const booksQuery = useQuery({
    queryKey: ["library", "issue-books", schoolId, branchId],
    queryFn: ({ signal }) =>
      listLibraryBooks(
        {
          schoolId,
          branchId,
          page: 1,
          pageSize: 100,
          availability: "available",
          sort: "title_asc",
        },
        { signal },
      ),
    enabled: Boolean(schoolId),
  });

  const bookDetailQuery = useQuery({
    queryKey: ["library", "book", schoolId, bookId],
    queryFn: ({ signal }) => getLibraryBook(bookId, { schoolId, signal }),
    enabled: Boolean(schoolId && bookId),
  });

  const borrowersQuery = useQuery({
    queryKey: ["library", "borrowers", schoolId, borrowerType, borrowerSearch],
    queryFn: ({ signal }) =>
      listLibraryBorrowers(
        { schoolId, type: borrowerType, search: borrowerSearch, limit: 40 },
        { signal },
      ),
    enabled: Boolean(schoolId),
  });

  const availableBooks = useMemo(() => {
    const items = booksQuery.data?.items || [];
    if (seededBook && !items.some((item) => item.id === seededBook.id)) {
      return [seededBook, ...items];
    }
    return items;
  }, [booksQuery.data?.items, seededBook]);

  const filteredBooks = useMemo(() => {
    const q = bookSearch.trim().toLowerCase();
    if (!q) return availableBooks;
    return availableBooks.filter((item) => {
      if (item.id === bookId) return true;
      return `${item.title} ${item.author} ${item.isbn || ""} ${item.shelfLocation || ""}`
        .toLowerCase()
        .includes(q);
    });
  }, [availableBooks, bookSearch, bookId]);

  const selectedBook = useMemo(() => {
    if (bookDetailQuery.data && bookDetailQuery.data.id === bookId) {
      return bookDetailQuery.data;
    }
    return (
      availableBooks.find((item) => item.id === bookId) ||
      (seededBook?.id === bookId ? seededBook : null)
    );
  }, [availableBooks, bookDetailQuery.data, bookId, seededBook]);

  const availableCopies = useMemo(() => {
    const copies = (bookDetailQuery.data?.copies || []).filter(
      (copy) => copy.status === "AVAILABLE",
    );
    if (
      seededCopy &&
      seededBook?.id === bookId &&
      !copies.some((copy) => copy.id === seededCopy.id)
    ) {
      return [seededCopy, ...copies];
    }
    return copies;
  }, [bookDetailQuery.data?.copies, bookId, seededBook?.id, seededCopy]);

  const selectedCopy = useMemo(
    () => availableCopies.find((copy) => copy.id === copyId) || null,
    [availableCopies, copyId],
  );

  const borrowers = useMemo(
    () => borrowersQuery.data?.borrowers || [],
    [borrowersQuery.data?.borrowers],
  );
  const selectedBorrower = useMemo(
    () => borrowers.find((person) => person.id === borrowerId) || null,
    [borrowers, borrowerId],
  );

  useEffect(() => {
    if (!initialBookId) {
      bookSelectRef.current?.focus();
    } else {
      borrowerSelectRef.current?.focus();
    }
  }, [initialBookId]);

  const errors = useMemo(() => {
    const next = {};
    if (!bookId) next.bookId = "Select an available book to issue.";
    if (!borrowerId) next.borrowerId = "Select a borrower.";
    if (!dueDate) next.dueDate = "Choose a return due date.";
    else if (dueDate < todayIso) {
      next.dueDate = "Due date cannot be earlier than today.";
    }
    return next;
  }, [bookId, borrowerId, dueDate, todayIso]);

  const visibleError = (field) =>
    submitAttempted || touched[field] ? errors[field] || "" : "";

  const resetForNextIssue = () => {
    setBookId("");
    setCopyId("");
    setBorrowerId("");
    setNotes("");
    setTouched({});
    setSubmitAttempted(false);
    window.requestAnimationFrame(() => {
      bookSelectRef.current?.focus();
    });
  };

  const issueMutation = useMutation({
    mutationFn: () =>
      issueLibraryLoan(
        {
          bookId,
          ...(copyId ? { copyId } : {}),
          borrowerType,
          borrowerId,
          dueDate,
          notes: notes.trim() || undefined,
        },
        { schoolId },
      ),
    onSuccess: async (loan) => {
      notifySuccess(
        `Issued copy ${loan?.accessionNumber || ""} successfully.`,
      );
      await queryClient.invalidateQueries({ queryKey: ["library"] });
      if (issueAnother) {
        resetForNextIssue();
      } else {
        navigate("/library");
      }
    },
    onError: notifyError,
  });

  const handleSubmit = (event) => {
    event.preventDefault();
    setSubmitAttempted(true);

    if (Object.keys(errors).length > 0) {
      if (errors.bookId) bookSelectRef.current?.focus();
      else if (errors.borrowerId) borrowerSelectRef.current?.focus();
      return;
    }

    issueMutation.mutate();
  };

  const fieldRingClass = (hasError) =>
    hasError
      ? "border-error-border focus:border-error focus:ring-4 focus:ring-error-soft"
      : "border-line hover:border-mint-strong focus:border-forest focus:ring-4 focus:ring-mint";

  const activeDurationDays = daysBetweenIso(todayIso, dueDate);

  if (!schoolId) {
    return (
      <PageContainer width="wide" className="space-y-4 pb-10">
        <section className="rounded-2xl border border-line bg-surface p-6">
          <h1 className="text-xl font-semibold text-deep">Issue library book</h1>
          <p className="mt-2 text-sm text-muted">
            Select a school from the workspace bar to issue library books.
          </p>
          <Link
            to="/library"
            className="mt-4 inline-flex min-h-10 items-center gap-2 rounded-xl border border-line bg-surface px-4 text-xs font-semibold text-deep hover:bg-soft"
          >
            <ArrowLeft aria-hidden="true" className="size-3.5" />
            Back to catalog
          </Link>
        </section>
      </PageContainer>
    );
  }

  return (
    <PageContainer width="wide" className="space-y-5 pb-10">
      <header className="relative overflow-hidden rounded-2xl bg-sidebar px-5 py-4 text-white shadow-[0_16px_40px_-28px_rgba(13,47,34,0.75)] sm:px-6">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-60"
          style={{
            background:
              "radial-gradient(circle at 88% 12%, rgba(102,190,137,0.3), transparent 36%), radial-gradient(circle at 6% 100%, rgba(232,244,238,0.08), transparent 40%)",
          }}
        />
        <div className="relative flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">
              Issue library book
            </h1>
            <p className="mt-0.5 text-xs leading-5 text-white/75 sm:text-sm">
              Assign an available copy to a student, teacher, or staff member.
            </p>
          </div>
          <Link
            to="/library"
            className="inline-flex min-h-10 w-fit shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border border-white/20 bg-white/10 px-3.5 text-xs font-semibold text-white transition-colors hover:bg-white/20 focus-visible:ring-2 focus-visible:ring-mint-strong focus-visible:outline-none"
          >
            <ArrowLeft aria-hidden="true" className="size-3.5" />
            Back to catalog
          </Link>
        </div>
      </header>

      <div className="grid items-start gap-6 lg:grid-cols-12">
        <section className="rounded-2xl border border-line bg-surface p-5 sm:p-7 lg:col-span-8">
          <form
            id={formId}
            noValidate
            className="space-y-6"
            onSubmit={handleSubmit}
          >
            <div className="space-y-4">
              <div>
                <h2 className="text-sm font-semibold text-deep">
                  Book &amp; copy selection
                </h2>
                <p className="mt-0.5 text-xs text-muted">
                  Choose an available title and optionally specify a physical shelf copy.
                </p>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <IssueField
                  id={`${baseId}-book-search`}
                  label="Filter available books"
                  className="sm:col-span-2"
                >
                  <div className="relative">
                    <Search
                      aria-hidden="true"
                      className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted"
                    />
                    <input
                      id={`${baseId}-book-search`}
                      type="search"
                      value={bookSearch}
                      onChange={(event) => setBookSearch(event.target.value)}
                      placeholder="Filter by title, author, ISBN, or shelf…"
                      className={cn(controlClass, "pl-10", fieldRingClass(false))}
                    />
                  </div>
                </IssueField>

                <IssueField
                  id={`${baseId}-book`}
                  label="Book title"
                  required
                  error={visibleError("bookId")}
                >
                  <select
                    ref={bookSelectRef}
                    id={`${baseId}-book`}
                    value={bookId}
                    onChange={(event) => {
                      setBookId(event.target.value);
                      setCopyId("");
                      setTouched((prev) => ({ ...prev, bookId: true }));
                    }}
                    onBlur={() =>
                      setTouched((prev) => ({ ...prev, bookId: true }))
                    }
                    required
                    aria-invalid={Boolean(visibleError("bookId"))}
                    aria-describedby={
                      visibleError("bookId") ? `${baseId}-book-error` : undefined
                    }
                    className={cn(
                      controlClass,
                      fieldRingClass(Boolean(visibleError("bookId"))),
                    )}
                  >
                    <option value="">
                      {booksQuery.isLoading
                        ? "Loading available books…"
                        : filteredBooks.length
                          ? "Select an available book…"
                          : "No matching available books"}
                    </option>
                    {filteredBooks.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.title} — {item.author} ({item.availableCopies}{" "}
                        available)
                      </option>
                    ))}
                  </select>
                </IssueField>

                <IssueField
                  id={`${baseId}-copy`}
                  label="Physical copy"
                  hint={
                    bookId
                      ? availableCopies.length > 0
                        ? `${availableCopies.length} ${
                            availableCopies.length === 1 ? "copy" : "copies"
                          } ready on shelf`
                        : bookDetailQuery.isLoading
                          ? "Checking copy inventory…"
                          : "Auto-assigns next available copy"
                      : "Select a book first to choose a specific accession number"
                  }
                >
                  <select
                    id={`${baseId}-copy`}
                    value={copyId}
                    disabled={!bookId}
                    onChange={(event) => setCopyId(event.target.value)}
                    aria-describedby={`${baseId}-copy-hint`}
                    className={cn(
                      controlClass,
                      "font-mono tabular-nums disabled:cursor-not-allowed disabled:opacity-60",
                      fieldRingClass(false),
                    )}
                  >
                    <option value="">Auto-assign next available copy</option>
                    {availableCopies.map((copy) => (
                      <option key={copy.id} value={copy.id}>
                        {copy.accessionNumber}
                        {copy.conditionNote ? ` · ${copy.conditionNote}` : ""}
                      </option>
                    ))}
                  </select>
                </IssueField>
              </div>
            </div>

            <div className="space-y-4 border-t border-line-soft pt-5">
              <div>
                <h2 className="text-sm font-semibold text-deep">Borrower</h2>
                <p className="mt-0.5 text-xs text-muted">
                  Select whether the copy is going to a student, teacher, or staff member.
                </p>
              </div>

              <div className="space-y-4">
                <div className="space-y-1.5">
                  <span className="block text-xs font-semibold text-deep">
                    Borrower role
                  </span>
                  <div
                    role="group"
                    aria-label="Borrower role"
                    className="inline-flex w-full items-center gap-1 rounded-xl bg-soft p-1 sm:w-auto"
                  >
                    {BORROWER_ROLES.map((role) => {
                      const active = borrowerType === role.id;
                      return (
                        <button
                          key={role.id}
                          type="button"
                          aria-pressed={active}
                          onClick={() => {
                            setBorrowerType(role.id);
                            setBorrowerId("");
                          }}
                          className={cn(
                            "min-h-10 flex-1 shrink-0 whitespace-nowrap rounded-lg px-4 py-1.5 text-xs font-semibold transition-colors focus-visible:ring-2 focus-visible:ring-forest focus-visible:outline-none sm:min-h-9 sm:flex-initial",
                            active
                              ? "bg-surface text-deep shadow-xs"
                              : "text-muted hover:text-deep",
                          )}
                        >
                          {role.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <IssueField
                    id={`${baseId}-borrower-search`}
                    label="Search borrower"
                  >
                    <div className="relative">
                      <Search
                        aria-hidden="true"
                        className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted"
                      />
                      <input
                        id={`${baseId}-borrower-search`}
                        type="search"
                        value={borrowerSearch}
                        onChange={(event) => setBorrowerSearch(event.target.value)}
                        placeholder="Name or admission / staff ID…"
                        className={cn(controlClass, "pl-10", fieldRingClass(false))}
                      />
                    </div>
                  </IssueField>

                  <IssueField
                    id={`${baseId}-borrower`}
                    label="Select borrower"
                    required
                    error={visibleError("borrowerId")}
                  >
                    <select
                      ref={borrowerSelectRef}
                      id={`${baseId}-borrower`}
                      value={borrowerId}
                      onChange={(event) => {
                        setBorrowerId(event.target.value);
                        setTouched((prev) => ({ ...prev, borrowerId: true }));
                      }}
                      onBlur={() =>
                        setTouched((prev) => ({ ...prev, borrowerId: true }))
                      }
                      required
                      aria-invalid={Boolean(visibleError("borrowerId"))}
                      aria-describedby={
                        visibleError("borrowerId")
                          ? `${baseId}-borrower-error`
                          : undefined
                      }
                      className={cn(
                        controlClass,
                        fieldRingClass(Boolean(visibleError("borrowerId"))),
                      )}
                    >
                      <option value="">
                        {borrowersQuery.isLoading
                          ? "Loading borrowers…"
                          : borrowers.length
                            ? "Select borrower…"
                            : "No matching borrowers"}
                      </option>
                      {borrowers.map((person) => (
                        <option key={person.id} value={person.id}>
                          {person.fullName} · {person.identifier}
                        </option>
                      ))}
                    </select>
                  </IssueField>
                </div>
              </div>
            </div>

            <div className="space-y-4 border-t border-line-soft pt-5">
              <div>
                <h2 className="text-sm font-semibold text-deep">
                  Loan schedule &amp; notes
                </h2>
                <p className="mt-0.5 text-xs text-muted">
                  Set the expected return date and add any checkout condition notes.
                </p>
              </div>

              <div className="grid gap-4 sm:grid-cols-2 sm:items-end">
                <DatePicker
                  label="Return due date"
                  name="libraryLoanDueDate"
                  value={dueDate}
                  minDate={todayIso}
                  error={visibleError("dueDate")}
                  onChange={(nextDate) => {
                    setDueDate(nextDate);
                    setTouched((prev) => ({ ...prev, dueDate: true }));
                  }}
                  required
                />

                <div className="space-y-1.5">
                  <span className="block text-xs font-semibold text-deep">
                    Quick loan duration
                  </span>
                  <div
                    role="group"
                    aria-label="Quick loan duration"
                    className="inline-flex w-full items-center gap-1 rounded-xl bg-soft p-1 sm:w-auto"
                  >
                    {LOAN_PRESET_DAYS.map((days) => {
                      const active = activeDurationDays === days;
                      return (
                        <button
                          key={days}
                          type="button"
                          aria-pressed={active}
                          onClick={() => {
                            setDueDate(addDaysIso(todayIso, days));
                            setTouched((prev) => ({ ...prev, dueDate: true }));
                          }}
                          className={cn(
                            "min-h-10 flex-1 shrink-0 whitespace-nowrap rounded-lg px-3.5 py-1.5 text-xs font-semibold tabular-nums transition-colors focus-visible:ring-2 focus-visible:ring-forest focus-visible:outline-none sm:min-h-8 sm:flex-initial",
                            active
                              ? "bg-surface text-deep shadow-xs"
                              : "text-muted hover:text-deep",
                          )}
                        >
                          {days} days
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              <IssueField
                id={`${baseId}-notes`}
                label="Checkout note"
                labelRight={`${notes.length} / 300`}
              >
                <textarea
                  id={`${baseId}-notes`}
                  rows={2}
                  maxLength={300}
                  className={cn(textareaClass, "resize-y", fieldRingClass(false))}
                  placeholder="Optional condition check, class assignment, or borrowing note…"
                  value={notes}
                  onChange={(event) => setNotes(event.target.value)}
                />
              </IssueField>
            </div>
          </form>
        </section>

        <aside className="space-y-5 rounded-2xl border border-line bg-surface p-5 sm:p-6 lg:sticky lg:top-6 lg:col-span-4">
          <div className="space-y-4">
            <div>
              <h2 className="text-sm font-semibold text-deep">
                Checkout summary
              </h2>
              <p className="mt-0.5 text-xs text-muted">
                Verify book, copy, borrower, and due date before confirming.
              </p>
            </div>

            <dl className="space-y-3 text-xs">
              <div>
                <dt className="font-medium text-muted">Book</dt>
                <dd className="mt-0.5 break-words text-sm font-semibold text-deep">
                  {selectedBook?.title || "No book selected"}
                </dd>
                {selectedBook?.author ? (
                  <dd className="mt-0.5 text-xs text-muted">
                    {selectedBook.author}
                    {selectedBook.shelfLocation
                      ? ` · ${selectedBook.shelfLocation}`
                      : ""}
                  </dd>
                ) : null}
              </div>

              <div className="border-t border-line-soft pt-3">
                <dt className="font-medium text-muted">Copy accession</dt>
                <dd className="mt-0.5 font-mono text-xs font-semibold text-deep tabular-nums">
                  {selectedCopy?.accessionNumber ||
                    (bookId ? "Next available copy" : "—")}
                </dd>
              </div>

              <div className="border-t border-line-soft pt-3">
                <dt className="font-medium text-muted">Borrower</dt>
                <dd className="mt-0.5 text-sm font-semibold text-deep">
                  {selectedBorrower?.fullName || "No borrower selected"}
                </dd>
                <dd className="mt-0.5 text-xs text-muted">
                  {selectedBorrower
                    ? `${selectedBorrower.identifier} · ${
                        borrowerType.charAt(0) +
                        borrowerType.slice(1).toLowerCase()
                      }`
                    : `${
                        borrowerType.charAt(0) +
                        borrowerType.slice(1).toLowerCase()
                      } role selected`}
                </dd>
              </div>

              <div className="border-t border-line-soft pt-3">
                <dt className="font-medium text-muted">Return due date</dt>
                <dd className="mt-0.5 text-sm font-semibold text-deep tabular-nums">
                  {dueDate ? formatDate(dueDate) : "Not set"}
                  {activeDurationDays !== null && activeDurationDays >= 0 ? (
                    <span className="ml-1.5 text-xs font-normal text-muted">
                      ({activeDurationDays}{" "}
                      {activeDurationDays === 1 ? "day" : "days"})
                    </span>
                  ) : null}
                </dd>
                {selectedBook?.dailyFineAmount !== undefined ? (
                  <dd className="mt-0.5 text-xs text-muted tabular-nums">
                    {Number(selectedBook.dailyFineAmount) > 0
                      ? `Overdue fine: KSh ${numberFormatter.format(Number(selectedBook.dailyFineAmount))}/day`
                      : "No daily overdue fine"}
                  </dd>
                ) : null}
              </div>
            </dl>
          </div>

          <div className="space-y-3 border-t border-line-soft pt-4">
            <label className="inline-flex min-h-9 cursor-pointer items-center gap-2 text-xs font-medium text-deep select-none">
              <input
                type="checkbox"
                checked={issueAnother}
                onChange={(event) => setIssueAnother(event.target.checked)}
                className="size-4 rounded border-line accent-forest focus-visible:ring-2 focus-visible:ring-forest"
              />
              Issue another book after checkout
            </label>

            <button
              type="submit"
              form={formId}
              disabled={issueMutation.isPending}
              className="inline-flex min-h-11 w-full items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-forest px-5 text-sm font-semibold text-on-forest transition-colors hover:bg-forest-dark focus-visible:ring-2 focus-visible:ring-forest focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-55 sm:min-h-10"
            >
              <Check aria-hidden="true" className="size-4" />
              {issueMutation.isPending ? "Issuing…" : "Confirm checkout"}
            </button>

            <Link
              to="/library"
              className="inline-flex min-h-11 w-full items-center justify-center whitespace-nowrap rounded-xl border border-line bg-surface px-4 text-sm font-semibold text-deep transition-colors hover:bg-soft focus-visible:ring-2 focus-visible:ring-forest focus-visible:outline-none sm:min-h-10"
            >
              Cancel
            </Link>
          </div>
        </aside>
      </div>
    </PageContainer>
  );
}
