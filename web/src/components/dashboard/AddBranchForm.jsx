import { zodResolver } from "@hookform/resolvers/zod";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Building2,
  Check,
  CheckCircle2,
  ChevronDown,
  Compass,
  FileCheck2,
  FileText,
  Loader2,
  Mail,
  MapPin,
  MapPinned,
  Phone,
  ShieldCheck,
  Trash2,
  Upload,
  UserRound,
  X,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { schoolBranchSchema } from "../../schemas/onboardingSchema.js";
import { cn } from "../../lib/cn.js";
import { Button } from "../ui/Button.jsx";
import { InputField } from "../ui/InputField.jsx";

const defaultValues = {
  name: "",
  county: "",
  subCounty: "",
  ward: "",
  area: "",
  latitude: "",
  longitude: "",
  nearestLandmark: "",
  branchAdminName: "",
  branchAdminTitle: "",
  branchAdminEmail: "",
  branchAdminMobile: "",
  branchAdminAlternativeMobile: "",
};

const steps = [
  {
    id: "location",
    number: "01",
    shortLabel: "Branch & location",
    title: "Branch details and location",
    description:
      "Enter the campus name, administrative area, and coordinates. Adding a branch configures this school for multi-branch operations.",
  },
  {
    id: "admin",
    number: "02",
    shortLabel: "Administrator",
    title: "Branch administrator",
    description:
      "Assign the primary contact responsible for day-to-day operations at this branch.",
  },
  {
    id: "documents",
    number: "03",
    shortLabel: "Documents & review",
    title: "Compliance documents & review",
    description:
      "Attach required registration and fire safety certificates, verify your details, and create the branch.",
  },
];

const requiredBranchDocumentFields = new Set([
  "registrationCertificate",
  "fireSafetyCertificate",
]);

const branchDocumentFields = [
  {
    field: "registrationCertificate",
    label: "Registration certificate",
    hint: "Official Ministry or county registration certificate",
    required: true,
    icon: FileCheck2,
  },
  {
    field: "fireSafetyCertificate",
    label: "Fire safety certificate",
    hint: "Current fire inspection or safety compliance certificate",
    required: true,
    icon: ShieldCheck,
  },
  {
    field: "publicHealthCertificate",
    label: "Public health certificate",
    hint: "County public health clearance or sanitation record",
    required: false,
    icon: FileText,
  },
  {
    field: "operatingLicence",
    label: "Operating licence",
    hint: "Valid institutional operating permit or approval",
    required: false,
    icon: FileText,
  },
  {
    field: "otherSupportingDocument",
    label: "Other supporting document",
    hint: "Additional lease, occupancy, or compliance record",
    required: false,
    icon: FileText,
  },
];

const branchDetailFields = [
  "name",
  "county",
  "subCounty",
  "ward",
  "area",
  "latitude",
  "longitude",
  "nearestLandmark",
];

const branchAdminFields = [
  "branchAdminName",
  "branchAdminTitle",
  "branchAdminEmail",
  "branchAdminMobile",
  "branchAdminAlternativeMobile",
];

const adminTitleLabels = {
  HEAD_TEACHER: "Head Teacher",
  PRINCIPAL: "Principal",
  BRANCH_ADMIN: "Branch Admin",
};

const allowedFileMimeTypes = new Set([
  "application/pdf",
  "image/png",
  "image/jpeg",
]);
const allowedFileExtensions = /\.(pdf|png|jpe?g)$/i;
const maxFileSizeBytes = 10 * 1024 * 1024;

function formatFileSize(size) {
  if (!Number.isFinite(size) || size <= 0) return "";
  return size < 1024 * 1024
    ? `${Math.max(1, Math.round(size / 1024))} KB`
    : `${(size / (1024 * 1024)).toFixed(1)} MB`;
}

function isSupportedDocumentFile(file) {
  if (!file) return false;
  if (file.type && allowedFileMimeTypes.has(file.type)) return true;
  return allowedFileExtensions.test(file.name || "");
}

