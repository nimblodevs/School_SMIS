import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  BookOpen,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  ClipboardList,
  Eye,
  FileText,
  GraduationCap,
  Plus,
  Search,
  Sparkles,
  Upload,
  UserPlus,
  X,
} from "lucide-react";
import { Button } from "../../components/ui/Button.jsx";
import { DatePicker } from "../../components/ui/DatePicker.jsx";
import { useAuth } from "../../lib/useAuth.js";
import { listSchools } from "../../lib/schoolApi.js";
import {
  academicsApi,
  admissionsApi,
  storageApi,
} from "../../lib/admissionsApi.js";
import {
  notifyError,
  notifySuccess,
  notifyWarning,
} from "../../lib/notifications.js";

const statuses = [
  "SUBMITTED",
  "RESUBMITTED",
  "UNDER_REVIEW",
  "RETURNED",
  "ACCEPTED",
  "WAITLISTED",
  "REJECTED",
  "WITHDRAWN",
  "ENROLLED",
];
const transitions = {
  SUBMITTED: ["UNDER_REVIEW", "RETURNED", "ACCEPTED", "WAITLISTED", "REJECTED", "WITHDRAWN"],
  RESUBMITTED: ["UNDER_REVIEW", "RETURNED", "ACCEPTED", "WAITLISTED", "REJECTED", "WITHDRAWN"],
  UNDER_REVIEW: ["RETURNED", "ACCEPTED", "WAITLISTED", "REJECTED", "WITHDRAWN"],
  WAITLISTED: ["UNDER_REVIEW", "RETURNED", "ACCEPTED", "REJECTED", "WITHDRAWN"],
};
const inputClass =
  "w-full rounded-lg border border-line bg-white px-3 py-2.5 text-sm text-deep outline-none focus:border-forest focus:ring-4 focus:ring-mint/40";

function displayStatus(status) {
  return status.replaceAll("_", " ").toLowerCase().replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function statusClass(status) {
  if (["ACCEPTED", "ENROLLED"].includes(status))
    return "bg-emerald-50 text-emerald-800";
  if (["REJECTED", "WITHDRAWN"].includes(status))
    return "bg-rose-50 text-rose-800";
  if (status === "WAITLISTED") return "bg-amber-50 text-amber-800";
  if (status === "RETURNED") return "bg-orange-50 text-orange-800";
  return "bg-sky-50 text-sky-800";
}

function ErrorMessage({ error }) {
  return error ? (
    <p
      role="alert"
      className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
    >
      {error.message}
    </p>
  ) : null;
}

function TextField({ label, name, required = false, defaultValue, type = "text" }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs font-semibold text-muted">
        {label}
      </span>
      <input
        className={inputClass}
        name={name}
        type={type}
        required={required}
        defaultValue={defaultValue}
      />
    </label>
  );
}

