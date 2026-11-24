import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import { ArrowLeft, BookOpen, ChevronDown, ChevronLeft, ChevronRight, CheckCircle2, ClipboardList, Clock3, Download, Eye, FileText, GraduationCap, Plus, Search, Upload, UserPlus, X } from "lucide-react";
import { Button } from "../../components/ui/Button.jsx";
import { PageContainer } from "../../components/layout/PageContainer.jsx";
import { ConfirmationDialog } from "../../components/ui/ConfirmationDialog.jsx";
import { DatePicker } from "../../components/ui/DatePicker.jsx";
import { InputField } from "../../components/ui/InputField.jsx";
import { useAuth } from "../../lib/useAuth.js";
import { academicsApi, admissionsApi, storageApi } from "../../lib/admissionsApi.js";
import { notifyError, notifySuccess, notifyWarning } from "../../lib/notifications.js";

const statuses = ["SUBMITTED", "RESUBMITTED", "UNDER_REVIEW", "RETURNED", "ACCEPTED", "WAITLISTED", "REJECTED", "WITHDRAWN", "ENROLLED"];
const APPLICATIONS_PAGE_SIZE = 10;
const APPLICATIONS_PAGE_SIZE_OPTIONS = [10, 25, 50];
const transitions = {
  SUBMITTED: ["UNDER_REVIEW", "RETURNED", "ACCEPTED", "WAITLISTED", "REJECTED", "WITHDRAWN"],
  RESUBMITTED: ["UNDER_REVIEW", "RETURNED", "ACCEPTED", "WAITLISTED", "REJECTED", "WITHDRAWN"],
  UNDER_REVIEW: ["RETURNED", "ACCEPTED", "WAITLISTED", "REJECTED", "WITHDRAWN"],
  WAITLISTED: ["UNDER_REVIEW", "RETURNED", "ACCEPTED", "REJECTED", "WITHDRAWN"],
};
const inputClass = "w-full rounded-lg border border-line bg-white px-3 py-2.5 text-sm text-deep outline-none focus:border-forest focus:ring-4 focus:ring-mint/40";
const admissionSelectClass =
  "h-[54px] w-full appearance-none rounded-xl border border-line bg-white px-4 pr-10 text-sm text-ink outline-none transition hover:border-mint-strong focus:border-forest focus:ring-4 focus:ring-mint";

function displayStatus(status) {
  return status
    .replaceAll("_", " ")
    .toLowerCase()
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function calculateAge(dateValue) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateValue || "");
  if (!match) return null;
  const [, yearText, monthText, dayText] = match;
  const year = Number(yearText);
  const month = Number(monthText);
  const day = Number(dayText);
  const birthDate = new Date(year, month - 1, day);
  if (
    birthDate.getFullYear() !== year ||
    birthDate.getMonth() !== month - 1 ||
    birthDate.getDate() !== day
  ) {
    return null;
  }
  const today = new Date();
  let age = today.getFullYear() - year;
  if (
    today.getMonth() + 1 < month ||
    (today.getMonth() + 1 === month && today.getDate() < day)
  ) {
    age -= 1;
  }
  return age >= 0 ? age : null;
}

function formatAge(dateValue) {
  const age = calculateAge(dateValue);
  if (age === null) return "Age unavailable";
  return `${age} ${age === 1 ? "year" : "years"}`;
}

function needsPreviousSchoolDetails(className) {
  const normalizedName = className?.trim().toLowerCase().replaceAll("-", " ");
  return Boolean(normalizedName && !["pp1", "pre primary", "preprimary"].includes(normalizedName));
}

function validateDocumentFiles(files) {
  const allowed = new Set(["application/pdf", "image/jpeg", "image/png", "image/webp"]);
  const invalid = files.find((file) => !allowed.has(file.type) || file.size > 10 * 1024 * 1024);
  if (!invalid) return "";
  return invalid.size > 10 * 1024 * 1024
    ? `${invalid.name} exceeds the 10 MB limit. Choose a smaller file.`
    : `${invalid.name} is not supported. Choose a PDF, JPG, PNG, or WebP file.`;
}

function createDocumentItems(files) {
  return files.map((file) => ({
    key: globalThis.crypto.randomUUID(),
    file,
    name: file.name.replace(/\.[^.]+$/, ""),
  }));
}