export function AddBranchForm({ onAdd, onCancel, schoolName }) {
  const dialogRef = useRef(null);
  const bodyRef = useRef(null);
  const onCancelRef = useRef(onCancel);
  const submittingRef = useRef(false);
  const [documents, setDocuments] = useState({});
  const [documentErrors, setDocumentErrors] = useState({});
  const [dragTarget, setDragTarget] = useState(null);
  const [geoStatus, setGeoStatus] = useState({ state: "idle", message: "" });
  const [isSaving, setIsSaving] = useState(false);
  const [step, setStep] = useState(0);

  const {
    control,
    register,
    handleSubmit,
    trigger,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(schoolBranchSchema),
    defaultValues,
  });

  const watchedValues = useWatch({ control });
  const branchAdminTitleValue = watchedValues?.branchAdminTitle || "";
  const isBusy = isSubmitting || isSaving;

  useEffect(() => {
    onCancelRef.current = onCancel;
  }, [onCancel]);

  useEffect(() => {
    const previouslyFocused = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    dialogRef.current?.querySelector("input")?.focus();

    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        if (!isBusy) onCancelRef.current?.();
        return;
      }

      if (event.key === "Tab") {
        const focusableElements = dialogRef.current?.querySelectorAll(
          'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [href], [tabindex]:not([tabindex="-1"])',
        );
        if (!focusableElements?.length) return;

        const firstElement = focusableElements[0];
        const lastElement = focusableElements[focusableElements.length - 1];
        if (event.shiftKey && document.activeElement === firstElement) {
          event.preventDefault();
          lastElement.focus();
        } else if (!event.shiftKey && document.activeElement === lastElement) {
          event.preventDefault();
          firstElement.focus();
        }
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = previousOverflow;
      previouslyFocused?.focus?.();
    };
  }, [isBusy]);

  useEffect(() => {
    if (bodyRef.current) {
      bodyRef.current.scrollTop = 0;
    }
  }, [step]);

  const validateRequiredDocuments = () => {
    const missing = [...requiredBranchDocumentFields].filter(
      (field) => !documents[field],
    );

    if (!missing.length) {
      setDocumentErrors((current) => {
        const next = { ...current };
        requiredBranchDocumentFields.forEach((field) => {
          delete next[field];
        });
        return next;
      });
      return true;
    }

    const nextErrors = Object.fromEntries(
      missing.map((field) => [
        field,
        field === "registrationCertificate"
          ? "Upload the branch registration certificate."
          : "Upload the fire safety certificate.",
      ]),
    );
    setDocumentErrors((current) => ({ ...current, ...nextErrors }));
    setStep(2);
    return false;
  };

  const handleFileSelection = (field, file) => {
    if (!file) return;

    if (!isSupportedDocumentFile(file)) {
      setDocumentErrors((current) => ({
        ...current,
        [field]: "Use a PDF, PNG, or JPG file.",
      }));
      return;
    }

    if (file.size > maxFileSizeBytes) {
      setDocumentErrors((current) => ({
        ...current,
        [field]: "File must be 10 MB or smaller.",
      }));
      return;
    }

    setDocuments((current) => ({ ...current, [field]: file }));
    setDocumentErrors((current) => ({ ...current, [field]: undefined }));
  };

  const removeDocument = (field) => {
    setDocuments((current) => {
      const next = { ...current };
      delete next[field];
      return next;
    });
    setDocumentErrors((current) => ({ ...current, [field]: undefined }));
  };

  const handleDetectCoordinates = () => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setGeoStatus({
        state: "error",
        message: "Location detection is unavailable in this browser.",
      });
      return;
    }

    setGeoStatus({ state: "loading", message: "Detecting coordinates…" });
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const lat = position.coords.latitude.toFixed(6);
        const lng = position.coords.longitude.toFixed(6);
        setValue("latitude", lat, { shouldDirty: true, shouldValidate: true });
        setValue("longitude", lng, { shouldDirty: true, shouldValidate: true });
        setGeoStatus({
          state: "success",
          message: `Coordinates populated (${lat}, ${lng}).`,
        });
      },
      () => {
        setGeoStatus({
          state: "error",
          message: "Could not access device location. Enter coordinates manually.",
        });
      },
      { enableHighAccuracy: true, timeout: 8000 },
    );
  };

  const goToStep = async (targetStep) => {
    if (isBusy || targetStep === step) return;
    if (targetStep < step) {
      setStep(targetStep);
      return;
    }

    if (step === 0) {
      const step0Valid = await trigger(branchDetailFields);
      if (!step0Valid) return;
      if (targetStep === 1) {
        setStep(1);
        return;
      }
    }

    if (step <= 1 && targetStep === 2) {
      const step1Valid = await trigger(branchAdminFields);
      if (!step1Valid) {
        if (step === 0) setStep(1);
        return;
      }
      setStep(2);
    }
  };

  const continueToBranchAdmin = async () => {
    if (isBusy) return;
    if (await trigger(branchDetailFields)) setStep(1);
  };

  const continueToDocuments = async () => {
    if (isBusy) return;
    if (await trigger(branchAdminFields)) setStep(2);
  };

  const submitBranch = async (branch) => {
    if (!validateRequiredDocuments()) return;
    setIsSaving(true);
    try {
      const added = await onAdd(branch, documents);
      if (added) onCancel();
    } finally {
      setIsSaving(false);
    }
  };

  const handleFormSubmit = (event) => {
    event.preventDefault();
    if (submittingRef.current || isBusy) return;
    submittingRef.current = true;
    void Promise.resolve(handleSubmit(submitBranch)(event)).finally(() => {
      submittingRef.current = false;
    });
  };

  const requiredAttachedCount = [...requiredBranchDocumentFields].filter(
    (field) => Boolean(documents[field]),
  ).length;
  const totalAttachedCount = Object.values(documents).filter(Boolean).length;
  const currentStepMeta = steps[step];

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#091410]/65 p-0 backdrop-blur-sm sm:items-center sm:p-5"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !isBusy) onCancel();
      }}
    >
      <form
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="add-branch-title"
        aria-describedby="add-branch-description"
        className="flex max-h-[min(94vh,54rem)] w-full max-w-3xl flex-col overflow-hidden rounded-t-3xl border border-line bg-surface text-ink shadow-[0_32px_90px_-30px_rgba(0,0,0,0.5)] sm:rounded-3xl"
        onSubmit={handleFormSubmit}
        noValidate
      >
        {/* Pinned Header & Stepper Rail */}
        <header className="shrink-0 border-b border-line-soft bg-surface px-5 pt-5 pb-0 sm:px-7 sm:pt-6">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
                <span className="font-medium text-forest">New branch setup</span>
                <span aria-hidden="true">·</span>
                <span className="truncate font-medium text-deep">
                  {schoolName || "Loading school…"}
                </span>
              </div>
              <h2
                id="add-branch-title"
                className="mt-1.5 text-xl font-semibold tracking-tight text-deep"
              >
                {currentStepMeta.title}
              </h2>
              <p
                id="add-branch-description"
                className="mt-1 text-sm leading-5 text-muted"
                aria-live="polite"
              >
                {currentStepMeta.description}
              </p>
            </div>
            <button
              type="button"
              aria-label="Close add branch dialog"
              onClick={onCancel}
              disabled={isBusy}
              className="grid size-10 shrink-0 place-items-center rounded-xl border border-transparent text-muted transition-colors hover:border-line hover:bg-soft hover:text-deep focus-visible:ring-2 focus-visible:ring-forest focus-visible:outline-none disabled:opacity-50"
            >
              <X aria-hidden="true" className="size-4" />
            </button>
          </div>

          <nav
            aria-label="Branch setup steps"
            className="mt-5 grid grid-cols-3 gap-2 border-t border-line-soft pt-3"
          >
            {steps.map((item, index) => {
              const isActive = index === step;
              const isCompleted = index < step;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => void goToStep(index)}
                  disabled={isBusy}
                  aria-current={isActive ? "step" : undefined}
                  className={cn(
                    "group relative flex items-center gap-2.5 pb-3 text-left transition-colors focus-visible:ring-2 focus-visible:ring-forest focus-visible:outline-none disabled:cursor-not-allowed",
                    isActive
                      ? "text-deep"
                      : isCompleted
                        ? "text-forest hover:text-deep"
                        : "text-muted hover:text-deep",
                  )}
                >
                  <span
                    className={cn(
                      "grid size-6 shrink-0 place-items-center rounded-lg text-xs font-semibold tabular-nums transition-colors",
                      isActive
                        ? "bg-forest text-on-forest"
                        : isCompleted
                          ? "bg-mint text-forest"
                          : "bg-soft text-muted group-hover:text-deep",
                    )}
                  >
                    {isCompleted ? (
                      <Check aria-hidden="true" className="size-3.5" />
                    ) : (
                      item.number
                    )}
                  </span>
                  <span className="min-w-0 truncate text-xs font-semibold sm:text-[13px]">
                    {item.shortLabel}
                  </span>
                  <span
                    aria-hidden="true"
                    className={cn(
                      "absolute right-0 bottom-0 left-0 h-0.5 rounded-full transition-opacity",
                      isActive
                        ? "bg-forest opacity-100"
                        : isCompleted
                          ? "bg-mint-strong opacity-80"
                          : "bg-transparent opacity-0",
                    )}
                  />
                </button>
              );
            })}
          </nav>
        </header>

        {/* Scrollable Form Body */}
        <div
          ref={bodyRef}
          className="flex-1 space-y-6 overflow-y-auto px-5 py-6 sm:px-7"
        >
          {step === 0 ? (
            <div className="space-y-6">
              <section aria-labelledby="branch-identity-heading" className="space-y-3">
                <div className="flex items-baseline justify-between gap-3">
                  <h3
                    id="branch-identity-heading"
                    className="text-sm font-semibold text-deep"
                  >
                    Branch identity
                  </h3>
                  <span className="text-xs text-muted">Required</span>
                </div>
                <InputField
                  id="newBranchName"
                  label="Branch name"
                  icon={Building2}
                  error={errors.name?.message}
                  registration={register("name")}
                  hint="Example: Westlands Campus or Karen Annex"
                  required
                />
              </section>

              <section
                aria-labelledby="branch-location-heading"
                className="space-y-4 border-t border-line-soft pt-5"
              >
                <div>
                  <h3
                    id="branch-location-heading"
                    className="text-sm font-semibold text-deep"
                  >
                    Administrative location
                  </h3>
                  <p className="mt-0.5 text-xs text-muted">
                    Specify the county, sub county, ward, and nearest landmark for this campus.
                  </p>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <InputField
                    id="newBranchCounty"
                    label="County"
                    icon={MapPinned}
                    error={errors.county?.message}
                    registration={register("county")}
                    required
                  />
                  <InputField
                    id="newBranchSubCounty"
                    label="Sub County"
                    icon={MapPinned}
                    error={errors.subCounty?.message}
                    registration={register("subCounty")}
                    required
                  />
                  <InputField
                    id="newBranchWard"
                    label="Ward"
                    icon={MapPinned}
                    error={errors.ward?.message}
                    registration={register("ward")}
                    required
                  />
                  <InputField
                    id="newBranchArea"
                    label="Area"
                    icon={MapPin}
                    error={errors.area?.message}
                    registration={register("area")}
                    required
                  />
                  <div className="sm:col-span-2">
                    <InputField
                      id="newBranchNearestLandmark"
                      label="Nearest landmark"
                      icon={MapPin}
                      error={errors.nearestLandmark?.message}
                      registration={register("nearestLandmark")}
                      required
                    />
                  </div>
                </div>
              </section>

              <section
                aria-labelledby="branch-coordinates-heading"
                className="space-y-3 border-t border-line-soft pt-5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3
                      id="branch-coordinates-heading"
                      className="text-sm font-semibold text-deep"
                    >
                      Geographic coordinates
                    </h3>
                    <p className="mt-0.5 text-xs text-muted">
                      Enter decimal coordinates or detect from your current device position.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleDetectCoordinates}
                    disabled={isBusy || geoStatus.state === "loading"}
                    className="inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-line bg-surface px-3 text-xs font-semibold text-forest transition-colors hover:bg-soft focus-visible:ring-2 focus-visible:ring-forest focus-visible:outline-none disabled:opacity-50"
                  >
                    {geoStatus.state === "loading" ? (
                      <Loader2 aria-hidden="true" className="size-3.5 animate-spin" />
                    ) : (
                      <Compass aria-hidden="true" className="size-3.5" />
                    )}
                    Use current location
                  </button>
                </div>

                {geoStatus.message ? (
                  <p
                    role={geoStatus.state === "error" ? "alert" : "status"}
                    className={cn(
                      "text-xs font-medium",
                      geoStatus.state === "error"
                        ? "text-error"
                        : geoStatus.state === "success"
                          ? "text-success"
                          : "text-muted",
                    )}
                  >
                    {geoStatus.message}
                  </p>
                ) : null}

                <div className="grid gap-4 sm:grid-cols-2">
                  <InputField
                    id="newBranchLatitude"
                    label="Latitude"
                    icon={MapPin}
                    inputMode="decimal"
                    className="tabular-nums"
                    hint="Range: -90 to 90 (e.g. -1.2921)"
                    error={errors.latitude?.message}
                    registration={register("latitude")}
                    required
                  />
                  <InputField
                    id="newBranchLongitude"
                    label="Longitude"
                    icon={MapPin}
                    inputMode="decimal"
                    className="tabular-nums"
                    hint="Range: -180 to 180 (e.g. 36.8219)"
                    error={errors.longitude?.message}
                    registration={register("longitude")}
                    required
                  />
                </div>
              </section>
            </div>
          ) : step === 1 ? (
            <div className="space-y-6">
              <section aria-labelledby="branch-admin-role-heading" className="space-y-4">
                <div>
                  <h3
                    id="branch-admin-role-heading"
                    className="text-sm font-semibold text-deep"
                  >
                    Administrator profile
                  </h3>
                  <p className="mt-0.5 text-xs text-muted">
                    Identify the lead administrator and their institutional title for this branch.
                  </p>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <InputField
                    id="branchAdminName"
                    label="Branch admin name"
                    icon={UserRound}
                    error={errors.branchAdminName?.message}
                    registration={register("branchAdminName")}
                    autoComplete="name"
                    required
                  />

                  <div className="space-y-1.5">
                    <div className="group relative">
                      <select
                        id="branchAdminTitle"
                        aria-invalid={Boolean(errors.branchAdminTitle)}
                        aria-describedby={
                          errors.branchAdminTitle
                            ? "branchAdminTitle-error"
                            : undefined
                        }
                        {...register("branchAdminTitle")}
                        className={cn(
                          "peer h-[54px] w-full appearance-none rounded-xl border bg-white pt-4 pr-10 pb-2 pl-4 text-sm text-ink outline-none transition focus:border-forest focus:ring-4 focus:ring-mint",
                          !branchAdminTitleValue && "text-muted",
                          errors.branchAdminTitle
                            ? "border-error-border focus:border-error focus:ring-error-soft"
                            : "border-line hover:border-mint-strong",
                        )}
                      >
                        <option value="">Select role</option>
                        <option value="HEAD_TEACHER">Head Teacher</option>
                        <option value="PRINCIPAL">Principal</option>
                        <option value="BRANCH_ADMIN">Branch Admin</option>
                      </select>
                      <label
                        htmlFor="branchAdminTitle"
                        className={cn(
                          "pointer-events-none absolute top-0 left-3 z-10 -translate-y-1/2 bg-white px-1 text-[11px] font-semibold transition-colors",
                          errors.branchAdminTitle
                            ? "text-error"
                            : "text-muted peer-focus:text-forest",
                        )}
                      >
                        Branch admin role
                      </label>
                      <ChevronDown
                        aria-hidden="true"
                        className="pointer-events-none absolute top-1/2 right-3.5 size-4 -translate-y-1/2 text-muted transition-colors group-focus-within:text-forest"
                      />
                    </div>
                    {errors.branchAdminTitle ? (
                      <p
                        id="branchAdminTitle-error"
                        role="alert"
                        className="px-1 text-xs font-medium text-error"
                      >
                        {errors.branchAdminTitle.message}
                      </p>
                    ) : null}
                  </div>
                </div>
              </section>

              <section
                aria-labelledby="branch-admin-contact-heading"
                className="space-y-4 border-t border-line-soft pt-5"
              >
                <div>
                  <h3
                    id="branch-admin-contact-heading"
                    className="text-sm font-semibold text-deep"
                  >
                    Contact channels
                  </h3>
                  <p className="mt-0.5 text-xs text-muted">
                    Used for branch notifications, verification, and account access.
                  </p>
                </div>

                <InputField
                  id="branchAdminEmail"
                  label="Branch admin email"
                  icon={Mail}
                  type="email"
                  error={errors.branchAdminEmail?.message}
                  registration={register("branchAdminEmail")}
                  autoComplete="email"
                  required
                />

                <div className="grid gap-4 sm:grid-cols-2">
                  <InputField
                    id="branchAdminMobile"
                    label="Branch admin mobile"
                    icon={Phone}
                    type="tel"
                    hint="Include country code or local digits (9–20 chars)"
                    error={errors.branchAdminMobile?.message}
                    registration={register("branchAdminMobile")}
                    autoComplete="tel"
                    required
                  />
                  <InputField
                    id="branchAdminAlternativeMobile"
                    label="Alternative mobile (optional)"
                    icon={Phone}
                    type="tel"
                    error={errors.branchAdminAlternativeMobile?.message}
                    registration={register("branchAdminAlternativeMobile")}
                    autoComplete="tel"
                  />
                </div>
              </section>
            </div>
          ) : (
            <div className="space-y-6">
              {/* Compact Branch Summary */}
              <section
                aria-labelledby="branch-review-summary-heading"
                className="rounded-2xl border border-line bg-soft/45 p-4"
              >
                <div className="flex items-center justify-between gap-2">
                  <h3
                    id="branch-review-summary-heading"
                    className="text-xs font-semibold text-deep"
                  >
                    Branch summary
                  </h3>
                  <div className="flex items-center gap-3 text-xs font-semibold">
                    <button
                      type="button"
                      onClick={() => setStep(0)}
                      disabled={isBusy}
                      className="text-forest transition-colors hover:text-forest-dark focus-visible:underline focus-visible:outline-none"
                    >
                      Edit location
                    </button>
                    <span aria-hidden="true" className="text-line-strong">
                      /
                    </span>
                    <button
                      type="button"
                      onClick={() => setStep(1)}
                      disabled={isBusy}
                      className="text-forest transition-colors hover:text-forest-dark focus-visible:underline focus-visible:outline-none"
                    >
                      Edit admin
                    </button>
                  </div>
                </div>
                <dl className="mt-3 grid gap-3 border-t border-line-soft pt-3 text-xs sm:grid-cols-3">
                  <div className="min-w-0">
                    <dt className="text-muted">Branch</dt>
                    <dd className="mt-0.5 truncate font-semibold text-deep">
                      {watchedValues.name || "—"}
                    </dd>
                  </div>
                  <div className="min-w-0">
                    <dt className="text-muted">Location</dt>
                    <dd className="mt-0.5 truncate font-medium text-deep">
                      {[watchedValues.area, watchedValues.county]
                        .filter(Boolean)
                        .join(", ") || "—"}
                    </dd>
                  </div>
                  <div className="min-w-0">
                    <dt className="text-muted">Administrator</dt>
                    <dd className="mt-0.5 truncate font-medium text-deep">
                      {watchedValues.branchAdminName || "—"}
                      {watchedValues.branchAdminTitle
                        ? ` · ${adminTitleLabels[watchedValues.branchAdminTitle] || watchedValues.branchAdminTitle}`
                        : ""}
                    </dd>
                  </div>
                </dl>
              </section>

              {/* Compliance Documents Upload List */}
              <section aria-labelledby="branch-documents-title" className="space-y-3">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div>
                    <h3
                      id="branch-documents-title"
                      className="text-sm font-semibold text-deep"
                    >
                      Compliance documents
                    </h3>
                    <p className="mt-0.5 text-xs text-muted">
                      Registration and fire safety certificates are required. Drag and drop or browse PDF, PNG, or JPG files up to 10 MB each.
                    </p>
                  </div>
                  <span className="text-xs font-semibold text-deep tabular-nums">
                    {requiredAttachedCount}/2 required
                  </span>
                </div>

                <div className="divide-y divide-line-soft overflow-hidden rounded-2xl border border-line bg-surface">
                  {branchDocumentFields.map(
                    ({ field, label, hint, required, icon: Icon }) => {
                      const file = documents[field];
                      const error = documentErrors[field];
                      const inputId = `branch-document-${field}`;
                      const isDragging = dragTarget === field;

                      return (
                        <div
                          key={field}
                          onDragOver={(event) => {
                            event.preventDefault();
                            if (!isBusy) setDragTarget(field);
                          }}
                          onDragLeave={() => {
                            if (dragTarget === field) setDragTarget(null);
                          }}
                          onDrop={(event) => {
                            event.preventDefault();
                            setDragTarget(null);
                            if (isBusy) return;
                            const dropped = event.dataTransfer?.files?.[0];
                            if (dropped) handleFileSelection(field, dropped);
                          }}
                          className={cn(
                            "flex flex-col gap-3 p-4 transition-colors sm:flex-row sm:items-center sm:justify-between",
                            error
                              ? "bg-error-soft/35"
                              : isDragging
                                ? "bg-mint-soft"
                                : "hover:bg-soft/45",
                          )}
                        >
                          <div className="flex min-w-0 items-start gap-3">
                            <span
                              className={cn(
                                "grid size-10 shrink-0 place-items-center rounded-xl transition-colors",
                                file
                                  ? "bg-mint text-forest"
                                  : error
                                    ? "bg-error-soft text-error"
                                    : "bg-soft text-muted",
                              )}
                            >
                              {file ? (
                                <CheckCircle2 aria-hidden="true" className="size-[18px]" />
                              ) : error ? (
                                <AlertCircle aria-hidden="true" className="size-[18px]" />
                              ) : (
                                <Icon aria-hidden="true" className="size-[18px]" />
                              )}
                            </span>
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2 text-xs">
                                <span className="text-sm font-semibold text-deep">
                                  {label}
                                </span>
                                <span aria-hidden="true" className="text-line-strong">
                                  ·
                                </span>
                                {required ? (
                                  <span
                                    className={cn(
                                      "font-semibold",
                                      file ? "text-success" : "text-error",
                                    )}
                                  >
                                    {file ? "Attached" : "Required"}
                                  </span>
                                ) : (
                                  <span className="text-muted">Optional</span>
                                )}
                              </div>
                              <p className="mt-0.5 text-xs text-muted">{hint}</p>
                              {file ? (
                                <p className="mt-1.5 truncate text-xs font-medium text-forest tabular-nums">
                                  {file.name}
                                  {formatFileSize(file.size)
                                    ? ` · ${formatFileSize(file.size)}`
                                    : ""}
                                </p>
                              ) : null}
                              {error ? (
                                <p
                                  role="alert"
                                  className="mt-1.5 text-xs font-medium text-error"
                                >
                                  {error}
                                </p>
                              ) : null}
                            </div>
                          </div>

                          <div className="flex shrink-0 items-center gap-2 self-end sm:self-center">
                            <label
                              htmlFor={inputId}
                              className="inline-flex h-9 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-xl border border-line bg-surface px-3 text-xs font-semibold text-deep transition-colors hover:border-mint-strong hover:bg-soft focus-within:ring-2 focus-within:ring-forest"
                            >
                              <Upload aria-hidden="true" className="size-3.5 text-forest" />
                              {file ? "Replace" : "Choose file"}
                            </label>
                            {file ? (
                              <button
                                type="button"
                                aria-label={`Remove ${label}`}
                                onClick={() => removeDocument(field)}
                                disabled={isBusy}
                                className="grid size-9 place-items-center rounded-xl text-muted transition-colors hover:bg-error-soft hover:text-error focus-visible:ring-2 focus-visible:ring-error focus-visible:outline-none disabled:opacity-50"
                              >
                                <Trash2 aria-hidden="true" className="size-4" />
                              </button>
                            ) : null}
                            <input
                              id={inputId}
                              type="file"
                              accept=".pdf,.png,.jpg,.jpeg,application/pdf,image/png,image/jpeg"
                              disabled={isBusy}
                              className="sr-only"
                              onChange={(event) => {
                                const selectedFile = event.target.files?.[0];
                                handleFileSelection(field, selectedFile);
                                event.target.value = "";
                              }}
                            />
                          </div>
                        </div>
                      );
                    },
                  )}
                </div>
              </section>
            </div>
          )}
        </div>

        {/* Pinned Footer */}
        <footer className="flex shrink-0 flex-col-reverse gap-3 border-t border-line-soft bg-soft/45 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-7">
          <div className="flex items-center justify-between gap-3 sm:justify-start">
            {step > 0 ? (
              <Button
                type="button"
                variant="outline"
                onClick={() => setStep((current) => current - 1)}
                disabled={isBusy}
              >
                <ArrowLeft aria-hidden="true" className="size-4" />
                Back
              </Button>
            ) : (
              <Button
                type="button"
                variant="outline"
                onClick={onCancel}
                disabled={isBusy}
              >
                Cancel
              </Button>
            )}
            <span className="text-xs text-muted tabular-nums">
              {step === 2
                ? `${totalAttachedCount} ${totalAttachedCount === 1 ? "file" : "files"} attached`
                : `Step ${step + 1} of ${steps.length}`}
            </span>
          </div>

          <div className="flex items-center justify-end gap-2">
            {step > 0 ? (
              <Button
                type="button"
                variant="ghost"
                onClick={onCancel}
                disabled={isBusy}
                className="text-muted hover:bg-soft hover:text-deep"
              >
                Cancel
              </Button>
            ) : null}

            {step === 0 ? (
              <Button
                type="button"
                onClick={() => void continueToBranchAdmin()}
                disabled={isBusy}
              >
                Continue to administrator
                <ArrowRight aria-hidden="true" className="size-4" />
              </Button>
            ) : step === 1 ? (
              <Button
                type="button"
                onClick={() => void continueToDocuments()}
                disabled={isBusy}
              >
                Continue to documents
                <ArrowRight aria-hidden="true" className="size-4" />
              </Button>
            ) : (
              <Button
                type="submit"
                disabled={isBusy}
                aria-busy={isBusy}
                className="min-w-[8.5rem]"
              >
                {isBusy ? (
                  <>
                    <Loader2
                      aria-hidden="true"
                      data-testid="add-branch-spinner"
                      className="size-4 animate-spin"
                    />
                    Saving…
                  </>
                ) : (
                  "Save"
                )}
              </Button>
            )}
          </div>
        </footer>
      </form>
    </div>
  );
}