export function AdmissionsPage() {
  const user = useAuth((state) => state.user);
  const queryClient = useQueryClient();
  const location = useLocation();
  const navigate = useNavigate();
  const isNewPage = location.pathname.endsWith("/new");
  const isPlatformAdmin = user?.role === "SUPER_ADMIN" && !user.isImpersonated;
  const canManage =
    ["ADMIN", "SUPER_ADMIN", "BRANCH_ADMIN", "MANAGER"].includes(user?.role) ||
    (user?.role === "STAFF" && user?.modulePermissions?.includes("STUDENTS"));
  const [selectedSchoolId, setSelectedSchoolId] = useState(() => (
    isPlatformAdmin
      ? window.sessionStorage.getItem("schoolSmisSupportSchoolId") || ""
      : user?.schoolId || ""
  ));
  const [status, setStatus] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [viewTarget, setViewTarget] = useState(null);
  const [editTarget, setEditTarget] = useState(null);
  const [reviewNote, setReviewNote] = useState("");
  const [documentFiles, setDocumentFiles] = useState([]);
  const [documentError, setDocumentError] = useState("");
  const [createdApplicationId, setCreatedApplicationId] = useState("");
  const hasShownAcademicWarning = useRef(false);

  const schoolsQuery = useQuery({
    queryKey: ["schools", "admissions-selector"],
    queryFn: () => listSchools({ pageSize: 100 }),
    enabled: isPlatformAdmin,
  });
  const schoolOptions = useMemo(
    () => schoolsQuery.data?.data?.schools || [],
    [schoolsQuery.data],
  );
  const selectedSchoolIsValid = schoolOptions.some(
    ({ id }) => id === selectedSchoolId,
  );
  const schoolId = isPlatformAdmin
    ? selectedSchoolIsValid
      ? selectedSchoolId
      : schoolOptions[0]?.id || selectedSchoolId
    : user?.schoolId || "";
  useEffect(() => {
    if (isPlatformAdmin && schoolId)
      window.sessionStorage.setItem("schoolSmisSupportSchoolId", schoolId);
  }, [isPlatformAdmin, schoolId]);

  const applicationsQuery = useQuery({
    queryKey: ["tenant", schoolId, "admission-applications", status, search, page],
    queryFn: () =>
      admissionsApi.list({
        schoolId,
        page,
        pageSize: 5,
        ...(status ? { status } : {}),
        ...(search.trim() ? { search: search.trim() } : {}),
      }),
    enabled: Boolean(schoolId && !isNewPage),
  });
  const yearsQuery = useQuery({
    queryKey: ["tenant", schoolId, "admission-years"],
    queryFn: () => academicsApi.listYears(schoolId),
    enabled: Boolean(schoolId && canManage && isNewPage),
  });
  const classesQuery = useQuery({
    queryKey: ["tenant", schoolId, "admission-classes"],
    queryFn: () => academicsApi.listClasses(schoolId),
    enabled: Boolean(schoolId && canManage && isNewPage),
  });
  const documentsQuery = useQuery({
    queryKey: [
      "tenant",
      schoolId,
      "admission-application-documents",
      viewTarget?.id,
    ],
    queryFn: () =>
      storageApi.getEntityFiles(
        "ADMISSION_APPLICATION_DOCUMENT",
        viewTarget.id,
        schoolId,
      ),
    enabled: Boolean(schoolId && viewTarget?.id),
  });

  useEffect(() => {
    if (schoolsQuery.error) {
      notifyError(schoolsQuery.error, {
        description: "Available schools could not be loaded. Try refreshing the page.",
      });
    }
  }, [schoolsQuery.error]);

  useEffect(() => {
    if (applicationsQuery.error) {
      notifyError(applicationsQuery.error, {
        description: "Applications could not be loaded. Check your connection and try again.",
      });
    }
  }, [applicationsQuery.error]);

  useEffect(() => {
    if (yearsQuery.error || classesQuery.error) {
      notifyError(yearsQuery.error || classesQuery.error, {
        description: "Academic setup could not be loaded. Review academic years and class streams, then try again.",
      });
    }
  }, [yearsQuery.error, classesQuery.error]);

  useEffect(() => {
    if (documentsQuery.error) {
      notifyError(documentsQuery.error, {
        description: "Supporting documents could not be loaded. Close and reopen the application to retry.",
      });
    }
  }, [documentsQuery.error]);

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
    mutationFn: ({ applicationId, documents }) =>
      storageApi.uploadEntityFiles(applicationId, documents, schoolId),
    onSuccess: async () => {
      await invalidateAdmissions();
      setDocumentFiles([]);
      setDocumentError("");
      setCreatedApplicationId("");
      notifySuccess("Application submitted.", {
        description: "The application and supporting documents were saved.",
      });
      navigate("/admissions");
    },
    onError: (error) =>
      notifyError(error, {
        description: createdApplicationId
          ? "The application is saved, but document upload failed. Retry the upload before leaving this page."
          : "Supporting documents could not be uploaded. Check the files and try again.",
      }),
  });
  const reviewMutation = useMutation({
    mutationFn: ({ applicationId, nextStatus, note }) =>
      admissionsApi.review(
        applicationId,
        { status: nextStatus, ...(note ? { note } : {}) },
        schoolId,
      ),
    onSuccess: async (_result, { nextStatus }) => {
      await invalidateAdmissions();
      setViewTarget(null);
      setReviewNote("");
      notifySuccess("Application status updated.", {
        description: `The application is now ${displayStatus(nextStatus)}.`,
      });
    },
    onError: (error) =>
      notifyError(error, {
        description: "The application status was not changed. Refresh the application and try again.",
      }),
  });
  const resubmitMutation = useMutation({
    mutationFn: ({ applicationId, body }) =>
      admissionsApi.resubmit(applicationId, body, schoolId),
    onSuccess: async () => {
      await invalidateAdmissions();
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
      notifySuccess("Applicant enrolled.", {
        description: "A student record has been created.",
      });
    },
    onError: (error) =>
      notifyError(error, {
        description: "The applicant was not enrolled. Refresh the application and try again.",
      }),
  });

  const years = yearsQuery.data?.data?.items || [];
  const classLevels = useMemo(
    () => classesQuery.data?.data?.items || [],
    [classesQuery.data],
  );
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
  const needsAcademicSetup = !years.length || !streams.length;

  useEffect(() => {
    if (!isNewPage) {
      hasShownAcademicWarning.current = false;
      return;
    }
    if (
      yearsQuery.isPending ||
      classesQuery.isPending ||
      yearsQuery.error ||
      classesQuery.error
    ) {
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
  }, [
    isNewPage,
    yearsQuery.isPending,
    classesQuery.isPending,
    yearsQuery.error,
    classesQuery.error,
    needsAcademicSetup,
  ]);
  const applications = applicationsQuery.data?.data || [];
  const pagination = applicationsQuery.data?.pagination;
  const totalPages = pagination?.totalPages || 1;
  const total = pagination?.total || 0;

  function addDocuments(files) {
    const selected = [...files];
    const allowed = new Set([
      "application/pdf",
      "image/jpeg",
      "image/png",
      "image/webp",
    ]);
    const invalid = selected.find(
      (file) => !allowed.has(file.type) || file.size > 10 * 1024 * 1024,
    );
    if (invalid) {
      const message = invalid.size > 10 * 1024 * 1024
        ? `${invalid.name} exceeds the 10 MB limit. Choose a smaller file.`
        : `${invalid.name} is not supported. Choose a PDF, JPG, PNG, or WebP file.`;
      setDocumentError(message);
      notifyWarning(message, {
        description: "Each supporting file must be an allowed type and no larger than 10 MB.",
      });
      return;
    }
    setDocumentError("");
    setDocumentFiles((current) => [
      ...current,
      ...selected.map((file) => ({
        file,
        name: file.name.replace(/\.[^.]+$/, ""),
      })),
    ]);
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
    const values = Object.fromEntries(new FormData(event.currentTarget));
    const hasGuardian = Boolean(
      values.guardianFirstName ||
        values.guardianLastName ||
        values.guardianPhone ||
        values.guardianNationalIdNumber,
    );
    if (
      hasGuardian &&
      (!values.guardianFirstName ||
        !values.guardianLastName ||
        !values.guardianPhone ||
        !values.guardianRelation)
    ) {
      const message =
        "Complete the guardian's first and last name, phone number, and relationship, or leave the guardian details blank.";
      setDocumentError(message);
      notifyWarning(message);
      return;
    }
    setDocumentError("");
    createMutation.mutate({
      academicYearId: values.academicYearId,
      requestedStreamId: values.requestedStreamId,
      firstName: values.firstName.trim(),
      middleName: values.middleName.trim() || undefined,
      lastName: values.lastName.trim(),
      nationalIdNumber: values.nationalIdNumber.trim() || undefined,
      birthCertificateNumber: values.birthCertificateNumber.trim(),
      passportNumber: values.passportNumber.trim() || undefined,
      dateOfBirth: values.dateOfBirth,
      gender: values.gender,
      ...(hasGuardian
        ? {
            guardian: {
              firstName: values.guardianFirstName.trim(),
              middleName: values.guardianMiddleName.trim() || undefined,
              lastName: values.guardianLastName.trim(),
              phone: values.guardianPhone.trim(),
              email: values.guardianEmail.trim() || undefined,
              relation: values.guardianRelation,
              nationalIdNumber:
                values.guardianNationalIdNumber.trim() || undefined,
              passportNumber:
                values.guardianPassportNumber.trim() || undefined,
            },
          }
        : {}),
      notes: values.notes.trim() || undefined,
    });
  }

  function submitCorrections(event) {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(event.currentTarget));
    const app = editTarget;
    const hasGuardian = Boolean(
      app.guardianFirstName && app.guardianLastName && app.guardianPhone,
    );
    resubmitMutation.mutate({
      applicationId: app.id,
      body: {
        firstName: values.firstName.trim(),
        middleName: values.middleName.trim() || undefined,
        lastName: values.lastName.trim(),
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
    const opened = window.open("", "_blank");
    try {
      const url = await storageApi.downloadDocument(
        viewTarget.id,
        document.id,
        schoolId,
      );
      if (opened) {
        opened.opener = null;
        opened.location = url;
      } else {
        window.location.assign(url);
      }
    } catch (error) {
      opened?.close();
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
    <div className="mx-auto max-w-7xl space-y-5 pb-8">
      {isPlatformAdmin ? (
        <label className="block max-w-md">
          <span className="mb-1.5 block text-xs font-semibold text-muted">School</span>
          <select
            className={inputClass}
            value={schoolId}
            onChange={(event) => {
              setSelectedSchoolId(event.target.value);
              window.sessionStorage.setItem(
                "schoolSmisSupportSchoolId",
                event.target.value,
              );
            }}
            disabled={schoolsQuery.isPending}
          >
            <option value="">Select a school</option>
            {schoolOptions.map((school) => (
              <option key={school.id} value={school.id}>
                {school.schoolName}
              </option>
            ))}
          </select>
        </label>
      ) : null}

      {isNewPage ? (
        <section className="overflow-hidden rounded-2xl border border-line bg-white shadow-[0_18px_50px_-36px_rgba(13,47,34,0.45)]">
          <header className="relative isolate overflow-hidden bg-[linear-gradient(118deg,#123b2b_0%,#1a6b45_68%,#33845a_100%)] px-5 py-6 text-white sm:px-7">
            <div aria-hidden="true" className="pointer-events-none absolute -right-12 -top-24 size-64 rounded-full border border-white/10" />
            <div aria-hidden="true" className="pointer-events-none absolute -right-1 top-4 size-36 rounded-full bg-white/[0.06] blur-2xl" />
            <div className="relative flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <span className="grid size-11 shrink-0 place-items-center rounded-xl border border-white/15 bg-white/10 text-mint-strong">
                  <UserPlus className="size-5" />
                </span>
                <div>
                  <p className="mb-1 text-[10px] font-bold uppercase tracking-[0.18em] text-mint-strong">Admissions · New record</p>
                  <h1 className="text-xl font-bold tracking-tight sm:text-2xl">Create an application</h1>
                  <p className="mt-1 max-w-xl text-sm text-white/75">
                    Capture the learner profile, guardian contact, and required documents.
                  </p>
                </div>
              </div>
              <Button
                variant="outline"
                className="border-white/25 bg-white/10 text-white hover:bg-white/15"
                onClick={() => navigate("/admissions")}
              >
                <ArrowLeft className="size-4" /> Application register
              </Button>
            </div>
            <div className="relative mt-6 grid gap-2 border-t border-white/15 pt-4 sm:grid-cols-3">
              {[
                { icon: BookOpen, title: "Applicant profile", detail: "Identity and placement" },
                { icon: CheckCircle2, title: "Guardian details", detail: "Optional contact record" },
                { icon: FileText, title: "Supporting files", detail: "Attach documents securely" },
              ].map(({ icon: Icon, title, detail }, index) => (
                <div key={title} className="flex items-center gap-2.5">
                  <span className="grid size-8 place-items-center rounded-full bg-white/10 text-mint-strong">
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
          <form onSubmit={submitApplication} className="space-y-5 p-5 sm:p-7">
            {createdApplicationId ? (
              <p role="status" className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
                Application saved. Retry the document upload or return to the register.
              </p>
            ) : null}
            <fieldset disabled={Boolean(createdApplicationId)} className="space-y-4 rounded-xl border border-line bg-soft/60 p-4 sm:p-5">
              <legend className="px-1 text-sm font-bold text-deep">01 · Application and student details</legend>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <label className="block">
                  <span className="mb-1.5 block text-xs font-semibold text-muted">Academic year</span>
                  <select className={inputClass} name="academicYearId" required defaultValue="">
                    <option value="">Select academic year</option>
                    {years.map((year) => <option key={year.id} value={year.id}>{year.name}</option>)}
                  </select>
                </label>
                <label className="block">
                  <span className="mb-1.5 block text-xs font-semibold text-muted">Requested class and stream</span>
                  <select className={inputClass} name="requestedStreamId" required defaultValue="">
                    <option value="">Select class stream</option>
                    {streams.map((stream) => (
                      <option key={stream.id} value={stream.id}>
                        {stream.levelName} · {stream.name}
                      </option>
                    ))}
                  </select>
                </label>
                <TextField label="First name" name="firstName" required />
                <TextField label="Middle name" name="middleName" />
                <TextField label="Last name" name="lastName" required />
                <TextField label="Birth certificate number" name="birthCertificateNumber" required />
                <TextField label="National ID number" name="nationalIdNumber" />
                <TextField label="Passport number" name="passportNumber" />
                <DatePicker
                  label="Date of birth"
                  name="dateOfBirth"
                  required
                  maxDate={new Date().toISOString().slice(0, 10)}
                />
                <label className="block">
                  <span className="mb-1.5 block text-xs font-semibold text-muted">Gender</span>
                  <select className={inputClass} name="gender" required defaultValue="">
                    <option value="">Select gender</option>
                    <option value="FEMALE">Female</option>
                    <option value="MALE">Male</option>
                    <option value="OTHER">Other</option>
                  </select>
                </label>
              </div>
            </fieldset>
            <fieldset disabled={Boolean(createdApplicationId)} className="space-y-4 rounded-xl border border-line bg-soft/60 p-4 sm:p-5">
              <legend className="px-1 text-sm font-bold text-deep">02 · Parent or guardian (optional)</legend>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <TextField label="First name" name="guardianFirstName" />
                <TextField label="Middle name" name="guardianMiddleName" />
                <TextField label="Last name" name="guardianLastName" />
                <TextField label="Phone number" name="guardianPhone" />
                <TextField label="Email" name="guardianEmail" type="email" />
                <label className="block rounded-xl border border-line bg-soft/60 p-4 sm:p-5">
                  <span className="mb-1.5 block text-xs font-semibold text-muted">Relationship</span>
                  <select className={inputClass} name="guardianRelation" defaultValue="">
                    <option value="">Select relationship</option>
                    <option value="MOTHER">Mother</option>
                    <option value="FATHER">Father</option>
                    <option value="GUARDIAN">Guardian</option>
                  </select>
                </label>
                <TextField label="National ID number" name="guardianNationalIdNumber" />
                <TextField label="Passport number" name="guardianPassportNumber" />
              </div>
            </fieldset>
            <label className="block">
              <span className="mb-1.5 block text-xs font-semibold text-muted">Notes</span>
              <textarea className={inputClass} name="notes" rows="3" disabled={Boolean(createdApplicationId)} />
            </label>
            <div className="space-y-3 rounded-xl border border-dashed border-forest/25 bg-mint/35 p-4 sm:p-5">
              <div>
                <h2 className="text-sm font-bold text-deep">Supporting documents</h2>
                <p className="mt-1 text-xs text-muted">PDF, JPG, PNG, or WebP; maximum 10 MB each.</p>
              </div>
              <label className="flex cursor-pointer items-center gap-2 text-sm font-semibold text-forest">
                <Upload className="size-4" /> Add documents
                <input
                  className="sr-only"
                  type="file"
                  multiple
                  accept=".pdf,.jpg,.jpeg,.png,.webp"
                  disabled={Boolean(createdApplicationId)}
                  onChange={(event) => {
                    addDocuments(event.target.files || []);
                    event.target.value = "";
                  }}
                />
              </label>
              {documentFiles.map((document, index) => (
                <div key={`${document.file.name}-${index}`} className="flex flex-wrap items-center gap-3 rounded-lg bg-page p-3">
                  <FileText className="size-4 text-forest" />
                  <span className="min-w-0 flex-1 truncate text-sm">{document.file.name}</span>
                  <input
                    className="max-w-56 rounded-md border border-line px-2 py-1 text-sm"
                    aria-label={`Document name for ${document.file.name}`}
                    value={document.name}
                    onChange={(event) =>
                      setDocumentFiles((current) =>
                        current.map((item, itemIndex) =>
                          itemIndex === index
                            ? { ...item, name: event.target.value }
                            : item,
                        ),
                      )
                    }
                    disabled={Boolean(createdApplicationId)}
                  />
                  {!createdApplicationId ? (
                    <button
                      type="button"
                      aria-label={`Remove ${document.file.name}`}
                      onClick={() =>
                        setDocumentFiles((current) =>
                          current.filter((_, itemIndex) => itemIndex !== index),
                        )
                      }
                    >
                      <X className="size-4" />
                    </button>
                  ) : null}
                </div>
              ))}
              <ErrorMessage error={documentError ? { message: documentError } : null} />
            </div>
            <div className="flex flex-wrap justify-end gap-3">
              {createdApplicationId ? (
                <Button
                  type="button"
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
                <Button
                  type="submit"
                  disabled={
                    createMutation.isPending ||
                    uploadMutation.isPending ||
                    !years.length ||
                    !streams.length
                  }
                >
                  <UserPlus className="size-4" />
                  {createMutation.isPending || uploadMutation.isPending
                    ? "Submitting…"
                    : "Submit application"}
                </Button>
              )}
            </div>
          </form>
        </section>
      ) : (
        <>
          <section className="relative isolate overflow-hidden rounded-2xl bg-[linear-gradient(118deg,#123b2b_0%,#1a6b45_68%,#33845a_100%)] px-5 py-6 text-white shadow-[0_18px_50px_-36px_rgba(13,47,34,0.65)] sm:px-7">
            <div aria-hidden="true" className="pointer-events-none absolute -right-12 -top-24 size-64 rounded-full border border-white/10" />
            <div aria-hidden="true" className="pointer-events-none absolute right-28 top-4 size-36 rounded-full bg-white/[0.06] blur-2xl" />
            <div className="relative flex flex-wrap items-center justify-between gap-5">
              <div className="flex items-start gap-3">
                <span className="grid size-11 place-items-center rounded-xl border border-white/15 bg-white/10 text-mint-strong">
                  <ClipboardList className="size-5" />
                </span>
                <div>
                  <p className="mb-1 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.18em] text-mint-strong">
                    <Sparkles className="size-3" /> Admissions workspace
                  </p>
                  <h1 className="text-xl font-bold tracking-tight sm:text-2xl">Student applications</h1>
                  <p className="mt-1 max-w-xl text-sm text-white/75">
                    Keep every application moving, from first review to enrollment.
                  </p>
                </div>
              </div>
            {canManage ? (
              <div className="flex flex-wrap gap-2">
                <Button
                  variant="outline"
                  className="border-white/25 bg-white/10 text-white hover:bg-white/15"
                  onClick={() => navigate("/admissions/academic-years")}
                >
                  <GraduationCap className="size-4" /> Academic years
                </Button>
                <Button
                  className="bg-white text-forest shadow-sm hover:bg-mint"
                  onClick={() => navigate("/admissions/new")}
                >
                  <Plus className="size-4" /> New application
                </Button>
              </div>
            ) : null}
            </div>
            <div className="relative mt-6 flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-white/15 pt-4 text-xs text-white/75">
              <span className="inline-flex items-center gap-2">
                <CalendarDays className="size-4 text-mint-strong" />
                {total} {total === 1 ? "application" : "applications"} in this view
              </span>
              <span className="inline-flex items-center gap-2">
                <CheckCircle2 className="size-4 text-mint-strong" />
                {applications.filter(({ status: itemStatus }) => itemStatus === "ACCEPTED").length} accepted on this page
              </span>
              <span className="inline-flex items-center gap-2">
                <BookOpen className="size-4 text-mint-strong" />
                Page {page} of {totalPages}
              </span>
            </div>
          </section>

          <section className="overflow-hidden rounded-2xl border border-line bg-white shadow-[0_12px_36px_-30px_rgba(13,47,34,0.45)]">
            <div className="flex flex-wrap items-center gap-3 border-b border-line bg-soft/70 p-4 sm:px-5">
              <label className="relative min-w-56 flex-1">
                <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
                <input
                  className={`${inputClass} pl-9`}
                  aria-label="Search applications"
                  placeholder="Search applicants or application number"
                  value={search}
                  onChange={(event) => {
                    setSearch(event.target.value);
                    setPage(1);
                  }}
                />
              </label>
              <label className="flex items-center gap-2 text-xs font-semibold text-muted">
                Status
                <select
                  className={`${inputClass} w-auto min-w-40`}
                  aria-label="Filter by status"
                  value={status}
                  onChange={(event) => {
                    setStatus(event.target.value);
                    setPage(1);
                  }}
                >
                  <option value="">All statuses</option>
                  {statuses.map((item) => <option key={item} value={item}>{displayStatus(item)}</option>)}
                </select>
              </label>
            </div>
            {applicationsQuery.isPending ? (
              <p role="status" className="p-6 text-sm text-muted">Loading applications…</p>
            ) : applications.length ? (
              <div className="divide-y divide-line">
                {applications.map((application) => (
                  <article key={application.id} className="group flex flex-wrap items-center gap-4 p-4 transition-colors hover:bg-soft/70 sm:px-5">
                    <div className="grid size-10 shrink-0 place-items-center rounded-xl bg-mint text-sm font-bold text-forest ring-1 ring-forest/5">
                      {`${application.firstName?.[0] || ""}${application.lastName?.[0] || ""}`.toUpperCase()}
                    </div>
                    <div className="min-w-48 flex-1">
                      <p className="font-semibold text-deep">
                        {application.firstName} {application.middleName} {application.lastName}
                      </p>
                      <p className="mt-1 text-xs text-muted">
                        {application.applicationNo} · {application.requestedStream?.classLevel?.name} {application.requestedStream?.name}
                      </p>
                      <p className="mt-1 text-[11px] text-muted/80">
                        {application.academicYear?.name || "Academic year not set"}
                      </p>
                    </div>
                    <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${statusClass(application.status)}`}>
                      {displayStatus(application.status)}
                    </span>
                    <div className="flex items-center gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setViewTarget(application)}
                      >
                        <Eye className="size-4" /> View
                      </Button>
                      {canManage && application.status === "RETURNED" ? (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setEditTarget(application)}
                        >
                          Resubmit
                        </Button>
                      ) : null}
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <p className="p-8 text-center text-sm text-muted">
                {search || status ? "No applications match these filters." : "No student applications yet."}
              </p>
            )}
            <footer className="flex items-center justify-between border-t border-line px-4 py-3 text-xs text-muted">
              <span>{total ? `${(page - 1) * 5 + 1}–${Math.min(page * 5, total)} of ${total}` : "0 applications"}</span>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  aria-label="Previous page"
                  disabled={page <= 1 || applicationsQuery.isFetching}
                  onClick={() => setPage((value) => value - 1)}
                >
                  <ChevronLeft className="size-4" />
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  aria-label="Next page"
                  disabled={page >= totalPages || applicationsQuery.isFetching}
                  onClick={() => setPage((value) => value + 1)}
                >
                  <ChevronRight className="size-4" />
                </Button>
              </div>
            </footer>
          </section>

          {viewTarget ? (
            <div className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4" onMouseDown={(event) => event.target === event.currentTarget && setViewTarget(null)}>
              <section role="dialog" aria-modal="true" aria-labelledby="application-details-title" className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl bg-white p-5 shadow-xl">
                <header className="flex items-start justify-between gap-3">
                  <div>
                    <h2 id="application-details-title" className="text-lg font-bold text-deep">Application details</h2>
                    <p className="mt-1 text-sm text-muted">{viewTarget.applicationNo}</p>
                  </div>
                  <button type="button" aria-label="Close details" onClick={() => setViewTarget(null)}><X className="size-5" /></button>
                </header>
                <div className="mt-5 grid gap-3 text-sm sm:grid-cols-2">
                  <p><span className="text-muted">Applicant</span><br />{viewTarget.firstName} {viewTarget.middleName} {viewTarget.lastName}</p>
                  <p><span className="text-muted">Status</span><br />{displayStatus(viewTarget.status)}</p>
                  <p><span className="text-muted">Academic year</span><br />{viewTarget.academicYear?.name || "—"}</p>
                  <p><span className="text-muted">Requested class</span><br />{viewTarget.requestedStream?.classLevel?.name} · {viewTarget.requestedStream?.name}</p>
                  <p><span className="text-muted">Date of birth</span><br />{viewTarget.dateOfBirth || "—"}</p>
                  <p><span className="text-muted">Birth certificate</span><br />{viewTarget.birthCertificateNumber || "—"}</p>
                  <p><span className="text-muted">Guardian</span><br />{[viewTarget.guardianFirstName, viewTarget.guardianMiddleName, viewTarget.guardianLastName].filter(Boolean).join(" ") || "—"}</p>
                  <p><span className="text-muted">Guardian phone</span><br />{viewTarget.guardianPhone || "—"}</p>
                  <p className="sm:col-span-2"><span className="text-muted">Notes</span><br />{viewTarget.notes || "—"}</p>
                </div>
                <div className="mt-5 border-t border-line pt-4">
                  <h3 className="text-sm font-bold text-deep">Supporting documents</h3>
                  {documentsQuery.isPending ? <p className="mt-2 text-sm text-muted">Loading documents…</p> : null}
                  <ul className="mt-2 space-y-2">
                    {(documentsQuery.data?.data?.items || []).map((document) => (
                      <li key={document.id} className="flex items-center justify-between gap-3 rounded-lg bg-page px-3 py-2">
                        <span className="truncate text-sm">{document.fileName}</span>
                        <Button size="sm" variant="outline" onClick={() => downloadDocument(document)}>Open</Button>
                      </li>
                    ))}
                  </ul>
                </div>
                {viewTarget.reviewEvents?.length ? (
                  <div className="mt-5 border-t border-line pt-4">
                    <h3 className="text-sm font-bold text-deep">Review history</h3>
                    <ol className="mt-2 space-y-2">
                      {viewTarget.reviewEvents.map((event) => (
                        <li key={event.id} className="rounded-lg bg-page px-3 py-2 text-xs">
                          <span className="font-semibold">{displayStatus(event.toStatus)}</span>
                          <span className="ml-2 text-muted">
                            {new Date(event.createdAt).toLocaleString()}
                          </span>
                          {event.note ? <p className="mt-1 text-muted">{event.note}</p> : null}
                        </li>
                      ))}
                    </ol>
                  </div>
                ) : null}
                {canManage && transitions[viewTarget.status]?.length ? (
                  <div className="mt-5 flex flex-wrap gap-2 border-t border-line pt-4">
                    <label className="w-full">
                      <span className="mb-1.5 block text-xs font-semibold text-muted">Review note (optional)</span>
                      <textarea
                        className={inputClass}
                        rows="2"
                        value={reviewNote}
                        onChange={(event) => setReviewNote(event.target.value)}
                        maxLength={4000}
                      />
                    </label>
                    {transitions[viewTarget.status].map((nextStatus) => (
                      <Button
                        key={nextStatus}
                        size="sm"
                        variant="outline"
                        disabled={reviewMutation.isPending}
                        onClick={() => reviewMutation.mutate({
                          applicationId: viewTarget.id,
                          nextStatus,
                          note: reviewNote.trim(),
                        })}
                      >
                        {displayStatus(nextStatus)}
                      </Button>
                    ))}
                  </div>
                ) : null}
                {canManage && viewTarget.status === "ACCEPTED" ? (
                  <div className="mt-4 flex justify-end">
                    <Button disabled={enrollMutation.isPending} onClick={() => enrollMutation.mutate(viewTarget.id)}>
                      {enrollMutation.isPending ? "Enrolling…" : "Enroll applicant"}
                    </Button>
                  </div>
                ) : null}
              </section>
            </div>
          ) : null}

          {editTarget ? (
            <div className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4" onMouseDown={(event) => event.target === event.currentTarget && setEditTarget(null)}>
              <form onSubmit={submitCorrections} className="max-h-[90vh] w-full max-w-2xl space-y-4 overflow-y-auto rounded-xl bg-white p-5 shadow-xl">
                <header className="flex items-start justify-between gap-3">
                  <div><h2 className="text-lg font-bold text-deep">Correct application</h2><p className="mt-1 text-sm text-muted">Update the returned student details and resubmit.</p></div>
                  <button type="button" aria-label="Close corrections" onClick={() => setEditTarget(null)}><X className="size-5" /></button>
                </header>
                <div className="grid gap-4 sm:grid-cols-2">
                  <TextField label="First name" name="firstName" required defaultValue={editTarget.firstName} />
                  <TextField label="Middle name" name="middleName" defaultValue={editTarget.middleName || ""} />
                  <TextField label="Last name" name="lastName" required defaultValue={editTarget.lastName} />
                  <TextField label="Birth certificate number" name="birthCertificateNumber" required defaultValue={editTarget.birthCertificateNumber} />
                  <TextField label="National ID number" name="nationalIdNumber" defaultValue={editTarget.nationalIdNumber || ""} />
                  <TextField label="Passport number" name="passportNumber" defaultValue={editTarget.passportNumber || ""} />
                  <DatePicker label="Date of birth" name="dateOfBirth" required defaultValue={editTarget.dateOfBirth || ""} maxDate={new Date().toISOString().slice(0, 10)} />
                  <label className="block"><span className="mb-1.5 block text-xs font-semibold text-muted">Gender</span><select className={inputClass} name="gender" defaultValue={editTarget.gender} required><option value="FEMALE">Female</option><option value="MALE">Male</option><option value="OTHER">Other</option></select></label>
                </div>
                <label className="block"><span className="mb-1.5 block text-xs font-semibold text-muted">Notes</span><textarea className={inputClass} name="notes" rows="3" defaultValue={editTarget.notes || ""} /></label>
                <div className="flex justify-end gap-2">
                  <Button type="button" variant="outline" onClick={() => setEditTarget(null)}>Cancel</Button>
                  <Button type="submit" disabled={resubmitMutation.isPending}>{resubmitMutation.isPending ? "Submitting…" : "Resubmit corrections"}</Button>
                </div>
              </form>
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}