function formatApplicationDate(date) {
  return new Date(date).toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

function statusClass(status) {
  if (["ACCEPTED", "ENROLLED"].includes(status)) return "admission-status admission-status-success";
  if (["REJECTED", "WITHDRAWN"].includes(status)) return "admission-status admission-status-danger";
  if (status === "WAITLISTED") return "admission-status admission-status-warning";
  if (status === "RETURNED") return "admission-status admission-status-returned";
  return "admission-status admission-status-pending";
}

function isNineteenOrOlder(dateValue) {
  const age = calculateAge(dateValue);
  return age !== null && age >= 19;
}

function Pagination({ page, pageCount, isFetching, onPageChange }) {
  const pages =
    pageCount <= 5 ? Array.from({ length: pageCount }, (_, index) => index + 1) : [1, ...(page > 3 ? ["start-gap"] : []), ...Array.from({ length: Math.min(3, pageCount - Math.max(2, page - 1)) }, (_, index) => Math.max(2, page - 1) + index), ...(page < pageCount - 2 ? ["end-gap"] : []), pageCount];

  return (
    <nav aria-label="Admissions pages" className="flex flex-wrap items-center justify-between gap-2 sm:gap-3">
      <button
        type="button"
        onClick={() => onPageChange(page - 1)}
        disabled={page <= 1 || isFetching}
        className="inline-flex h-11 items-center gap-1.5 rounded-xl border border-line bg-white px-3 text-xs font-semibold text-deep transition hover:bg-page focus-visible:ring-2 focus-visible:ring-forest focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-40 sm:h-9"
      >
        <ChevronLeft aria-hidden="true" className="size-4" />
        <span className="hidden sm:inline">Previous</span>
      </button>
      <div className="flex flex-wrap items-center gap-1" aria-label={`Page ${page} of ${pageCount}`}>
        {pages.map((pageNumber) =>
          typeof pageNumber === "string" ? (
            <span key={pageNumber} aria-hidden="true" className="grid size-7 place-items-center text-xs text-muted">
              …
            </span>
          ) : (
            <button
              key={pageNumber}
              type="button"
              aria-label={`Go to page ${pageNumber}`}
              aria-current={pageNumber === page ? "page" : undefined}
              disabled={isFetching}
              onClick={() => onPageChange(pageNumber)}
              className={`grid size-10 place-items-center rounded-xl text-xs font-semibold transition focus-visible:ring-2 focus-visible:ring-forest focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-40 sm:size-9 ${
                pageNumber === page ? "bg-forest text-on-forest shadow-sm" : "text-muted hover:bg-page hover:text-deep"
              }`}
            >
              {pageNumber}
            </button>
          ),
        )}
      </div>
      <button
        type="button"
        onClick={() => onPageChange(page + 1)}
        disabled={page >= pageCount || isFetching}
        className="inline-flex h-11 items-center gap-1.5 rounded-xl border border-line bg-white px-3 text-xs font-semibold text-deep transition hover:bg-page focus-visible:ring-2 focus-visible:ring-forest focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-40 sm:h-9"
      >
        <span className="hidden sm:inline">Next</span>
        <ChevronRight aria-hidden="true" className="size-4" />
      </button>
    </nav>
  );
}

function TextField({ label, name, required = false, defaultValue, type = "text", minLength, maxLength }) {
  return (
    <InputField
      label={label}
      name={name}
      type={type}
      required={required}
      minLength={minLength}
      maxLength={maxLength}
      defaultValue={defaultValue}
    />
  );
}

function AdmissionSelectField({
  label,
  name,
  required = false,
  defaultValue,
  value,
  onChange,
  children,
  className = admissionSelectClass,
}) {
  return (
    <label className="relative block">
      <select
        className={className}
        name={name}
        required={required}
        defaultValue={defaultValue}
        value={value}
        onChange={onChange}
      >
        {children}
      </select>
      <span className="pointer-events-none absolute -top-2 left-3 z-10 bg-white px-1 text-[11px] font-semibold text-muted">
        {label}
      </span>
      <ChevronDown
        aria-hidden="true"
        className="pointer-events-none absolute right-3.5 top-1/2 size-4 -translate-y-1/2 text-muted"
      />
    </label>
  );
}

export function AdmissionsPage() {
  const user = useAuth((state) => state.user);
  const queryClient = useQueryClient();
  const location = useLocation();
  const navigate = useNavigate();
  const documentInputRef = useRef(null);
  const resubmitDocumentInputRef = useRef(null);
  const previewUrlRef = useRef("");
  const isNewPage = location.pathname.endsWith("/new");
  const isPlatformAdmin = user?.role === "SUPER_ADMIN" && !user.isImpersonated;
  const canManage = ["ADMIN", "SUPER_ADMIN", "BRANCH_ADMIN", "MANAGER"].includes(user?.role) || (user?.role === "STAFF" && user?.modulePermissions?.includes("STUDENTS"));
  const [supportSchoolId, setSupportSchoolId] = useState(() => window.sessionStorage.getItem("schoolSmisSupportSchoolId") || "");
  const [status, setStatus] = useState("");
  const [search, setSearch] = useState("");
  const [classFilter, setClassFilter] = useState("");
  const [streamFilter, setStreamFilter] = useState("");
  const [applicationFromDate, setApplicationFromDate] = useState("");
  const [applicationToDate, setApplicationToDate] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(APPLICATIONS_PAGE_SIZE);
  const [viewTarget, setViewTarget] = useState(null);
  const [enrollConfirmationTarget, setEnrollConfirmationTarget] = useState(null);
  const [editTarget, setEditTarget] = useState(null);
  const [reviewNote, setReviewNote] = useState("");
  const [reviewNoteError, setReviewNoteError] = useState("");
  const [documentFiles, setDocumentFiles] = useState([]);
  const [resubmitDocumentFiles, setResubmitDocumentFiles] = useState([]);
  const [resubmittedApplicationId, setResubmittedApplicationId] = useState("");
  const [pendingDocumentFiles, setPendingDocumentFiles] = useState([]);
  const [isDocumentModalOpen, setIsDocumentModalOpen] = useState(false);
  const [isDocumentDragActive, setIsDocumentDragActive] = useState(false);
  const [previewDocument, setPreviewDocument] = useState(null);
  const [previewUrl, setPreviewUrl] = useState("");
  const [applicantDateOfBirth, setApplicantDateOfBirth] = useState("");
  const [requestedStreamId, setRequestedStreamId] = useState("");
  const [createdApplicationId, setCreatedApplicationId] = useState("");
  const [guardianSectionOpen, setGuardianSectionOpen] = useState(true);
  const [isTransferIn, setIsTransferIn] = useState(false);
  const hasShownAcademicWarning = useRef(false);

  useEffect(
    () => () => {
      if (previewUrlRef.current) {
        URL.revokeObjectURL(previewUrlRef.current);
      }
    },
    [],
  );

  const schoolId = isPlatformAdmin ? supportSchoolId : user?.schoolId || "";
  useEffect(() => {
    if (!isPlatformAdmin) return undefined;
    const handleSupportScopeChange = () => {
      setSupportSchoolId(window.sessionStorage.getItem("schoolSmisSupportSchoolId") || "");
    };
    window.addEventListener("schoolSmisSupportScopeChanged", handleSupportScopeChange);
    return () => window.removeEventListener("schoolSmisSupportScopeChanged", handleSupportScopeChange);
  }, [isPlatformAdmin]);

  const applicationsQuery = useQuery({
    queryKey: [
      "tenant",
      schoolId,
      "admission-applications",
      status,
      search,
      classFilter,
      streamFilter,
      applicationFromDate,
      applicationToDate,
      page,
      pageSize,
    ],
    queryFn: () =>
      admissionsApi.list({
        schoolId,
        page,
        pageSize,
        ...(status ? { status } : {}),
        ...(search.trim() ? { search: search.trim() } : {}),
        ...(classFilter ? { classLevelId: classFilter } : {}),
        ...(streamFilter ? { streamId: streamFilter } : {}),
        ...(applicationFromDate ? { fromDate: applicationFromDate } : {}),
        ...(applicationToDate ? { toDate: applicationToDate } : {}),
      }),
    enabled: Boolean(schoolId && !isNewPage),
  });
  const applicationSummaryQuery = useQuery({
    queryKey: ["tenant", schoolId, "admission-application-summary"],
    queryFn: ({ signal }) => admissionsApi.summary(schoolId, { signal }),
    enabled: Boolean(schoolId && !isNewPage),
  });
  const yearsQuery = useQuery({
    queryKey: ["tenant", schoolId, "admission-years"],
    queryFn: () => academicsApi.listYears(schoolId),
    enabled: Boolean(schoolId),
  });
  const classesQuery = useQuery({
    queryKey: ["tenant", schoolId, "admission-classes"],
    queryFn: () => academicsApi.listClasses(schoolId),
    enabled: Boolean(schoolId),
  });
  const documentsQuery = useQuery({
    queryKey: ["tenant", schoolId, "admission-application-documents", viewTarget?.id],
    queryFn: () => storageApi.getEntityFiles("ADMISSION_APPLICATION_DOCUMENT", viewTarget.id, schoolId),
    enabled: Boolean(schoolId && viewTarget?.id),
  });

  async function invalidateAdmissions() {
    await queryClient.invalidateQueries({
      queryKey: ["tenant", schoolId, "admission-applications"],
    });
    await queryClient.invalidateQueries({ queryKey: ["tenant", schoolId] });
  }

  const createMutation = useMutation({
    mutationFn: (body) => admissionsApi.create(body, schoolId),
    onSuccess: async ({ data }) => {
      setCreatedApplicationId(data.id);
      await invalidateAdmissions();
      if (documentFiles.length) {
        uploadMutation.mutate({
          applicationId: data.id,
          documents: documentFiles,
        });
      } else {
        notifySuccess("Application submitted.", {
          description: "The new application has been added to the review register.",
        });
        navigate("/admissions");
      }
    },
    onError: (error) =>
      notifyError(error, {
        description: "The application was not submitted. Review the required details and try again.",
      }),
  });
  const uploadMutation = useMutation({
    mutationFn: ({ applicationId, documents }) => storageApi.uploadEntityFiles(applicationId, documents, schoolId),
    onSuccess: async (_result, { purpose }) => {
      await invalidateAdmissions();
      if (purpose === "resubmit") {
        setResubmitDocumentFiles([]);
        setResubmittedApplicationId("");
        setEditTarget(null);
        notifySuccess("Corrections and documents submitted.", {
          description: "The updated application and supporting documents are back in the review queue.",
        });
        return;
      }
      setDocumentFiles([]);
      setCreatedApplicationId("");
      notifySuccess("Application submitted.", {
        description: "The application and supporting documents were saved.",
      });
      navigate("/admissions");
    },
    onError: (error, { purpose }) => {
      notifyError(error, {
        description: purpose === "resubmit"
          ? "The corrections were submitted, but supporting documents could not be uploaded. Retry the upload."
          : createdApplicationId
            ? "The application is saved, but document upload failed. Retry the upload before leaving this page."
            : "Supporting documents could not be uploaded. Check the files and try again.",
      });
    },
  });
  const reviewMutation = useMutation({
    mutationFn: ({ applicationId, nextStatus, note }) => admissionsApi.review(applicationId, { status: nextStatus, ...(note ? { note } : {}) }, schoolId),
    onSuccess: async (_result, { nextStatus }) => {
      setViewTarget(null);
      setReviewNote("");
      setReviewNoteError("");
      notifySuccess("Application status updated.", {
        description: `The application is now ${displayStatus(nextStatus)}.`,
      });
      await invalidateAdmissions();
    },
    onError: (error) =>
      notifyError(error, {
        description: "The application status was not changed. Refresh the application and try again.",
      }),
  });
  const resubmitMutation = useMutation({
    mutationFn: ({ applicationId, body }) => admissionsApi.resubmit(applicationId, body, schoolId),
    onSuccess: async (_result, { applicationId, documents }) => {
      await invalidateAdmissions();
      if (documents.length) {
        setResubmittedApplicationId(applicationId);
        uploadMutation.mutate({
          applicationId,
          documents,
          purpose: "resubmit",
        });
        return;
      }
      setEditTarget(null);
      notifySuccess("Corrections resubmitted.", {
        description: "The updated application is back in the review queue.",
      });
    },
    onError: (error) =>
      notifyError(error, {
        description: "The corrections were not submitted. Review the application details and try again.",
      }),
  });
  const enrollMutation = useMutation({
    mutationFn: (applicationId) => admissionsApi.enroll(applicationId, schoolId),
    onSuccess: async () => {
      await invalidateAdmissions();
      setViewTarget(null);
      setEnrollConfirmationTarget(null);
      notifySuccess("Applicant enrolled.", {
        description:
          "A student record has been created and is available on the Students page.",
      });
    },
    onError: (error) =>
      notifyError(error, {
        description: "The applicant was not enrolled. Refresh the application and try again.",
      }),
  });

  useEffect(() => {
    if (!isDocumentModalOpen && !previewDocument && !viewTarget && !editTarget) return undefined;

    const previousOverflow = window.document.body.style.overflow;
    window.document.body.style.overflow = "hidden";
    const handleKeyDown = (event) => {
      if (event.key !== "Escape") return;
      if (enrollConfirmationTarget) return;
      if (previewDocument) {
        closeDocumentPreview();
      } else if (editTarget) {
        if (!resubmitMutation.isPending && !uploadMutation.isPending && !(resubmittedApplicationId === editTarget?.id && resubmitDocumentFiles.length)) {
          setEditTarget(null);
          setResubmitDocumentFiles([]);
          setResubmittedApplicationId("");
        }
      } else if (viewTarget) {
        setViewTarget(null);
      } else {
        setIsDocumentModalOpen(false);
        setIsDocumentDragActive(false);
        setPendingDocumentFiles([]);
      }
    };
    window.document.addEventListener("keydown", handleKeyDown);

    return () => {
      window.document.removeEventListener("keydown", handleKeyDown);
      window.document.body.style.overflow = previousOverflow;
    };
  }, [editTarget, enrollConfirmationTarget, isDocumentModalOpen, previewDocument, resubmitDocumentFiles.length, resubmitMutation.isPending, resubmittedApplicationId, uploadMutation.isPending, viewTarget]);

  const years = yearsQuery.data?.data?.items || [];
  const classLevels = useMemo(() => classesQuery.data?.data?.items || [], [classesQuery.data]);
  const streams = useMemo(
    () =>
      classLevels.flatMap((level) =>
        (level.streams || []).map((stream) => ({
          ...stream,
          levelName: level.name,
        })),
      ),
    [classLevels],
  );
  const filterStreams = useMemo(
    () =>
      classFilter
        ? streams.filter((stream) => stream.classLevelId === classFilter)
        : streams,
    [classFilter, streams],
  );
  const needsAcademicSetup = !years.length || !streams.length;
  const selectedStream = streams.find(({ id }) => id === requestedStreamId);
  const showPreviousSchoolDetails = needsPreviousSchoolDetails(selectedStream?.levelName);

  useEffect(() => {
    if (!isNewPage) {
      hasShownAcademicWarning.current = false;
      return;
    }
    if (yearsQuery.isPending || classesQuery.isPending || yearsQuery.error || classesQuery.error) {
      return;
    }
    if (!needsAcademicSetup) {
      hasShownAcademicWarning.current = false;
      return;
    }
    if (!hasShownAcademicWarning.current) {
      notifyWarning("Academic setup is incomplete.", {
        description: "Create an academic year and at least one class stream before submitting an application.",
      });
      hasShownAcademicWarning.current = true;
    }
  }, [isNewPage, yearsQuery.isPending, classesQuery.isPending, yearsQuery.error, classesQuery.error, needsAcademicSetup]);
  const applications = applicationsQuery.data?.data || [];
  const pagination = applicationsQuery.data?.pagination;
  const totalPages = pagination?.totalPages || 1;
  const total = pagination?.total || 0;
  const applicationSummary = applicationSummaryQuery.data?.data;
  const applicationCounts = applicationSummary?.counts || {};
  const summaryCards = [
    {
      label: "Total applications",
      value: applicationSummary?.total,
      detail: "All applications received",
      Icon: ClipboardList,
      iconClass: "bg-mint text-forest",
    },
    {
      label: "Awaiting review",
      value:
        (applicationCounts.SUBMITTED || 0) +
        (applicationCounts.RESUBMITTED || 0) +
        (applicationCounts.UNDER_REVIEW || 0),
      detail: "Submitted or in review",
      Icon: Clock3,
      iconClass: "bg-amber-50 text-amber-700",
    },
    {
      label: "Accepted",
      value: applicationCounts.ACCEPTED || 0,
      detail: "Ready for enrollment",
      Icon: CheckCircle2,
      iconClass: "bg-emerald-50 text-emerald-700",
    },
    {
      label: "Enrolled",
      value: applicationCounts.ENROLLED || 0,
      detail: "Converted to students",
      Icon: GraduationCap,
      iconClass: "bg-sky-50 text-sky-700",
    },
  ];
  const hasActiveFilters = Boolean(
    search ||
      status ||
      classFilter ||
      streamFilter ||
      applicationFromDate ||
      applicationToDate,
  );

  function addDocuments(files) {
    const selected = [...files];
    if (!selected.length) return false;
    const message = validateDocumentFiles(selected);
    if (message) {
      notifyWarning(message, {
        description: "Each supporting file must be an allowed type and no larger than 10 MB.",
      });
      return false;
    }
    setPendingDocumentFiles((current) => [
      ...current,
      ...createDocumentItems(selected),
    ]);
    return true;
  }

  function addResubmitDocuments(files) {
    const selected = [...files];
    if (!selected.length) return;
    const message = validateDocumentFiles(selected);
    if (message) {
      notifyWarning(message, {
        description: "Each supporting file must be an allowed type and no larger than 10 MB.",
      });
      return;
    }
    setResubmitDocumentFiles((current) => [...current, ...createDocumentItems(selected)]);
  }

  function closeDocumentUploadModal() {
    setIsDocumentModalOpen(false);
    setIsDocumentDragActive(false);
    setPendingDocumentFiles([]);
  }

  function confirmDocumentUpload() {
    if (!pendingDocumentFiles.length) return;
    setDocumentFiles((current) => [
      ...current,
      ...pendingDocumentFiles.map((document) => ({
        ...document,
        name: document.name.trim() || document.file.name.replace(/\.[^.]+$/, ""),
      })),
    ]);
    closeDocumentUploadModal();
  }

  function closeDocumentPreview() {
    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current);
      previewUrlRef.current = "";
    }
    setPreviewDocument(null);
    setPreviewUrl("");
  }

  function openDocumentPreview(document) {
    closeDocumentPreview();
    const url = URL.createObjectURL(document.file);
    previewUrlRef.current = url;
    setPreviewDocument(document);
    setPreviewUrl(url);
  }

  function openResubmitModal(application) {
    setResubmitDocumentFiles([]);
    setResubmittedApplicationId("");
    setEditTarget(application);
  }

  function closeResubmitModal() {
    if (resubmitMutation.isPending || uploadMutation.isPending) return;
    if (resubmittedApplicationId === editTarget?.id && resubmitDocumentFiles.length) return;
    setEditTarget(null);
    setResubmitDocumentFiles([]);
    setResubmittedApplicationId("");
  }

  function submitApplication(event) {
    event.preventDefault();
    if (createdApplicationId) {
      uploadMutation.mutate({
        applicationId: createdApplicationId,
        documents: documentFiles,
      });
      return;
    }
    const form = event.currentTarget;
    if (!form.checkValidity()) {
      const guardianFields = [
        "guardianFirstName",
        "guardianLastName",
        "guardianPhone",
        "guardianEmail",
        "guardianRelation",
        "guardianNationalIdNumber",
      ];
      const invalidGuardianField = guardianFields.some((name) => !form.elements.namedItem(name)?.validity.valid);
      if (invalidGuardianField && !guardianSectionOpen) {
        setGuardianSectionOpen(true);
        window.requestAnimationFrame(() => form.reportValidity());
      } else {
        form.reportValidity();
      }
      return;
    }
    const values = Object.fromEntries(new FormData(event.currentTarget));
    createMutation.mutate({
      academicYearId: values.academicYearId,
      requestedStreamId: values.requestedStreamId,
      firstName: values.firstName.trim(),
      middleName: values.middleName.trim() || undefined,
      lastName: values.lastName.trim(),
      ...(showPreviousSchoolDetails
        ? {
            previousSchool: values.previousSchool?.trim() || undefined,
            meanGrade: values.meanGrade?.trim() || undefined,
            ...(isTransferIn && values.previousSchool?.trim() && values.previousClass?.trim()
              ? {
                  transferIn: {
                    previousSchool: values.previousSchool.trim(),
                    previousClass: values.previousClass.trim(),
                    previousAdmissionNo: values.previousAdmissionNo?.trim() || undefined,
                    previousResultsSummary: values.previousResultsSummary?.trim() || undefined,
                  },
                }
              : {}),
          }
        : {}),
      nationalIdNumber: values.nationalIdNumber?.trim() || undefined,
      birthCertificateNumber: values.birthCertificateNumber.trim(),
      passportNumber: values.passportNumber.trim() || undefined,
      dateOfBirth: values.dateOfBirth,
      gender: values.gender,
      guardian: {
        firstName: values.guardianFirstName.trim(),
        middleName: values.guardianMiddleName.trim() || undefined,
        lastName: values.guardianLastName.trim(),
        phone: values.guardianPhone.trim(),
        email: values.guardianEmail.trim() || undefined,
        relation: values.guardianRelation,
        nationalIdNumber: values.guardianNationalIdNumber.trim() || undefined,
        passportNumber: values.guardianPassportNumber.trim() || undefined,
      },
      notes: values.notes.trim() || undefined,
    });
  }

  function submitCorrections(event) {
    event.preventDefault();
    if (resubmittedApplicationId === editTarget?.id) {
      if (!resubmitDocumentFiles.length) {
        setEditTarget(null);
        setResubmittedApplicationId("");
        return;
      }
      uploadMutation.mutate({
        applicationId: resubmittedApplicationId,
        documents: resubmitDocumentFiles,
        purpose: "resubmit",
      });
      return;
    }
    const values = Object.fromEntries(new FormData(event.currentTarget));
    const app = editTarget;
    const hasGuardian = Boolean(app.guardianFirstName && app.guardianLastName && app.guardianPhone);
    resubmitMutation.mutate({
      applicationId: app.id,
      documents: resubmitDocumentFiles,
      body: {
        firstName: values.firstName.trim(),
        middleName: values.middleName.trim() || undefined,
        lastName: values.lastName.trim(),
        ...(needsPreviousSchoolDetails(app.requestedStream?.classLevel?.name)
          ? {
              previousSchool: values.previousSchool?.trim() || undefined,
              meanGrade: values.meanGrade?.trim() || undefined,
            }
          : {}),
        nationalIdNumber: values.nationalIdNumber.trim() || undefined,
        birthCertificateNumber: values.birthCertificateNumber.trim(),
        passportNumber: values.passportNumber.trim() || undefined,
        dateOfBirth: values.dateOfBirth,
        gender: values.gender,
        guardian: hasGuardian
          ? {
              firstName: app.guardianFirstName,
              middleName: app.guardianMiddleName || undefined,
              lastName: app.guardianLastName,
              phone: app.guardianPhone,
              email: app.guardianEmail || undefined,
              relation: app.guardianRelation,
              nationalIdNumber: app.guardianNationalIdNumber || undefined,
              passportNumber: app.guardianPassportNumber || undefined,
            }
          : null,
        notes: values.notes.trim() || undefined,
      },
    });
  }

  async function downloadDocument(document) {
    try {
      const url = await storageApi.downloadDocument(viewTarget.id, document.id, schoolId);
      navigate("/documents/preview", {
        state: {
          backgroundLocation: location,
          document: {
            ...document,
            url,
            originalName: document.originalName || document.fileName,
            contentType: document.mimeType,
          },
        },
      });
    } catch (error) {
      notifyError(error, {
        description: "The document could not be opened. Check your connection and try again.",
      });
    }
  }

  if (!schoolId && !isPlatformAdmin) {
    return (
      <p role="status" className="rounded-xl border border-line bg-white p-5 text-sm text-muted">
        Select a school to manage student applications.
      </p>
    );
  }
  if (isNewPage && !canManage) return <Navigate to="/admissions" replace />;

  return (
    <PageContainer width="wide" className="space-y-5 pb-8">
      {isNewPage ? (
        <section className="overflow-hidden rounded-[1.75rem] border border-line/80 bg-white shadow-[0_28px_80px_-48px_rgba(13,47,34,0.5)]">
          <header className="relative isolate overflow-hidden bg-[linear-gradient(118deg,#103828_0%,#176342_60%,#32845a_100%)] px-5 py-4 text-white sm:px-7 sm:py-5">
            <div aria-hidden="true" className="pointer-events-none absolute -right-12 -top-24 size-64 rounded-full border border-white/10" />
            <div aria-hidden="true" className="pointer-events-none absolute -right-1 top-4 size-36 rounded-full bg-white/[0.06] blur-2xl" />
            <div className="relative flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <span className="grid size-12 shrink-0 place-items-center rounded-2xl border border-white/15 bg-white/10 text-mint-strong shadow-inner">
                  <UserPlus className="size-5" />
                </span>
                <div>
                  <p className="mb-2 text-[10px] font-bold uppercase tracking-[0.2em] text-mint-strong">Admissions · New record</p>
                  <h1 className="text-xl font-bold tracking-tight sm:text-2xl">Create an application</h1>
                  <p className="mt-1.5 max-w-xl text-sm leading-5 text-white/75">Capture the learner profile, guardian contact, and required documents.</p>
                </div>
              </div>
              <Button variant="outline" className="w-full border-white/25 bg-white/10 text-white hover:bg-white/15 sm:w-auto" onClick={() => navigate("/admissions")}>
                <ArrowLeft className="size-4" /> Application register
              </Button>
            </div>
            <div className="relative mt-4 grid gap-2 border-t border-white/15 pt-3 sm:grid-cols-3">
              {[
                {
                  icon: BookOpen,
                  title: "Applicant profile",
                  detail: "Identity and placement",
                },
                {
                  icon: CheckCircle2,
                  title: "Guardian details",
                  detail: "Required contact record",
                },
                {
                  icon: FileText,
                  title: "Supporting files",
                  detail: "Attach documents securely",
                },
              ].map(({ icon: Icon, title, detail }, index) => (
                <div key={title} className="flex items-center gap-2.5 rounded-2xl border border-white/10 bg-white/[0.05] px-3 py-2.5">
                  <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-white/10 text-mint-strong">
                    <Icon className="size-4" />
                  </span>
                  <div>
                    <p className="text-xs font-semibold">{`${String(index + 1).padStart(2, "0")}  ${title}`}</p>
                    <p className="mt-0.5 text-[11px] text-white/60">{detail}</p>
                  </div>
                </div>
              ))}
            </div>
          </header>
          <form noValidate onSubmit={submitApplication} className="space-y-5 bg-[linear-gradient(180deg,#f8fbf9_0%,#ffffff_28rem)] p-4 sm:space-y-6 sm:p-7 lg:p-8">
            {createdApplicationId ? (
              <p role="status" className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 shadow-sm">
                Application saved. Retry the document upload or return to the register.
              </p>
            ) : null}
            <fieldset disabled={Boolean(createdApplicationId)} className="space-y-5 rounded-2xl border border-line bg-white p-4 shadow-[0_14px_38px_-32px_rgba(13,47,34,0.55)] sm:p-6">
              <legend className="px-1 text-sm font-bold text-deep">01 · Application and student details</legend>
              <div className="grid items-start gap-x-4 gap-y-5 sm:grid-cols-2 lg:grid-cols-3">
                <AdmissionSelectField label="Academic year" name="academicYearId" required defaultValue="">
                    <option value="">Select academic year</option>
                    {years.map((year) => (
                      <option key={year.id} value={year.id}>
                        {year.name}
                      </option>
                    ))}
                </AdmissionSelectField>
                <AdmissionSelectField label="Requested class and stream" name="requestedStreamId" required value={requestedStreamId} onChange={(event) => setRequestedStreamId(event.target.value)}>
                    <option value="">Select class stream</option>
                    {streams.map((stream) => (
                      <option key={stream.id} value={stream.id}>
                        {stream.levelName} · {stream.name}
                      </option>
                    ))}
                </AdmissionSelectField>
                {showPreviousSchoolDetails ? (
                  <>
                    <TextField label="Previous school" name="previousSchool" required={isTransferIn} maxLength={200} />
                    <TextField label="Grade 9 mean grade" name="meanGrade" maxLength={50} />
                    <div className="sm:col-span-2">
                      <label className="flex items-center gap-2.5 rounded-xl border border-line bg-page/50 px-3.5 py-2.5 text-xs font-semibold text-deep">
                        <input
                          type="checkbox"
                          checked={isTransferIn}
                          onChange={(e) => setIsTransferIn(e.target.checked)}
                          className="size-4 rounded border-line text-forest focus:ring-forest"
                        />
                        Record as incoming transfer (Transfer In) for placement approval
                      </label>
                    </div>
                    {isTransferIn ? (
                      <>
                        <TextField label="Previous class" name="previousClass" required maxLength={100} />
                        <TextField label="Previous admission no." name="previousAdmissionNo" maxLength={80} />
                        <div className="sm:col-span-2">
                          <TextField
                            label="Previous school results summary (reference only)"
                            name="previousResultsSummary"
                            maxLength={1000}
                          />
                        </div>
                      </>
                    ) : null}
                  </>
                ) : null}
                <TextField label="First name" name="firstName" required />
                <TextField label="Middle name" name="middleName" />
                <TextField label="Last name" name="lastName" required />
                <TextField label="Birth certificate number" name="birthCertificateNumber" required />
                <div>
                  <DatePicker
                    label="Date of birth"
                    name="dateOfBirth"
                    required
                    showRequiredIndicator={false}
                    floatingLabel
                    value={applicantDateOfBirth}
                    onChange={setApplicantDateOfBirth}
                    maxDate={new Date().toISOString().slice(0, 10)}
                    controlClassName="h-[54px] rounded-xl px-4 shadow-none hover:border-mint-strong"
                  />
                </div>
                <div>
                  <InputField
                    label="Age"
                    name="applicantAge"
                    value={calculateAge(applicantDateOfBirth) ?? ""}
                    readOnly
                  />
                </div>
                <AdmissionSelectField label="Gender" name="gender" required defaultValue="">
                    <option value="">Select gender</option>
                    <option value="FEMALE">Female</option>
                    <option value="MALE">Male</option>
                    <option value="OTHER">Other</option>
                </AdmissionSelectField>
                {isNineteenOrOlder(applicantDateOfBirth) ? (
                  <TextField label="National ID number" name="nationalIdNumber" required minLength={5} maxLength={30} />
                ) : null}
                <TextField label="Passport number" name="passportNumber" />
              </div>
            </fieldset>
            <details open={guardianSectionOpen} onToggle={(event) => setGuardianSectionOpen(event.currentTarget.open)} className="group overflow-hidden rounded-2xl border border-line bg-white shadow-[0_14px_38px_-32px_rgba(13,47,34,0.55)]">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-3 bg-soft/50 p-4 transition-colors hover:bg-soft/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-forest sm:px-6 sm:py-5 [&::-webkit-details-marker]:hidden">
                <span>
                  <span className="block text-sm font-bold text-deep">
                    02 · Parent or guardian
                  </span>
                  <span className="mt-1 block text-xs font-normal text-muted">Name, phone, email, national ID, and relationship are required.</span>
                </span>
                <span className="grid size-9 shrink-0 place-items-center rounded-xl border border-line bg-white text-muted shadow-sm">
                  <ChevronDown aria-hidden="true" className="size-4 transition-transform group-open:rotate-180" />
                </span>
              </summary>
              <fieldset disabled={Boolean(createdApplicationId)} className="grid items-start gap-x-4 gap-y-5 border-t border-line p-4 sm:grid-cols-2 sm:p-6 lg:grid-cols-3">
                <TextField label="First name" name="guardianFirstName" required maxLength={100} />
                <TextField label="Middle name" name="guardianMiddleName" />
                <TextField label="Last name" name="guardianLastName" required maxLength={100} />
                <TextField label="Phone number" name="guardianPhone" type="tel" required minLength={7} maxLength={30} />
                <TextField label="Email" name="guardianEmail" type="email" required maxLength={255} />
                <AdmissionSelectField label="Relationship" name="guardianRelation" required defaultValue="">
                    <option value="">Select relationship</option>
                    <option value="MOTHER">Mother</option>
                    <option value="FATHER">Father</option>
                    <option value="GUARDIAN">Guardian</option>
                </AdmissionSelectField>
                <TextField label="National ID number" name="guardianNationalIdNumber" required minLength={5} maxLength={30} />
                <TextField label="Passport number" name="guardianPassportNumber" />
              </fieldset>
            </details>
            <label className="block">
              <span className="mb-1.5 block text-xs font-semibold text-muted">Notes</span>
              <textarea className={`${inputClass} min-h-28 rounded-xl`} name="notes" rows="3" disabled={Boolean(createdApplicationId)} />
            </label>
            <div className="space-y-4 rounded-2xl border border-dashed border-forest/25 bg-mint/25 p-4 sm:p-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-sm font-bold text-deep">Supporting documents</h2>
                  <p className="mt-1 text-xs text-muted">Attach identity or other documents. PDF, JPG, PNG, or WebP; maximum 10 MB each.</p>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  className="w-full sm:w-auto"
                  disabled={Boolean(createdApplicationId)}
                  onClick={() => {
                    setPendingDocumentFiles([]);
                    setIsDocumentModalOpen(true);
                  }}
                >
                  <Upload className="size-4" />
                  Add documents
                </Button>
              </div>
              {documentFiles.length ? (
                <ul className="divide-y divide-line rounded-lg border border-line bg-white" aria-label="Selected application documents">
                  {documentFiles.map((document) => (
                    <li key={document.key} className="flex flex-wrap items-center gap-2 p-3 sm:gap-3">
                      <FileText className="size-4 shrink-0 text-forest" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold text-deep">{document.name}</span>
                        <span className="mt-0.5 block truncate text-xs text-muted">
                          {document.file.name} · {(document.file.size / 1024 / 1024).toFixed(2)} MB
                        </span>
                      </span>
                      <button type="button" onClick={() => openDocumentPreview(document)} className="min-h-10 rounded-lg px-2.5 py-1 text-xs font-semibold text-forest hover:bg-mint/40 sm:min-h-8">
                        Preview
                      </button>
                      {!createdApplicationId ? (
                        <button type="button" aria-label={`Remove ${document.file.name}`} onClick={() => setDocumentFiles((current) => current.filter((item) => item.key !== document.key))} className="grid size-10 place-items-center rounded-lg text-muted hover:bg-page hover:text-error sm:size-8">
                          <X className="size-4" />
                        </button>
                      ) : null}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="rounded-xl border border-dashed border-forest/20 bg-white/75 px-4 py-8 text-center text-sm text-muted">No supporting documents added.</p>
              )}
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-5">
              <p className="text-xs text-muted">
                Review the applicant and guardian details before submitting.
              </p>
              <div className="flex w-full flex-wrap justify-end gap-3 sm:w-auto">
              {createdApplicationId ? (
                <Button
                  type="button"
                  className="w-full sm:w-auto"
                  disabled={uploadMutation.isPending || !documentFiles.length}
                  onClick={() =>
                    uploadMutation.mutate({
                      applicationId: createdApplicationId,
                      documents: documentFiles,
                    })
                  }
                >
                  Retry document upload
                </Button>
              ) : (
                <Button type="submit" className="w-full sm:w-auto" disabled={createMutation.isPending || uploadMutation.isPending || !years.length || !streams.length}>
                  <UserPlus className="size-4" />
                  {createMutation.isPending || uploadMutation.isPending ? "Submitting…" : "Submit application"}
                </Button>
              )}
              </div>
            </div>
          </form>
          {isDocumentModalOpen ? (
            <div
              className="fixed inset-0 z-50 grid items-end justify-items-center overflow-y-auto bg-[#091410]/65 p-0 backdrop-blur-sm sm:place-items-center sm:p-4"
              onMouseDown={(event) => {
                if (event.target === event.currentTarget) {
                  closeDocumentUploadModal();
                }
              }}
            >
              <section role="dialog" aria-modal="true" aria-labelledby="admission-document-upload-title" className="flex max-h-[92dvh] w-full max-w-xl flex-col overflow-hidden rounded-t-3xl border border-line bg-surface shadow-2xl sm:rounded-2xl">
                <header className="flex shrink-0 items-start justify-between gap-4 border-b border-line/70 px-5 py-4 sm:px-7 sm:py-5">
                  <div className="min-w-0">
                    <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-forest">Application attachments</p>
                    <h2 id="admission-document-upload-title" className="mt-1 text-lg font-bold text-deep">
                      Add supporting documents
                    </h2>
                    <p className="mt-1 text-sm text-muted">Choose files or drag them into the drop area.</p>
                    {applicantDateOfBirth ? <p className="mt-1 text-xs font-medium text-muted">Applicant age: {formatAge(applicantDateOfBirth)}</p> : null}
                  </div>
                  <button
                    type="button"
                    aria-label="Close document upload dialog"
                    onClick={closeDocumentUploadModal}
                    className="grid size-11 shrink-0 place-items-center rounded-xl border border-line bg-page/60 text-muted transition hover:bg-page hover:text-deep sm:size-9"
                  >
                    <X aria-hidden="true" className="size-4" />
                  </button>
                </header>
                <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4 sm:px-7 sm:py-5">
                  {pendingDocumentFiles.length ? (
                    <div className="mb-4">
                      <p className="mb-2 text-xs font-semibold text-deep">
                        Document names <span className="font-normal text-muted">(optional)</span>
                      </p>
                      <ul className="max-h-44 divide-y divide-line overflow-y-auto rounded-lg border border-line" aria-label="Optional document names">
                        {pendingDocumentFiles.map((document) => (
                          <li key={document.key} className="flex items-center gap-3 bg-white p-3">
                            <FileText aria-hidden="true" className="size-4 shrink-0 text-forest" />
                            <div className="min-w-0 flex-1">
                              <p className="mb-1 block truncate text-xs font-medium text-muted">
                                {document.file.name}
                              </p>
                              <InputField
                                label="Document name"
                                maxLength={120}
                                aria-label={`Optional name for ${document.file.name}`}
                                value={document.name}
                                hint="Use original filename"
                                onChange={(event) => setPendingDocumentFiles((current) => current.map((item) => (item.key === document.key ? { ...item, name: event.target.value } : item)))}
                              />
                            </div>
                            <button
                              type="button"
                              aria-label={`Remove ${document.file.name}`}
                              onClick={() => setPendingDocumentFiles((current) => current.filter((item) => item.key !== document.key))}
                              className="grid size-11 shrink-0 place-items-center rounded-lg text-muted hover:bg-page hover:text-error sm:size-9"
                            >
                              <X aria-hidden="true" className="size-4" />
                            </button>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : null}
                  <input
                    ref={documentInputRef}
                    type="file"
                    multiple
                    accept=".pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/jpeg,image/png,image/webp"
                    className="sr-only"
                    onChange={(event) => {
                      addDocuments(event.target.files || []);
                      event.target.value = "";
                    }}
                  />
                  <div
                    className={`rounded-xl border-2 border-dashed px-4 py-8 text-center transition sm:px-5 sm:py-9 ${isDocumentDragActive ? "border-forest bg-mint/30" : "border-line bg-page/50"}`}
                    onDragEnter={(event) => {
                      event.preventDefault();
                      setIsDocumentDragActive(true);
                    }}
                    onDragOver={(event) => {
                      event.preventDefault();
                      setIsDocumentDragActive(true);
                    }}
                    onDragLeave={(event) => {
                      event.preventDefault();
                      if (!event.currentTarget.contains(event.relatedTarget)) {
                        setIsDocumentDragActive(false);
                      }
                    }}
                    onDrop={(event) => {
                      event.preventDefault();
                      setIsDocumentDragActive(false);
                      addDocuments(event.dataTransfer.files);
                    }}
                  >
                    <Upload aria-hidden="true" className="mx-auto size-7 text-forest" />
                    <p className="mt-3 text-sm font-semibold text-deep">Drag and drop files here</p>
                    <p className="mt-1 text-xs text-muted">PDF, JPG, PNG, or WebP · Up to 10 MB per file</p>
                    <Button type="button" variant="outline" className="mt-4 w-full sm:w-auto" onClick={() => documentInputRef.current?.click()}>
                      Browse files
                    </Button>
                  </div>
                </div>
                <footer className="flex shrink-0 flex-col-reverse gap-2 border-t border-line/70 bg-page/40 px-5 py-4 sm:flex-row sm:justify-end sm:px-7">
                  <Button type="button" variant="outline" className="min-h-11 w-full sm:min-h-10 sm:w-auto" onClick={closeDocumentUploadModal}>
                    Cancel
                  </Button>
                  <Button type="button" className="min-h-11 w-full sm:min-h-10 sm:w-auto" disabled={!pendingDocumentFiles.length} onClick={confirmDocumentUpload}>
                    <Upload aria-hidden="true" className="size-4" />
                    Upload documents
                  </Button>
                </footer>
              </section>
            </div>
          ) : null}
        </section>
      ) : (
        <>
          <section className="rounded-2xl bg-[linear-gradient(118deg,#123b2b_0%,#1a6b45_66%,#32845a_100%)] px-5 py-4 text-white shadow-sm sm:px-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="min-w-0">
                <h1 className="text-xl font-bold tracking-tight sm:text-2xl">Admissions</h1>
                <p className="mt-1 text-sm text-white/75">Review applications and guide accepted learners toward enrollment.</p>
              </div>
                {canManage ? (
                  <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:shrink-0 sm:flex-wrap">
                    <Button onClick={() => navigate("/admissions/new")} className="w-full bg-white text-forest shadow-sm hover:bg-mint sm:w-auto">
                      <Plus aria-hidden="true" className="size-4" />
                      New application
                    </Button>
                    <Button variant="outline" onClick={() => navigate("/admissions/academic-years")} className="w-full border-white/25 bg-white/10 text-white hover:bg-white/15 sm:w-auto">
                      <GraduationCap aria-hidden="true" className="size-4" />
                      Academic setup
                    </Button>
                  </div>
                ) : null}
            </div>
          </section>

          <section className="overflow-visible rounded-2xl border border-line bg-surface shadow-sm">
            <div className="rounded-t-2xl border-b border-line bg-soft/70 px-4 py-5 sm:px-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex min-w-0 items-center gap-3">
                  <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-mint text-forest">
                    <ClipboardList aria-hidden="true" className="size-5" />
                  </span>
                  <div className="min-w-0">
                    <h2 className="text-base font-bold tracking-tight text-deep sm:text-lg">
                      Application register
                    </h2>
                    <p className="mt-0.5 text-xs text-muted sm:text-sm">
                      Search, review, and manage student applications.
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {hasActiveFilters ? (
                    <Button
                      variant="ghost"
                      className="h-11 justify-center px-3 text-xs sm:h-9"
                      onClick={() => {
                        setSearch("");
                        setStatus("");
                        setClassFilter("");
                        setStreamFilter("");
                        setApplicationFromDate("");
                        setApplicationToDate("");
                        setPage(1);
                      }}
                    >
                      <X aria-hidden="true" className="size-4" />
                      Clear filters
                    </Button>
                  ) : null}
                  <span
                    aria-live="polite"
                    className="inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-1.5 text-xs font-semibold text-deep shadow-sm"
                  >
                    <span className="size-1.5 rounded-full bg-forest" />
                    {applicationsQuery.isPending
                      ? "Loading applications…"
                      : `${total} ${total === 1 ? "application" : "applications"}`}
                  </span>
                </div>
              </div>
              <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                {summaryCards.map(({ label, value, detail, Icon, iconClass }) => (
                  <article
                    key={label}
                    className="flex min-w-0 items-center gap-3 rounded-xl border border-line bg-surface px-4 py-3 shadow-sm"
                  >
                    <span className={`grid size-10 shrink-0 place-items-center rounded-xl ${iconClass}`}>
                      <Icon aria-hidden="true" className="size-5" />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-xs font-medium text-muted">{label}</p>
                      <p className="mt-0.5 text-xl font-bold leading-tight text-deep">
                        {applicationSummaryQuery.isError
                          ? "Unavailable"
                          : value === undefined
                            ? "—"
                            : value.toLocaleString()}
                      </p>
                      <p className="mt-0.5 truncate text-[11px] text-muted">{detail}</p>
                    </div>
                  </article>
                ))}
              </div>
              {applicationSummaryQuery.isError ? (
                <div role="alert" className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-error/20 bg-error/5 px-3 py-2 text-xs text-error">
                  <span>Application summary could not be loaded.</span>
                  <Button
                    variant="ghost"
                    className="h-8 px-2 text-xs text-error hover:bg-error/10"
                    onClick={() => applicationSummaryQuery.refetch()}
                  >
                    Retry
                  </Button>
                </div>
              ) : null}
              <div className="mt-5 grid items-end gap-3 sm:grid-cols-2 xl:grid-cols-[minmax(15rem,2fr)_repeat(3,minmax(7rem,0.8fr))_repeat(2,minmax(9rem,1fr))] 2xl:grid-cols-[minmax(20rem,2.4fr)_repeat(3,minmax(8rem,0.75fr))_repeat(2,minmax(10rem,1fr))]">
                  <InputField
                    label="Search applications"
                    type="search"
                    icon={Search}
                    className="h-[54px] rounded-xl"
                    value={search}
                    onChange={(event) => {
                      setSearch(event.target.value);
                      setPage(1);
                    }}
                  />
                  <AdmissionSelectField
                    label="Status"
                    value={status}
                    onChange={(event) => {
                      setStatus(event.target.value);
                      setPage(1);
                    }}
                    className={`${admissionSelectClass} h-12 rounded-xl`}
                  >
                    <option value="">All statuses</option>
                    {statuses.map((item) => (
                      <option key={item} value={item}>
                        {displayStatus(item)}
                      </option>
                    ))}
                  </AdmissionSelectField>
                  <AdmissionSelectField
                    label="Class"
                    value={classFilter}
                    onChange={(event) => {
                      setClassFilter(event.target.value);
                      setStreamFilter("");
                      setPage(1);
                    }}
                    className={`${admissionSelectClass} h-12 rounded-xl`}
                  >
                    <option value="">All classes</option>
                    {classLevels.map((level) => (
                      <option key={level.id} value={level.id}>
                        {level.name}
                      </option>
                    ))}
                  </AdmissionSelectField>
                  <AdmissionSelectField
                    label="Stream"
                    value={streamFilter}
                    onChange={(event) => {
                      setStreamFilter(event.target.value);
                      setPage(1);
                    }}
                    className={`${admissionSelectClass} h-12 rounded-xl`}
                  >
                    <option value="">All streams</option>
                    {filterStreams.map((stream) => (
                      <option key={stream.id} value={stream.id}>
                        {stream.levelName} · {stream.name}
                      </option>
                    ))}
                  </AdmissionSelectField>
                  <DatePicker
                    label="Applied from"
                    name="applicationFromDate"
                    compact
                    floatingLabel
                    value={applicationFromDate}
                    onChange={(value) => {
                      setApplicationFromDate(value);
                      setPage(1);
                    }}
                    maxDate={applicationToDate || new Date().toISOString().slice(0, 10)}
                    controlClassName="h-[54px] rounded-xl px-4 shadow-none hover:border-mint-strong"
                  />
                  <DatePicker
                    label="Applied to"
                    name="applicationToDate"
                    compact
                    floatingLabel
                    value={applicationToDate}
                    onChange={(value) => {
                      setApplicationToDate(value);
                      setPage(1);
                    }}
                    minDate={applicationFromDate || undefined}
                    maxDate={new Date().toISOString().slice(0, 10)}
                    calendarAlignment="right"
                    controlClassName="h-[54px] rounded-xl px-4 shadow-none hover:border-mint-strong"
                  />
              </div>
              <p className="mt-3 text-xs text-muted">
                Search by applicant name, application number, birth certificate, or phone.
              </p>
            </div>
            {applicationsQuery.isPending ? (
              <div role="status" aria-label="Loading applications" className="grid min-h-[360px] place-items-center text-sm text-muted">
                Loading applications…
              </div>
            ) : applications.length ? (
              <>
                <div className="hidden overflow-x-auto md:block">
                  <table className="w-full min-w-[1160px] border-collapse text-left">
                    <thead>
                      <tr className="border-b border-line bg-page/70">
                        <th scope="col" className="px-6 py-3 text-[10px] font-bold uppercase tracking-[0.12em] text-muted">
                          Applicant
                        </th>
                        <th scope="col" className="px-4 py-3 text-[10px] font-bold uppercase tracking-[0.12em] text-muted">
                          Previous school / mean grade
                        </th>
                        <th scope="col" className="px-4 py-3 text-[10px] font-bold uppercase tracking-[0.12em] text-muted">
                          Application No.
                        </th>
                        <th scope="col" className="px-4 py-3 text-[10px] font-bold uppercase tracking-[0.12em] text-muted">
                          Requested class
                        </th>
                        <th scope="col" className="px-4 py-3 text-[10px] font-bold uppercase tracking-[0.12em] text-muted">
                          Age
                        </th>
                        <th scope="col" className="px-4 py-3 text-[10px] font-bold uppercase tracking-[0.12em] text-muted">
                          Academic year
                        </th>
                        <th scope="col" className="px-4 py-3 text-[10px] font-bold uppercase tracking-[0.12em] text-muted">
                          Status
                        </th>
                        <th scope="col" className="px-6 py-3 text-right text-[10px] font-bold uppercase tracking-[0.12em] text-muted">
                          Actions
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line/70">
                      {applications.map((application) => (
                        <tr key={application.id} className="transition-colors hover:bg-page/50">
                          <th scope="row" className="px-6 py-4 text-left font-normal">
                            <div className="flex min-w-48 items-center gap-3">
                              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-mint text-sm font-bold text-forest ring-1 ring-forest/5">{`${application.firstName?.[0] || ""}${application.lastName?.[0] || ""}`.toUpperCase()}</span>
                              <span className="min-w-0">
                                <span className="block truncate text-sm font-semibold text-deep">
                                  {application.firstName} {application.middleName} {application.lastName}
                                </span>
                                <span className="mt-1 block text-xs text-muted">Applied {formatApplicationDate(application.createdAt)}</span>
                              </span>
                            </div>
                          </th>
                          <td className="px-4 py-4">
                            <span className="block max-w-56 truncate text-sm font-medium text-deep">
                              {application.previousSchool || "—"}
                            </span>
                            <span className="mt-1 block text-xs text-muted">
                              Mean score: {application.meanGrade || "—"}
                            </span>
                          </td>
                          <td className="px-4 py-4">
                            <span className="text-xs font-semibold text-deep">{application.applicationNo}</span>
                          </td>
                          <td className="px-4 py-4">
                            <span className="block text-sm font-medium text-deep">{application.requestedStream?.classLevel?.name || "—"}</span>
                            <span className="mt-1 block text-xs text-muted">{application.requestedStream?.name || "Stream not set"}</span>
                          </td>
                          <td className="px-4 py-4 text-sm text-ink">
                            {formatAge(application.dateOfBirth)}
                          </td>
                          <td className="px-4 py-4 text-sm text-ink">{application.academicYear?.name || "Not set"}</td>
                          <td className="px-4 py-4">
                            <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-semibold ${statusClass(application.status)}`}>
                              <span aria-hidden="true" className="size-1.5 rounded-full bg-current" />
                              {displayStatus(application.status)}
                            </span>
                          </td>
                          <td className="px-6 py-4">
                            <div className="flex min-w-max items-center justify-end gap-2">
                              <Button variant="outline" size="sm" onClick={() => setViewTarget(application)}>
                                <Eye aria-hidden="true" className="size-4" />
                                View
                              </Button>
                              {canManage && ["SUBMITTED", "RESUBMITTED", "UNDER_REVIEW", "WAITLISTED"].includes(application.status) ? (
                                <Button size="sm" onClick={() => setViewTarget(application)}>
                                  Review application
                                </Button>
                              ) : null}
                              {canManage && application.status === "ACCEPTED" ? (
                                <Button size="sm" disabled={enrollMutation.isPending} onClick={() => setEnrollConfirmationTarget(application)}>
                                  Enroll
                                </Button>
                              ) : null}
                              {canManage && application.status === "RETURNED" ? (
                                <Button variant="outline" size="sm" onClick={() => openResubmitModal(application)}>
                                  Resubmit
                                </Button>
                              ) : null}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div className="divide-y divide-line md:hidden">
                  {applications.map((application) => (
                    <article key={application.id} className="space-y-4 p-4 transition-colors hover:bg-soft/70">
                      <div className="flex items-start gap-3">
                        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-mint text-sm font-bold text-forest ring-1 ring-forest/5">{`${application.firstName?.[0] || ""}${application.lastName?.[0] || ""}`.toUpperCase()}</span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-semibold text-deep">
                            {application.firstName} {application.middleName} {application.lastName}
                          </span>
                          <span className="mt-1 block text-xs text-muted">Applied {formatApplicationDate(application.createdAt)}</span>
                          <span className="mt-1 block text-[11px] text-muted">{application.applicationNo}</span>
                        </span>
                        <span className={`inline-flex shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${statusClass(application.status)}`}>{displayStatus(application.status)}</span>
                      </div>
                      <div className="grid grid-cols-1 gap-3 rounded-xl bg-soft p-3 min-[380px]:grid-cols-2">
                        <div className="col-span-full">
                          <p className="text-[10px] font-semibold uppercase tracking-wide text-muted">Previous school / mean grade</p>
                          <p className="mt-1 truncate text-xs font-medium text-deep">
                            {application.previousSchool || "—"}
                          </p>
                          <p className="mt-0.5 text-xs text-muted">Mean score: {application.meanGrade || "—"}</p>
                        </div>
                        <div>
                          <p className="text-[10px] font-semibold uppercase tracking-wide text-muted">Requested class</p>
                          <p className="mt-1 text-xs font-medium text-deep">
                            {application.requestedStream?.classLevel?.name || "—"}
                            {application.requestedStream?.name ? ` · ${application.requestedStream.name}` : ""}
                          </p>
                        </div>
                        <div>
                          <p className="text-[10px] font-semibold uppercase tracking-wide text-muted">Age</p>
                          <p className="mt-1 text-xs font-medium text-deep">{formatAge(application.dateOfBirth)}</p>
                        </div>
                        <div>
                          <p className="text-[10px] font-semibold uppercase tracking-wide text-muted">Academic year</p>
                          <p className="mt-1 text-xs font-medium text-deep">{application.academicYear?.name || "Not set"}</p>
                        </div>
                      </div>
                      <div className="flex flex-wrap justify-end gap-2">
                        <Button variant="outline" size="sm" className="min-h-11 sm:min-h-9" onClick={() => setViewTarget(application)}>
                          <Eye aria-hidden="true" className="size-4" />
                          View
                        </Button>
                        {canManage && ["SUBMITTED", "RESUBMITTED", "UNDER_REVIEW", "WAITLISTED"].includes(application.status) ? (
                          <Button size="sm" className="min-h-11 sm:min-h-9" onClick={() => setViewTarget(application)}>
                            Review application
                          </Button>
                        ) : null}
                        {canManage && application.status === "ACCEPTED" ? (
                          <Button size="sm" className="min-h-11 sm:min-h-9" disabled={enrollMutation.isPending} onClick={() => setEnrollConfirmationTarget(application)}>
                            Enroll
                          </Button>
                        ) : null}
                        {canManage && application.status === "RETURNED" ? (
                          <Button variant="outline" size="sm" className="min-h-11 sm:min-h-9" onClick={() => openResubmitModal(application)}>
                            Resubmit
                          </Button>
                        ) : null}
                      </div>
                    </article>
                  ))}
                </div>
              </>
            ) : search || status ? (
              <div className="grid min-h-[360px] place-items-center px-6 py-12 text-center">
                <div>
                  <p className="text-sm font-semibold text-deep">No applications match these filters.</p>
                  <button
                    type="button"
                    onClick={() => {
                      setSearch("");
                      setStatus("");
                      setPage(1);
                    }}
                    className="mt-2 text-xs font-semibold text-forest underline underline-offset-4 hover:text-forest-dark"
                  >
                    Clear filters
                  </button>
                </div>
              </div>
            ) : (
              <div className="grid min-h-[410px] place-items-center px-6 py-12 text-center">
                <div className="flex max-w-md flex-col items-center">
                  <span className="grid size-12 place-items-center rounded-full bg-[#f0f4ed] text-[#63746a]">
                    <ClipboardList aria-hidden="true" className="size-6" />
                  </span>
                  <h1 className="mt-4 text-sm font-bold text-deep">No applications yet</h1>
                  <p className="mt-1 text-xs leading-5 text-muted">Applications submitted by staff will appear here for review.</p>
                  {canManage ? (
                    <Button className="mt-4" onClick={() => navigate("/admissions/new")}>
                      New application
                      <UserPlus aria-hidden="true" className="size-4" />
                    </Button>
                  ) : null}
                </div>
              </div>
            )}
            {applications.length > 0 ? (
              <footer className="flex flex-col gap-4 border-t border-line bg-page/40 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-5">
                  <p aria-live="polite" className="text-xs text-muted">
                    Showing{" "}
                    <span className="font-semibold text-deep">
                      {(page - 1) * pageSize + 1}–{Math.min(page * pageSize, total)}
                    </span>{" "}
                    of <span className="font-semibold text-deep">{total.toLocaleString()}</span> applications
                  </p>
                  <label className="flex items-center gap-2 text-xs text-muted">
                    Rows per page
                    <select
                      id="admissions-page-size"
                      value={pageSize}
                      onChange={(event) => {
                        setPageSize(Number(event.target.value));
                        setPage(1);
                      }}
                      className="h-11 rounded-lg border border-line bg-white px-2 text-xs font-semibold text-deep outline-none focus:border-forest focus:ring-2 focus:ring-mint sm:h-8"
                    >
                      {APPLICATIONS_PAGE_SIZE_OPTIONS.map((size) => (
                        <option key={size} value={size}>
                          {size}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
                <Pagination page={page} pageCount={totalPages} isFetching={applicationsQuery.isFetching} onPageChange={(nextPage) => setPage(Math.min(Math.max(nextPage, 1), totalPages))} />
              </footer>
            ) : null}
          </section>

          {viewTarget ? (
            <div
              className="fixed inset-0 z-50 grid items-end justify-items-center overflow-y-auto bg-[#091410]/65 p-0 backdrop-blur-sm sm:place-items-center sm:p-6"
              onMouseDown={(event) => event.target === event.currentTarget && setViewTarget(null)}
            >
              <section
                role="dialog"
                aria-modal="true"
                aria-labelledby="application-details-title"
                className="flex max-h-[92dvh] w-full max-w-3xl flex-col overflow-hidden rounded-t-3xl border border-line bg-surface shadow-2xl sm:my-auto sm:max-h-[calc(100dvh-3rem)] sm:rounded-3xl"
              >
                <header className="relative isolate shrink-0 overflow-hidden bg-[linear-gradient(118deg,#123b2b_0%,#1a6b45_68%,#33845a_100%)] px-5 py-4 text-white sm:px-7 sm:py-5">
                  <div aria-hidden="true" className="pointer-events-none absolute -right-12 -top-20 size-52 rounded-full border border-white/10" />
                  <div className="relative flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
                    <div className="flex min-w-0 items-center justify-between gap-3 sm:justify-start">
                      <div className="flex min-w-0 items-center gap-3">
                        <span className="grid size-11 shrink-0 place-items-center rounded-2xl border border-white/15 bg-white/10 text-sm font-bold text-mint-strong sm:size-12">
                          {`${viewTarget.firstName?.[0] || ""}${viewTarget.lastName?.[0] || ""}`.toUpperCase()}
                        </span>
                        <div className="min-w-0">
                          <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-mint-strong">Application details</p>
                          <h2 id="application-details-title" className="mt-1 truncate text-base font-bold sm:text-xl">
                            {viewTarget.firstName} {viewTarget.middleName} {viewTarget.lastName}
                          </h2>
                          <p className="mt-0.5 truncate text-xs text-white/70">{viewTarget.applicationNo}</p>
                        </div>
                      </div>
                      <button
                        type="button"
                        aria-label="Close details"
                        onClick={() => setViewTarget(null)}
                        className="grid size-11 shrink-0 place-items-center rounded-xl border border-white/20 bg-white/10 text-white transition hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white sm:hidden"
                      >
                        <X aria-hidden="true" className="size-4" />
                      </button>
                    </div>
                    <div className="flex shrink-0 items-center justify-between gap-3 sm:justify-end">
                      <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-semibold ${statusClass(viewTarget.status)}`}>
                        <span aria-hidden="true" className="size-1.5 rounded-full bg-current" />
                        {displayStatus(viewTarget.status)}
                      </span>
                      <button
                        type="button"
                        aria-label="Close details"
                        onClick={() => setViewTarget(null)}
                        className="hidden size-9 place-items-center rounded-xl border border-white/20 bg-white/10 text-white transition hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white sm:grid"
                      >
                        <X aria-hidden="true" className="size-4" />
                      </button>
                    </div>
                  </div>
                </header>

                <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-4 sm:p-6">
                  <section aria-labelledby="applicant-info-title">
                    <div className="mb-3 flex items-center justify-between gap-3">
                      <h3 id="applicant-info-title" className="text-sm font-bold text-deep">Applicant information</h3>
                      <span className="text-xs text-muted">Applied {formatApplicationDate(viewTarget.createdAt)}</span>
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2">
                      {viewTarget.status === "ENROLLED" ? (
                        <div className="rounded-2xl border border-success/25 bg-success/5 p-3">
                          <p className="text-[10px] font-semibold uppercase tracking-wide text-muted">
                            Admission number
                          </p>
                          <p className="mt-1 text-sm font-bold text-deep">
                            {viewTarget.studentAdmissionNo || "Not available"}
                          </p>
                        </div>
                      ) : null}
                      <div className="rounded-2xl border border-line bg-page/60 p-3">
                        <p className="text-[10px] font-semibold uppercase tracking-wide text-muted">Requested placement</p>
                        <p className="mt-1 text-sm font-semibold text-deep">{viewTarget.requestedStream?.classLevel?.name || "—"}</p>
                        <p className="mt-0.5 text-xs text-muted">{viewTarget.requestedStream?.name || "Stream not set"} · {viewTarget.academicYear?.name || "Academic year not set"}</p>
                      </div>
                      <div className="rounded-2xl border border-line bg-page/60 p-3">
                        <p className="text-[10px] font-semibold uppercase tracking-wide text-muted">Date of birth · gender</p>
                        <p className="mt-1 text-sm font-semibold text-deep">{viewTarget.dateOfBirth || "—"}</p>
                        <p className="mt-0.5 text-xs text-muted">{displayStatus(viewTarget.gender || "NOT_SET")}</p>
                      </div>
                      <div className="rounded-2xl border border-line bg-page/60 p-3">
                        <p className="text-[10px] font-semibold uppercase tracking-wide text-muted">Applicant age</p>
                        <p className="mt-1 text-sm font-semibold text-deep">{formatAge(viewTarget.dateOfBirth)}</p>
                      </div>
                      <div className="rounded-2xl border border-line bg-page/60 p-3">
                        <p className="text-[10px] font-semibold uppercase tracking-wide text-muted">Birth certificate</p>
                        <p className="mt-1 break-words text-sm font-medium text-deep">{viewTarget.birthCertificateNumber || "—"}</p>
                      </div>
                      {needsPreviousSchoolDetails(viewTarget.requestedStream?.classLevel?.name) ? (
                        <div className="rounded-2xl border border-line bg-page/60 p-3">
                          <p className="text-[10px] font-semibold uppercase tracking-wide text-muted">Previous school · mean score</p>
                          <p className="mt-1 truncate text-sm font-medium text-deep">{viewTarget.previousSchool || "—"}</p>
                          <p className="mt-0.5 text-xs text-muted">Mean score: {viewTarget.meanGrade || "—"}</p>
                        </div>
                      ) : null}
                    </div>
                  </section>

                  <section aria-labelledby="guardian-info-title">
                    <h3 id="guardian-info-title" className="mb-3 text-sm font-bold text-deep">Parent or guardian</h3>
                    <div className="grid gap-3 rounded-2xl border border-line bg-page/60 p-3 sm:grid-cols-2">
                      <div>
                        <p className="text-[10px] font-semibold uppercase tracking-wide text-muted">Name</p>
                        <p className="mt-1 text-sm font-medium text-deep">{[viewTarget.guardianFirstName, viewTarget.guardianMiddleName, viewTarget.guardianLastName].filter(Boolean).join(" ") || "—"}</p>
                      </div>
                      <div>
                        <p className="text-[10px] font-semibold uppercase tracking-wide text-muted">Relationship</p>
                        <p className="mt-1 text-sm font-medium text-deep">{viewTarget.guardianRelation ? displayStatus(viewTarget.guardianRelation) : "—"}</p>
                      </div>
                      <div>
                        <p className="text-[10px] font-semibold uppercase tracking-wide text-muted">Phone</p>
                        {viewTarget.guardianPhone ? (
                          <a className="mt-1 block text-sm font-medium text-forest hover:underline" href={`tel:${viewTarget.guardianPhone}`}>{viewTarget.guardianPhone}</a>
                        ) : (
                          <p className="mt-1 text-sm text-deep">—</p>
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="text-[10px] font-semibold uppercase tracking-wide text-muted">Email</p>
                        {viewTarget.guardianEmail ? (
                          <a className="mt-1 block break-all text-sm font-medium text-forest hover:underline" href={`mailto:${viewTarget.guardianEmail}`}>{viewTarget.guardianEmail}</a>
                        ) : (
                          <p className="mt-1 text-sm text-deep">—</p>
                        )}
                      </div>
                    </div>
                  </section>

                  <section aria-labelledby="application-notes-title">
                    <h3 id="application-notes-title" className="mb-2 text-sm font-bold text-deep">Application notes</h3>
                    <p className="rounded-2xl border border-line bg-page/60 p-3 text-sm leading-6 text-ink">{viewTarget.notes || "No notes added."}</p>
                  </section>

                  <section aria-labelledby="application-documents-title">
                    <div className="mb-2 flex items-center justify-between gap-3">
                      <h3 id="application-documents-title" className="text-sm font-bold text-deep">Supporting documents</h3>
                      {!documentsQuery.isPending ? <span className="text-xs text-muted">{(documentsQuery.data?.data?.items || []).length} files</span> : null}
                    </div>
                    {documentsQuery.isPending ? <p role="status" className="rounded-xl bg-page/60 p-3 text-sm text-muted">Loading documents…</p> : null}
                    {!documentsQuery.isPending && !(documentsQuery.data?.data?.items || []).length ? <p className="rounded-xl bg-page/60 p-3 text-sm text-muted">No supporting documents attached.</p> : null}
                    <ul className="space-y-2">
                      {(documentsQuery.data?.data?.items || []).map((document) => (
                        <li key={document.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-page/60 px-3 py-2.5">
                          <span className="flex min-w-0 items-center gap-2 text-sm">
                            <FileText aria-hidden="true" className="size-4 shrink-0 text-forest" />
                            <span className="truncate">{document.fileName}</span>
                          </span>
                          <Button size="sm" variant="outline" className="min-h-10 shrink-0 sm:min-h-9" onClick={() => downloadDocument(document)}>Preview</Button>
                        </li>
                      ))}
                    </ul>
                  </section>

                  {viewTarget.reviewEvents?.length ? (
                    <section aria-labelledby="application-history-title">
                      <h3 id="application-history-title" className="mb-3 text-sm font-bold text-deep">Review history</h3>
                      <ol className="space-y-3 border-l border-line pl-4">
                        {viewTarget.reviewEvents.map((event) => (
                          <li key={event.id} className="relative rounded-xl bg-page/60 p-3 text-xs">
                            <span aria-hidden="true" className="absolute -left-[1.32rem] top-4 size-2 rounded-full bg-forest ring-4 ring-surface" />
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="font-semibold text-deep">{displayStatus(event.toStatus)}</span>
                              <time className="text-muted" dateTime={event.createdAt}>{new Date(event.createdAt).toLocaleString()}</time>
                            </div>
                            {event.note ? <p className="mt-1 leading-5 text-muted">{event.note}</p> : null}
                          </li>
                        ))}
                      </ol>
                    </section>
                  ) : null}

                  {canManage && transitions[viewTarget.status]?.length ? (
                    <section aria-labelledby="application-review-title" className="rounded-2xl border border-forest/15 bg-mint/20 p-4">
                      <h3 id="application-review-title" className="text-sm font-bold text-deep">Review application</h3>
                      <label className="mt-3 block">
                        <span className="mb-1.5 block text-xs font-semibold text-muted">Review note (required for Returned, Rejected, and Withdrawn)</span>
                        <textarea
                          className={inputClass}
                          rows="2"
                          value={reviewNote}
                          onChange={(event) => {
                            setReviewNote(event.target.value);
                            setReviewNoteError("");
                          }}
                          maxLength={4000}
                          aria-invalid={Boolean(reviewNoteError)}
                          aria-describedby={reviewNoteError ? "application-review-note-error" : undefined}
                        />
                      </label>
                      {reviewNoteError ? <p id="application-review-note-error" role="alert" className="mt-1.5 text-xs text-error">{reviewNoteError}</p> : null}
                      <div className="mt-3 flex flex-wrap gap-2">
                        {transitions[viewTarget.status].map((nextStatus) => (
                          <Button
                            key={nextStatus}
                            size="sm"
                            variant="outline"
                            disabled={reviewMutation.isPending}
                            onClick={() => {
                              const note = reviewNote.trim();
                              if (["RETURNED", "REJECTED", "WITHDRAWN"].includes(nextStatus) && !note) {
                                setReviewNoteError(`A review note is required to ${displayStatus(nextStatus).toLowerCase()} this application.`);
                                return;
                              }
                              reviewMutation.mutate({
                                applicationId: viewTarget.id,
                                nextStatus,
                                note,
                              });
                            }}
                          >
                            {displayStatus(nextStatus)}
                          </Button>
                        ))}
                      </div>
                    </section>
                  ) : null}
                  {canManage && viewTarget.status === "ACCEPTED" ? (
                    <div className="flex justify-end">
                      <Button className="w-full sm:w-auto" disabled={enrollMutation.isPending} onClick={() => setEnrollConfirmationTarget(viewTarget)}>
                        Enroll applicant
                      </Button>
                    </div>
                  ) : null}
                </div>
                <footer className="flex shrink-0 justify-end border-t border-line bg-page/40 px-4 py-3 sm:px-6">
                  <Button variant="outline" className="min-h-11 w-full sm:min-h-10 sm:w-auto" onClick={() => setViewTarget(null)}>Close</Button>
                </footer>
              </section>
            </div>
          ) : null}

          {enrollConfirmationTarget ? (
            <ConfirmationDialog
              title={`Enroll ${enrollConfirmationTarget.firstName} ${enrollConfirmationTarget.lastName}?`}
              description={`Applicant age: ${formatAge(enrollConfirmationTarget.dateOfBirth)}. This will create a student record and update the application status to Enrolled.`}
              confirmLabel="Enroll applicant"
              isPending={enrollMutation.isPending}
              onConfirm={() => enrollMutation.mutate(enrollConfirmationTarget.id)}
              onCancel={() => setEnrollConfirmationTarget(null)}
            />
          ) : null}

          {editTarget ? (
            <div
              className="fixed inset-0 z-50 grid items-end justify-items-center overflow-y-auto bg-[#091410]/65 p-0 backdrop-blur-sm sm:place-items-center sm:p-6"
              onMouseDown={(event) => event.target === event.currentTarget && closeResubmitModal()}
            >
              <form
                role="dialog"
                aria-modal="true"
                aria-labelledby="resubmit-dialog-title"
                onSubmit={submitCorrections}
                className="flex max-h-[92dvh] w-full max-w-3xl flex-col overflow-hidden rounded-t-3xl border border-line bg-surface shadow-2xl sm:my-auto sm:max-h-[calc(100dvh-3rem)] sm:rounded-3xl"
              >
                <header className="relative isolate shrink-0 overflow-hidden bg-[linear-gradient(118deg,#123b2b_0%,#1a6b45_68%,#33845a_100%)] px-5 py-4 text-white sm:px-7 sm:py-5">
                  <div aria-hidden="true" className="pointer-events-none absolute -right-12 -top-20 size-52 rounded-full border border-white/10" />
                  <div className="relative flex items-start justify-between gap-3 sm:gap-4">
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="grid size-11 shrink-0 place-items-center rounded-2xl border border-white/15 bg-white/10 text-sm font-bold text-mint-strong sm:size-12">
                        {`${editTarget.firstName?.[0] || ""}${editTarget.lastName?.[0] || ""}`.toUpperCase()}
                      </span>
                      <div className="min-w-0">
                        <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-mint-strong">
                          {resubmittedApplicationId === editTarget.id ? "Complete resubmission" : "Returned application"}
                        </p>
                        <h2 id="resubmit-dialog-title" className="mt-1 truncate text-sm sm:text-xl">
                          {resubmittedApplicationId === editTarget.id ? "Upload requested documents" : "Review and resubmit"}
                        </h2>
                        <div className="mt-1 min-w-0">
                          <p className="truncate text-base font-bold text-white sm:text-xl">
                            {editTarget.firstName} {editTarget.middleName} {editTarget.lastName}
                          </p>
                          <p className="mt-0.5 truncate text-xs text-white/70">{editTarget.applicationNo}</p>
                        </div>
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <span className="hidden rounded-full border border-white/15 bg-white/10 px-2.5 py-1 text-[10px] font-semibold text-white sm:inline-flex">
                        {formatAge(editTarget.dateOfBirth)}
                      </span>
                      <button
                        type="button"
                        aria-label="Close corrections"
                        onClick={closeResubmitModal}
                        disabled={resubmitMutation.isPending || uploadMutation.isPending || (resubmittedApplicationId === editTarget.id && resubmitDocumentFiles.length > 0)}
                        className="grid size-11 place-items-center rounded-xl border border-white/20 bg-white/10 text-white transition hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white disabled:opacity-40 sm:size-9"
                      >
                        <X aria-hidden="true" className="size-4" />
                      </button>
                    </div>
                  </div>
                  <div className="relative mt-4 flex flex-wrap items-center gap-2 border-t border-white/15 pt-3">
                    <span className="rounded-full bg-amber-300/15 px-2.5 py-1 text-[10px] font-semibold text-amber-100">Returned for corrections</span>
                    <span className="rounded-full border border-white/15 bg-white/10 px-2.5 py-1 text-[10px] font-semibold text-white sm:hidden">
                      {formatAge(editTarget.dateOfBirth)}
                    </span>
                    <span className="text-xs text-white/70">
                      {resubmittedApplicationId === editTarget.id
                        ? "Corrections saved · upload documents to finish"
                        : "Update student details and attach any requested documents"}
                    </span>
                  </div>
                </header>

                <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-4 sm:p-6">
                  {resubmittedApplicationId === editTarget.id ? (
                    <div role="status" className="rounded-xl border border-forest/15 bg-mint/30 px-4 py-3 text-sm text-deep">
                      Corrections have been submitted. Upload the requested files below to complete the resubmission.
                    </div>
                  ) : (
                    <>
                      <section aria-labelledby="resubmit-student-title" className="space-y-3">
                        <div>
                          <h3 id="resubmit-student-title" className="text-sm font-bold text-deep">Student details</h3>
                          <p className="mt-0.5 text-xs text-muted">Update the information requested for correction.</p>
                        </div>
                        <div className="grid gap-3 rounded-2xl border border-line bg-page/50 p-4 sm:grid-cols-2">
                          <TextField label="First name" name="firstName" required defaultValue={editTarget.firstName} />
                          <TextField label="Middle name" name="middleName" defaultValue={editTarget.middleName || ""} />
                          <TextField label="Last name" name="lastName" required defaultValue={editTarget.lastName} />
                          <DatePicker label="Date of birth" name="dateOfBirth" required defaultValue={editTarget.dateOfBirth || ""} maxDate={new Date().toISOString().slice(0, 10)} />
                          {needsPreviousSchoolDetails(editTarget.requestedStream?.classLevel?.name) ? (
                            <>
                              <TextField label="Previous school" name="previousSchool" maxLength={200} defaultValue={editTarget.previousSchool || ""} />
                              <TextField label="Grade 9 mean grade" name="meanGrade" maxLength={50} defaultValue={editTarget.meanGrade || ""} />
                            </>
                          ) : null}
                        </div>
                      </section>

                      <section aria-labelledby="resubmit-identification-title" className="space-y-3">
                        <div>
                          <h3 id="resubmit-identification-title" className="text-sm font-bold text-deep">Identification and placement</h3>
                          <p className="mt-0.5 text-xs text-muted">Check the learner’s identity and requested class.</p>
                        </div>
                        <div className="grid gap-3 rounded-2xl border border-line bg-page/50 p-4 sm:grid-cols-2">
                          <TextField label="Birth certificate number" name="birthCertificateNumber" required defaultValue={editTarget.birthCertificateNumber} />
                          <TextField label="National ID number" name="nationalIdNumber" defaultValue={editTarget.nationalIdNumber || ""} />
                          <TextField label="Passport number" name="passportNumber" defaultValue={editTarget.passportNumber || ""} />
                          <label className="block">
                            <span className="mb-1.5 block text-xs font-semibold text-muted">Gender</span>
                            <select className={inputClass} name="gender" defaultValue={editTarget.gender} required>
                              <option value="FEMALE">Female</option>
                              <option value="MALE">Male</option>
                              <option value="OTHER">Other</option>
                            </select>
                          </label>
                          <div className="rounded-xl border border-line bg-white px-3 py-2.5 sm:col-span-2">
                            <p className="text-[10px] font-semibold uppercase tracking-wide text-muted">Requested placement</p>
                            <p className="mt-1 text-sm font-semibold text-deep">
                              {editTarget.requestedStream?.classLevel?.name || "Class not set"} · {editTarget.requestedStream?.name || "Stream not set"}
                            </p>
                          </div>
                        </div>
                      </section>

                      <section aria-labelledby="resubmit-notes-title" className="space-y-3">
                        <div>
                          <h3 id="resubmit-notes-title" className="text-sm font-bold text-deep">Additional notes</h3>
                          <p className="mt-0.5 text-xs text-muted">Include any context to support the updated application.</p>
                        </div>
                        <textarea className={inputClass} name="notes" rows="3" defaultValue={editTarget.notes || ""} />
                      </section>
                    </>
                  )}

                  <section className="space-y-3 rounded-2xl border border-line bg-page/50 p-4" aria-labelledby="resubmit-documents-title">
                    <div className="flex flex-wrap items-center gap-3">
                      <div className="min-w-0">
                        <h3 id="resubmit-documents-title" className="text-sm font-bold text-deep">Supporting documents</h3>
                        <p className="mt-0.5 text-xs text-muted">Add documents requested by the reviewer. PDF, JPG, PNG, or WebP · up to 10 MB each.</p>
                      </div>
                      <Button type="button" variant="outline" className="w-full shrink-0 sm:ml-auto sm:w-auto" disabled={resubmitMutation.isPending || uploadMutation.isPending} onClick={() => resubmitDocumentInputRef.current?.click()}>
                        <Upload aria-hidden="true" className="size-4" />
                        Add documents
                      </Button>
                    </div>
                    <input
                      ref={resubmitDocumentInputRef}
                      type="file"
                      multiple
                      accept=".pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/jpeg,image/png,image/webp"
                      className="sr-only"
                      onChange={(event) => {
                        addResubmitDocuments(event.target.files || []);
                        event.target.value = "";
                      }}
                    />
                    {resubmitDocumentFiles.length ? (
                      <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-white" aria-label="Selected resubmission documents">
                        {resubmitDocumentFiles.map((document) => (
                          <li key={document.key} className="flex items-center gap-2 px-3 py-2.5 sm:gap-3">
                            <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-mint/50 text-forest">
                              <FileText aria-hidden="true" className="size-4" />
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-xs font-semibold text-deep">{document.file.name}</span>
                              <span className="text-[10px] text-muted">{(document.file.size / 1024 / 1024).toFixed(2)} MB</span>
                            </span>
                            <button type="button" onClick={() => openDocumentPreview(document)} className="min-h-10 rounded-lg px-2.5 py-1 text-xs font-semibold text-forest hover:bg-mint/40 sm:min-h-8">
                              Preview
                            </button>
                            <button
                              type="button"
                              aria-label={`Remove ${document.file.name}`}
                              disabled={resubmitMutation.isPending || uploadMutation.isPending}
                              onClick={() => setResubmitDocumentFiles((current) => current.filter((item) => item.key !== document.key))}
                              className="grid size-10 place-items-center rounded-lg text-muted transition hover:bg-page hover:text-error disabled:opacity-50 sm:size-8"
                            >
                              <X aria-hidden="true" className="size-4" />
                            </button>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="rounded-xl border border-dashed border-line bg-white/70 px-4 py-5 text-center text-xs text-muted">
                        No additional documents selected.
                      </p>
                    )}
                  </section>
                </div>

                <footer className="flex shrink-0 flex-col-reverse gap-2 border-t border-line bg-page/40 px-4 py-3 sm:flex-row sm:justify-end sm:px-6">
                  <Button type="button" variant="outline" className="min-h-11 w-full sm:min-h-10 sm:w-auto" disabled={resubmitMutation.isPending || uploadMutation.isPending || (resubmittedApplicationId === editTarget.id && resubmitDocumentFiles.length > 0)} onClick={closeResubmitModal}>
                    Cancel
                  </Button>
                  <Button type="submit" className="min-h-11 w-full sm:min-h-10 sm:w-auto" disabled={resubmitMutation.isPending || uploadMutation.isPending}>
                    {resubmitMutation.isPending
                      ? "Submitting corrections…"
                      : uploadMutation.isPending
                        ? "Uploading documents…"
                        : resubmittedApplicationId === editTarget.id
                          ? resubmitDocumentFiles.length ? "Retry document upload" : "Finish resubmission"
                          : "Resubmit corrections"}
                  </Button>
                </footer>
              </form>
            </div>
          ) : null}
        </>
      )}
      {previewDocument && previewUrl ? (
        <div
          className="fixed inset-0 z-[60] grid items-end justify-items-center overflow-hidden bg-[#091410]/70 p-0 backdrop-blur-sm sm:place-items-center sm:p-6"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              closeDocumentPreview();
            }
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="admission-document-preview-title"
            className="flex h-[94dvh] max-h-[94dvh] w-full max-w-5xl flex-col overflow-hidden rounded-t-3xl border border-line bg-white shadow-2xl sm:h-[calc(100dvh-3rem)] sm:max-h-[calc(100dvh-3rem)] sm:rounded-2xl"
          >
            <header className="flex shrink-0 items-center justify-between gap-3 border-b border-line px-4 py-3 sm:gap-4 sm:px-6">
              <div className="min-w-0">
                <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-forest">Supporting document</p>
                <h2 id="admission-document-preview-title" className="mt-1 truncate text-base font-semibold text-deep">
                  {previewDocument.name || previewDocument.file.name}
                </h2>
                <p className="truncate text-xs text-muted">{previewDocument.file.name}</p>
                {applicantDateOfBirth ? <p className="text-xs text-muted">Applicant age: {formatAge(applicantDateOfBirth)}</p> : null}
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <a href={previewUrl} download={previewDocument.file.name} className="inline-flex h-11 min-w-11 items-center justify-center gap-2 rounded-lg border border-line px-3 text-xs font-semibold text-forest transition hover:bg-mint/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest sm:h-9 sm:min-w-0">
                  <Download aria-hidden="true" className="size-4" />
                  <span className="hidden sm:inline">Download</span>
                </a>
                <button type="button" aria-label="Close document preview" onClick={closeDocumentPreview} className="grid size-11 shrink-0 place-items-center rounded-lg border border-line text-muted hover:bg-page sm:size-9">
                  <X aria-hidden="true" className="size-4" />
                </button>
              </div>
            </header>
            <div className="min-h-0 flex-1 bg-page p-2 sm:p-4">
              {previewDocument.file.type === "application/pdf" ? (
                <iframe title={`Preview of ${previewDocument.name || previewDocument.file.name}`} src={previewUrl} className="h-full min-h-0 w-full rounded-lg bg-white" />
              ) : (
                <div className="grid h-full place-items-center overflow-auto rounded-lg bg-page p-2">
                  <img src={previewUrl} alt={previewDocument.name || previewDocument.file.name} className="max-h-full max-w-full object-contain" />
                </div>
              )}
            </div>
          </section>
        </div>
      ) : null}
    </PageContainer>
  );
}
