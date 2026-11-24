import { useEffect, useId, useMemo, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertCircle, ArrowLeft, Check, Minus, Plus } from "lucide-react";
import { PageContainer } from "../../components/layout/PageContainer.jsx";
import { LoadingState } from "../../components/ui/LoadingState.jsx";
import { cn } from "../../lib/cn.js";
import {
  createLibraryBook,
  getLibraryBook,
  listLibraryBooks,
  listLibraryCategories,
  updateLibraryBook,
} from "../../lib/libraryApi.js";
import { notifyError, notifySuccess } from "../../lib/notifications.js";
import { useAuth } from "../../lib/useAuth.js";

const controlClass =
  "h-11 w-full rounded-xl border bg-surface px-3.5 text-sm text-deep outline-none transition placeholder:text-muted/65 sm:h-10";
const textareaClass =
  "w-full rounded-xl border bg-surface px-3.5 py-2.5 text-sm text-deep outline-none transition placeholder:text-muted/65";

const numberFormatter = new Intl.NumberFormat("en-US");

function sanitizeAccessionPrefix(rawPrefix) {
  const cleaned = String(rawPrefix || "LIB")
    .toUpperCase()
    .replace(/[^A-Z0-9-]/g, "")
    .slice(0, 18);
  return cleaned || "LIB";
}

function getBookFormErrors(values, isEditing) {
  const errors = {};
  if (!values.title.trim()) {
    errors.title = "Enter the book title.";
  }
  if (!values.author.trim()) {
    errors.author = "Enter the author's name.";
  }
  if (values.publicationYear.trim() !== "") {
    const year = Number(values.publicationYear);
    if (!Number.isInteger(year) || year < 1450 || year > 2100) {
      errors.publicationYear = "Enter a valid year between 1450 and 2100.";
    }
  }
  if (values.dailyFineAmount.trim() !== "") {
    const fine = Number(values.dailyFineAmount);
    if (Number.isNaN(fine) || fine < 0 || fine > 10000) {
      errors.dailyFineAmount = "Enter a fine between 0 and 10,000 KSh.";
    }
  }
  if (!isEditing) {
    const copies = Number(values.initialCopies);
    if (!Number.isInteger(copies) || copies < 1 || copies > 100) {
      errors.initialCopies = "Enter between 1 and 100 initial copies.";
    }
  }
  return errors;
}

function createInitialValues(book) {
  return {
    title: book?.title || "",
    subtitle: book?.subtitle || "",
    author: book?.author || "",
    isbn: book?.isbn || "",
    categoryId: book?.categoryId || "",
    publisher: book?.publisher || "",
    publicationYear: book?.publicationYear ? String(book.publicationYear) : "",
    edition: book?.edition || "",
    subjectArea: book?.subjectArea || "",
    gradeLevel: book?.gradeLevel || "",
    shelfLocation: book?.shelfLocation || "",
    dailyFineAmount:
      book?.dailyFineAmount !== undefined ? String(book.dailyFineAmount) : "20",
    initialCopies: "1",
    accessionPrefix: "LIB",
    description: book?.description || "",
  };
}

function BookField({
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

export function LibraryBookFormPage() {
  const { bookId } = useParams();
  const isEditing = Boolean(bookId);
  const location = useLocation();
  const navigate = useNavigate();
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

  const categoriesQuery = useQuery({
    queryKey: ["library", "categories", schoolId],
    queryFn: ({ signal }) =>
      listLibraryCategories({
        schoolId,
        includeInactive: false,
        signal,
      }),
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

  const bookQuery = useQuery({
    queryKey: ["library", "book", schoolId, bookId],
    queryFn: ({ signal }) => getLibraryBook(bookId, { schoolId, signal }),
    enabled: Boolean(isEditing && bookId && schoolId),
  });

  const loadedBook = bookQuery.data || seededBook;
  const categories = useMemo(
    () => (categoriesQuery.data?.categories || []).filter((c) => c.isActive),
    [categoriesQuery.data?.categories],
  );

  const subjectSuggestions = useMemo(() => {
    const set = new Set();
    for (const item of catalogSubjectsQuery.data?.items || []) {
      if (item.subjectArea?.trim()) set.add(item.subjectArea.trim());
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [catalogSubjectsQuery.data?.items]);

  const formId = useId();
  const baseId = useId();
  const titleInputRef = useRef(null);
  const authorInputRef = useRef(null);
  const yearInputRef = useRef(null);
  const fineInputRef = useRef(null);
  const copiesInputRef = useRef(null);
  const dirtyRef = useRef(false);
  const hydratedBookIdRef = useRef(null);

  const [values, setValues] = useState(() => createInitialValues(seededBook));
  const [touched, setTouched] = useState({});
  const [submitAttempted, setSubmitAttempted] = useState(false);
  const [addAnother, setAddAnother] = useState(false);

  useEffect(() => {
    if (!isEditing) {
      titleInputRef.current?.focus();
    }
  }, [isEditing]);

  useEffect(() => {
    if (
      isEditing &&
      bookQuery.data &&
      !dirtyRef.current &&
      hydratedBookIdRef.current !== bookQuery.data.id
    ) {
      hydratedBookIdRef.current = bookQuery.data.id;
      setValues(createInitialValues(bookQuery.data));
    }
  }, [isEditing, bookQuery.data]);

  const errors = useMemo(
    () => getBookFormErrors(values, isEditing),
    [values, isEditing],
  );

  const visibleError = (field) =>
    submitAttempted || touched[field] ? errors[field] || "" : "";

  const setField = (field) => (event) => {
    dirtyRef.current = true;
    const nextValue = event.target.value;
    setValues((prev) => ({ ...prev, [field]: nextValue }));
  };

  const markTouched = (field) => () => {
    setTouched((prev) => (prev[field] ? prev : { ...prev, [field]: true }));
  };

  const adjustCopies = (delta) => {
    dirtyRef.current = true;
    setTouched((prev) => (prev.initialCopies ? prev : { ...prev, initialCopies: true }));
    setValues((prev) => {
      const current = Number.parseInt(prev.initialCopies, 10);
      const safeCurrent = Number.isNaN(current) ? 1 : current;
      const next = Math.min(100, Math.max(1, safeCurrent + delta));
      return { ...prev, initialCopies: String(next) };
    });
  };

  const parsedCopyCount = useMemo(() => {
    const num = Number.parseInt(values.initialCopies, 10);
    if (Number.isNaN(num)) return 1;
    return Math.min(100, Math.max(1, num));
  }, [values.initialCopies]);

  const sanitizedPrefix = sanitizeAccessionPrefix(values.accessionPrefix);
  const firstCopyPreview = `${sanitizedPrefix}-01`;
  const lastCopyPreview = `${sanitizedPrefix}-${String(parsedCopyCount).padStart(2, "0")}`;

  const resetForNextBook = () => {
    dirtyRef.current = false;
    setValues((prev) => ({
      title: "",
      subtitle: "",
      author: "",
      isbn: "",
      categoryId: prev.categoryId,
      publisher: "",
      publicationYear: "",
      edition: "",
      subjectArea: prev.subjectArea,
      gradeLevel: prev.gradeLevel,
      shelfLocation: "",
      dailyFineAmount: prev.dailyFineAmount,
      initialCopies: "1",
      accessionPrefix: prev.accessionPrefix,
      description: "",
    }));
    setTouched({});
    setSubmitAttempted(false);
    window.requestAnimationFrame(() => {
      titleInputRef.current?.focus();
    });
  };

  const saveBookMutation = useMutation({
    mutationFn: ({ payload }) =>
      isEditing
        ? updateLibraryBook(bookId, payload, { schoolId })
        : createLibraryBook(payload, { schoolId }),
    onSuccess: async (_saved, variables) => {
      notifySuccess(
        isEditing
          ? "Book details updated."
          : "Book added to library catalog.",
      );
      await queryClient.invalidateQueries({ queryKey: ["library"] });
      if (!isEditing && variables?.keepOpen) {
        resetForNextBook();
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
      if (errors.title) titleInputRef.current?.focus();
      else if (errors.author) authorInputRef.current?.focus();
      else if (errors.publicationYear) yearInputRef.current?.focus();
      else if (errors.initialCopies) copiesInputRef.current?.focus();
      else if (errors.dailyFineAmount) fineInputRef.current?.focus();
      return;
    }

    const payload = {
      title: values.title.trim(),
      subtitle: values.subtitle.trim() || undefined,
      author: values.author.trim(),
      isbn: values.isbn.trim() || undefined,
      categoryId: values.categoryId || null,
      publisher: values.publisher.trim() || undefined,
      publicationYear: values.publicationYear.trim()
        ? Number(values.publicationYear)
        : undefined,
      edition: values.edition.trim() || undefined,
      subjectArea: values.subjectArea.trim() || undefined,
      gradeLevel: values.gradeLevel.trim() || undefined,
      shelfLocation: values.shelfLocation.trim() || undefined,
      dailyFineAmount: Number(values.dailyFineAmount || 0),
      description: values.description.trim() || undefined,
      ...(isEditing
        ? {}
        : {
            initialCopies: parsedCopyCount,
            accessionPrefix: sanitizedPrefix,
          }),
    };

    saveBookMutation.mutate({
      payload,
      keepOpen: !isEditing && addAnother,
    });
  };

  const fieldRingClass = (hasError) =>
    hasError
      ? "border-error-border focus:border-error focus:ring-4 focus:ring-error-soft"
      : "border-line hover:border-mint-strong focus:border-forest focus:ring-4 focus:ring-mint";

  const selectedCategoryName =
    categories.find((cat) => cat.id === values.categoryId)?.name ||
    loadedBook?.categoryName ||
    "Uncategorized";

  const previewMeta = [
    values.author.trim() || "Author name",
    selectedCategoryName,
    values.subjectArea.trim(),
    values.gradeLevel.trim(),
    values.shelfLocation.trim(),
  ].filter(Boolean);

  if (!schoolId) {
    return (
      <PageContainer width="wide" className="space-y-4 pb-10">
        <section className="rounded-2xl border border-line bg-surface p-6">
          <h1 className="text-xl font-semibold text-deep">
            {isEditing ? "Edit catalog book" : "Add book to library"}
          </h1>
          <p className="mt-2 text-sm text-muted">
            Select a school from the workspace bar to manage its library catalog.
          </p>
          <Link
            to="/library"
            className="mt-4 inline-flex min-h-10 items-center gap-2 rounded-xl border border-line bg-surface px-4 text-xs font-semibold text-deep hover:bg-soft"
          >
            <ArrowLeft aria-hidden="true" className="size-3.5" />
            Back to library catalog
          </Link>
        </section>
      </PageContainer>
    );
  }

  if (isEditing && bookQuery.isLoading && !seededBook) {
    return (
      <PageContainer width="wide" className="pb-10">
        <LoadingState label="Loading book details…" />
      </PageContainer>
    );
  }

  if (isEditing && bookQuery.isError && !loadedBook) {
    return (
      <PageContainer width="wide" className="space-y-4 pb-10">
        <section
          role="alert"
          className="flex flex-col items-start justify-between gap-4 rounded-2xl border border-error-border bg-error-soft p-6 sm:flex-row sm:items-center"
        >
          <div className="flex items-center gap-3 text-sm text-error">
            <AlertCircle aria-hidden="true" className="size-5 shrink-0" />
            <span>
              {bookQuery.error?.message || "Unable to load this library book."}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void bookQuery.refetch()}
              className="min-h-10 rounded-xl border border-error-border bg-surface px-4 text-xs font-semibold text-error hover:bg-soft"
            >
              Retry
            </button>
            <Link
              to="/library"
              className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-line bg-surface px-4 text-xs font-semibold text-deep hover:bg-soft"
            >
              Back to catalog
            </Link>
          </div>
        </section>
      </PageContainer>
    );
  }

  const subjectDatalistId = `${baseId}-subject-list`;
  const fineNumeric = Math.max(0, Number(values.dailyFineAmount || 0));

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
              {isEditing ? "Edit catalog book" : "Add book to library"}
            </h1>
            <p className="mt-0.5 text-xs leading-5 text-white/75 sm:text-sm">
              {isEditing
                ? "Update bibliographic details, shelf placement, and overdue fine rules."
                : "Register a book title and generate tracked physical copies for circulation."}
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
                <h2 className="text-sm font-semibold text-deep">Book identity</h2>
                <p className="mt-0.5 text-xs text-muted">
                  Primary bibliographic details shown across the catalog and loan records.
                </p>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <BookField
                  id={`${baseId}-title`}
                  label="Book title"
                  required
                  error={visibleError("title")}
                  className="sm:col-span-2"
                >
                  <input
                    ref={titleInputRef}
                    id={`${baseId}-title`}
                    type="text"
                    value={values.title}
                    onChange={setField("title")}
                    onBlur={markTouched("title")}
                    placeholder="e.g. Discovering Mathematics Grade 7"
                    maxLength={200}
                    required
                    aria-invalid={Boolean(visibleError("title"))}
                    aria-describedby={
                      visibleError("title") ? `${baseId}-title-error` : undefined
                    }
                    className={cn(
                      controlClass,
                      fieldRingClass(Boolean(visibleError("title"))),
                    )}
                  />
                </BookField>

                <BookField
                  id={`${baseId}-author`}
                  label="Author"
                  required
                  error={visibleError("author")}
                >
                  <input
                    ref={authorInputRef}
                    id={`${baseId}-author`}
                    type="text"
                    value={values.author}
                    onChange={setField("author")}
                    onBlur={markTouched("author")}
                    placeholder="e.g. Peter Njoroge"
                    maxLength={160}
                    required
                    aria-invalid={Boolean(visibleError("author"))}
                    aria-describedby={
                      visibleError("author") ? `${baseId}-author-error` : undefined
                    }
                    className={cn(
                      controlClass,
                      fieldRingClass(Boolean(visibleError("author"))),
                    )}
                  />
                </BookField>

                <BookField id={`${baseId}-subtitle`} label="Subtitle">
                  <input
                    id={`${baseId}-subtitle`}
                    type="text"
                    value={values.subtitle}
                    onChange={setField("subtitle")}
                    placeholder="e.g. Learner's Workbook"
                    maxLength={200}
                    className={cn(controlClass, fieldRingClass(false))}
                  />
                </BookField>

                <BookField
                  id={`${baseId}-isbn`}
                  label="ISBN"
                  hint="ISBN-10 or ISBN-13 (hyphens optional)"
                >
                  <input
                    id={`${baseId}-isbn`}
                    type="text"
                    value={values.isbn}
                    onChange={setField("isbn")}
                    placeholder="e.g. 978-9966-46-123-0"
                    maxLength={40}
                    aria-describedby={`${baseId}-isbn-hint`}
                    className={cn(
                      controlClass,
                      "font-mono tabular-nums",
                      fieldRingClass(false),
                    )}
                  />
                </BookField>

                <BookField id={`${baseId}-category`} label="Category">
                  <select
                    id={`${baseId}-category`}
                    className={cn(controlClass, fieldRingClass(false))}
                    value={values.categoryId}
                    onChange={setField("categoryId")}
                  >
                    <option value="">Uncategorized</option>
                    {categories.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.name}
                      </option>
                    ))}
                  </select>
                </BookField>
              </div>
            </div>

            <div className="space-y-4 border-t border-line-soft pt-5">
              <div>
                <h2 className="text-sm font-semibold text-deep">
                  Curriculum &amp; shelf placement
                </h2>
                <p className="mt-0.5 text-xs text-muted">
                  Helps students and staff filter by subject, grade, or shelf code.
                </p>
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <BookField id={`${baseId}-subject`} label="Subject area">
                  <input
                    id={`${baseId}-subject`}
                    type="text"
                    list={subjectSuggestions.length ? subjectDatalistId : undefined}
                    value={values.subjectArea}
                    onChange={setField("subjectArea")}
                    placeholder="e.g. Mathematics"
                    maxLength={100}
                    className={cn(controlClass, fieldRingClass(false))}
                  />
                  {subjectSuggestions.length ? (
                    <datalist id={subjectDatalistId}>
                      {subjectSuggestions.map((subject) => (
                        <option key={subject} value={subject} />
                      ))}
                    </datalist>
                  ) : null}
                </BookField>

                <BookField id={`${baseId}-grade`} label="Grade / class level">
                  <input
                    id={`${baseId}-grade`}
                    type="text"
                    value={values.gradeLevel}
                    onChange={setField("gradeLevel")}
                    placeholder="e.g. Grade 7"
                    maxLength={80}
                    className={cn(controlClass, fieldRingClass(false))}
                  />
                </BookField>

                <BookField id={`${baseId}-shelf`} label="Shelf location">
                  <input
                    id={`${baseId}-shelf`}
                    type="text"
                    value={values.shelfLocation}
                    onChange={setField("shelfLocation")}
                    placeholder="e.g. Shelf B-12"
                    maxLength={80}
                    className={cn(controlClass, fieldRingClass(false))}
                  />
                </BookField>
              </div>
            </div>

            <div className="space-y-4 border-t border-line-soft pt-5">
              <div>
                <h2 className="text-sm font-semibold text-deep">
                  Publishing details
                </h2>
                <p className="mt-0.5 text-xs text-muted">
                  Optional imprint and edition details for catalog verification.
                </p>
              </div>

              <div className="grid gap-4 sm:grid-cols-12">
                <BookField
                  id={`${baseId}-publisher`}
                  label="Publisher"
                  className="sm:col-span-6"
                >
                  <input
                    id={`${baseId}-publisher`}
                    type="text"
                    value={values.publisher}
                    onChange={setField("publisher")}
                    placeholder="e.g. Kenya Literature Bureau"
                    maxLength={140}
                    className={cn(controlClass, fieldRingClass(false))}
                  />
                </BookField>

                <BookField
                  id={`${baseId}-year`}
                  label="Publication year"
                  error={visibleError("publicationYear")}
                  className="sm:col-span-3"
                >
                  <input
                    ref={yearInputRef}
                    id={`${baseId}-year`}
                    type="number"
                    inputMode="numeric"
                    min={1450}
                    max={2100}
                    value={values.publicationYear}
                    onChange={setField("publicationYear")}
                    onBlur={markTouched("publicationYear")}
                    placeholder="2024"
                    aria-invalid={Boolean(visibleError("publicationYear"))}
                    aria-describedby={
                      visibleError("publicationYear")
                        ? `${baseId}-year-error`
                        : undefined
                    }
                    className={cn(
                      controlClass,
                      "tabular-nums",
                      fieldRingClass(Boolean(visibleError("publicationYear"))),
                    )}
                  />
                </BookField>

                <BookField
                  id={`${baseId}-edition`}
                  label="Edition"
                  className="sm:col-span-3"
                >
                  <input
                    id={`${baseId}-edition`}
                    type="text"
                    value={values.edition}
                    onChange={setField("edition")}
                    placeholder="e.g. 3rd Ed."
                    maxLength={60}
                    className={cn(controlClass, fieldRingClass(false))}
                  />
                </BookField>
              </div>
            </div>

            <div className="space-y-3 border-t border-line-soft pt-5">
              <BookField
                id={`${baseId}-description`}
                label="Notes / description"
                labelRight={`${values.description.length} / 1000`}
              >
                <textarea
                  id={`${baseId}-description`}
                  rows={3}
                  maxLength={1000}
                  className={cn(textareaClass, "resize-y", fieldRingClass(false))}
                  placeholder="Summarize curriculum topics, condition notes, or accompanying materials…"
                  value={values.description}
                  onChange={setField("description")}
                />
              </BookField>
            </div>
          </form>
        </section>

        <aside className="space-y-5 rounded-2xl border border-line bg-surface p-5 sm:p-6 lg:sticky lg:top-6 lg:col-span-4">
          <div className="space-y-4">
            <div>
              <h2 className="text-sm font-semibold text-deep">
                {isEditing ? "Lending terms" : "Copies & lending terms"}
              </h2>
              <p className="mt-0.5 text-xs text-muted">
                {isEditing
                  ? "Configure the daily overdue fine rate for late returns."
                  : "Generate tracked shelf copies and set the overdue fine rate."}
              </p>
            </div>

            {!isEditing ? (
              <>
                <BookField
                  id={`${baseId}-copies`}
                  label="Initial copies"
                  required
                  error={visibleError("initialCopies")}
                >
                  <div
                    className={cn(
                      "flex h-11 items-center overflow-hidden rounded-xl border bg-surface transition sm:h-10",
                      visibleError("initialCopies")
                        ? "border-error-border focus-within:border-error focus-within:ring-4 focus-within:ring-error-soft"
                        : "border-line hover:border-mint-strong focus-within:border-forest focus-within:ring-4 focus-within:ring-mint",
                    )}
                  >
                    <button
                      type="button"
                      onClick={() => adjustCopies(-1)}
                      disabled={parsedCopyCount <= 1}
                      aria-label="Decrease initial copies"
                      className="grid h-full w-11 shrink-0 place-items-center border-r border-line-soft text-deep transition-colors hover:bg-soft disabled:cursor-not-allowed disabled:opacity-40 sm:w-10"
                    >
                      <Minus aria-hidden="true" className="size-3.5" />
                    </button>
                    <input
                      ref={copiesInputRef}
                      id={`${baseId}-copies`}
                      form={formId}
                      type="number"
                      inputMode="numeric"
                      min={1}
                      max={100}
                      required
                      value={values.initialCopies}
                      onChange={setField("initialCopies")}
                      onBlur={markTouched("initialCopies")}
                      aria-invalid={Boolean(visibleError("initialCopies"))}
                      aria-describedby={
                        visibleError("initialCopies")
                          ? `${baseId}-copies-error`
                          : undefined
                      }
                      className="h-full w-full min-w-0 bg-transparent px-2 text-center text-sm font-semibold text-deep tabular-nums outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => adjustCopies(1)}
                      disabled={parsedCopyCount >= 100}
                      aria-label="Increase initial copies"
                      className="grid h-full w-11 shrink-0 place-items-center border-l border-line-soft text-deep transition-colors hover:bg-soft disabled:cursor-not-allowed disabled:opacity-40 sm:w-10"
                    >
                      <Plus aria-hidden="true" className="size-3.5" />
                    </button>
                  </div>
                </BookField>

                <BookField
                  id={`${baseId}-prefix`}
                  label="Accession prefix"
                  hint="Letters, numbers, or hyphens"
                >
                  <input
                    id={`${baseId}-prefix`}
                    form={formId}
                    type="text"
                    value={values.accessionPrefix}
                    onChange={setField("accessionPrefix")}
                    placeholder="LIB"
                    maxLength={18}
                    aria-describedby={`${baseId}-prefix-hint`}
                    className={cn(
                      controlClass,
                      "font-mono uppercase tabular-nums",
                      fieldRingClass(false),
                    )}
                  />
                </BookField>

                <p className="text-xs leading-5 text-muted tabular-nums">
                  Registers{" "}
                  <span className="font-semibold text-deep">
                    {parsedCopyCount}{" "}
                    {parsedCopyCount === 1 ? "available copy" : "available copies"}
                  </span>{" "}
                  prefixed{" "}
                  <span className="font-mono font-semibold text-deep">
                    {parsedCopyCount === 1
                      ? firstCopyPreview
                      : `${firstCopyPreview} – ${lastCopyPreview}`}
                  </span>
                  .
                </p>
              </>
            ) : (
              <div>
                <p className="text-xs font-semibold text-deep">Copy inventory</p>
                <p className="mt-1 text-xs text-muted tabular-nums">
                  {loadedBook?.availableCopies ?? 0} of{" "}
                  {loadedBook?.totalCopies ?? 0} copies available. Manage
                  individual copies from Book Details.
                </p>
              </div>
            )}

            <BookField
              id={`${baseId}-fine`}
              label="Daily overdue fine"
              error={visibleError("dailyFineAmount")}
              hint="Charged per overdue day"
            >
              <div
                className={cn(
                  "flex h-11 items-center overflow-hidden rounded-xl border bg-surface transition sm:h-10",
                  visibleError("dailyFineAmount")
                    ? "border-error-border focus-within:border-error focus-within:ring-4 focus-within:ring-error-soft"
                    : "border-line hover:border-mint-strong focus-within:border-forest focus-within:ring-4 focus-within:ring-mint",
                )}
              >
                <span
                  aria-hidden="true"
                  className="grid h-full shrink-0 place-items-center border-r border-line-soft bg-soft px-3 text-xs font-semibold text-muted"
                >
                  KSh
                </span>
                <input
                  ref={fineInputRef}
                  id={`${baseId}-fine`}
                  form={formId}
                  type="number"
                  inputMode="numeric"
                  min={0}
                  max={10000}
                  step={1}
                  value={values.dailyFineAmount}
                  onChange={setField("dailyFineAmount")}
                  onBlur={markTouched("dailyFineAmount")}
                  aria-invalid={Boolean(visibleError("dailyFineAmount"))}
                  aria-describedby={
                    visibleError("dailyFineAmount")
                      ? `${baseId}-fine-error`
                      : `${baseId}-fine-hint`
                  }
                  className="h-full w-full min-w-0 bg-transparent px-3 text-sm font-medium text-deep tabular-nums outline-none"
                />
              </div>
            </BookField>
          </div>

          <div className="space-y-2 border-t border-line-soft pt-4">
            <p className="text-xs font-semibold text-muted">
              Catalog entry preview
            </p>
            <p className="break-words text-sm font-semibold text-deep">
              {values.title.trim() || "Untitled book"}
            </p>
            {values.subtitle.trim() ? (
              <p className="text-xs text-muted">{values.subtitle.trim()}</p>
            ) : null}
            <p className="text-xs leading-5 text-muted">
              {previewMeta.join(" · ")}
            </p>
            <p className="text-xs font-medium text-deep tabular-nums">
              {isEditing
                ? `${loadedBook?.availableCopies ?? 0} / ${loadedBook?.totalCopies ?? 0} available`
                : `${parsedCopyCount} / ${parsedCopyCount} available`}
              <span className="font-normal text-muted">
                {" · "}
                {fineNumeric > 0
                  ? `KSh ${numberFormatter.format(fineNumeric)}/day fine`
                  : "No daily fine"}
              </span>
            </p>
          </div>

          <div className="space-y-3 border-t border-line-soft pt-4">
            {!isEditing ? (
              <label className="inline-flex min-h-9 cursor-pointer items-center gap-2 text-xs font-medium text-deep select-none">
                <input
                  type="checkbox"
                  checked={addAnother}
                  onChange={(event) => setAddAnother(event.target.checked)}
                  className="size-4 rounded border-line accent-forest focus-visible:ring-2 focus-visible:ring-forest"
                />
                Add another book after saving
              </label>
            ) : null}

            <button
              type="submit"
              form={formId}
              disabled={saveBookMutation.isPending}
              className="inline-flex min-h-11 w-full items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-forest px-5 text-sm font-semibold text-on-forest transition-colors hover:bg-forest-dark focus-visible:ring-2 focus-visible:ring-forest focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-55 sm:min-h-10"
            >
              <Check aria-hidden="true" className="size-4" />
              {saveBookMutation.isPending
                ? isEditing
                  ? "Saving changes…"
                  : "Adding book…"
                : isEditing
                  ? "Save changes"
                  : "Add to catalog"}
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
