import { zodResolver } from "@hookform/resolvers/zod";
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  FileText,
  Mail,
  MapPin,
  MapPinned,
  Phone,
  UserRound,
  X,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { schoolBranchSchema } from "../../schemas/onboardingSchema.js";
import { Button } from "../ui/Button.jsx";
import { InputField } from "../ui/InputField.jsx";
import { ProgressIndicator } from "../onboarding/ProgressIndicator.jsx";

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

const requiredBranchDocumentFields = [
  "registrationCertificate",
  "fireSafetyCertificate",
];
const branchDocumentFields = [
  ["registrationCertificate", "Registration certificate"],
  ["fireSafetyCertificate", "Fire safety certificate"],
  ["publicHealthCertificate", "Public health certificate"],
  ["operatingLicence", "Operating licence"],
  ["otherSupportingDocument", "Other supporting document"],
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

export function AddBranchForm({ onAdd, onCancel, schoolName }) {
  const dialogRef = useRef(null);
  const [documents, setDocuments] = useState({});
  const [documentErrors, setDocumentErrors] = useState({});
  const [step, setStep] = useState(0);
  const {
    register,
    handleSubmit,
    trigger,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(schoolBranchSchema),
    defaultValues,
  });

  useEffect(() => {
    const previouslyFocused = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    dialogRef.current?.querySelector("input")?.focus();
    const closeOnEscape = (event) => {
      if (event.key === "Escape") {
        if (!isSubmitting) onCancel();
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

    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("keydown", closeOnEscape);
      document.body.style.overflow = previousOverflow;
      previouslyFocused?.focus?.();
    };
  }, [isSubmitting, onCancel]);

  const validateRequiredDocuments = () => {
    const missingRequiredDocuments = requiredBranchDocumentFields.filter(
      (field) => !documents[field],
    );

    if (!missingRequiredDocuments.length) {
      setDocumentErrors({});
      return true;
    }

    const nextErrors = Object.fromEntries(
      missingRequiredDocuments.map((field) => [
        field,
        "Registration certificate and fire safety certificate are required.",
      ]),
    );
    setDocumentErrors((current) => ({ ...current, ...nextErrors }));
    setStep(2);
    return false;
  };

  const submitBranch = async (branch) => {
    if (!validateRequiredDocuments()) return;
    const added = await onAdd(branch, documents);
    if (added) onCancel();
  };

  const continueToBranchAdmin = async () => {
    if (await trigger(branchDetailFields)) setStep(1);
  };

  const continueToDocuments = async () => {
    if (await trigger(branchAdminFields)) setStep(2);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-deep/55 p-0 backdrop-blur-sm sm:items-center sm:p-5"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !isSubmitting) onCancel();
      }}
    >
      <form
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="add-branch-title"
        className="max-h-[min(92vh,52rem)] w-full max-w-2xl space-y-5 overflow-y-auto rounded-t-3xl border border-line bg-white p-5 shadow-[0_30px_100px_-35px_rgba(0,0,0,0.55)] sm:rounded-3xl sm:p-7"
        onSubmit={handleSubmit(submitBranch)}
        noValidate
      >
        <ProgressIndicator currentStep={step} totalSteps={3} />

        <div className="flex items-start justify-between gap-4">
          <div>
            <h3
              id="add-branch-title"
              className="text-lg font-semibold text-deep"
            >
              {
                ["Branch details", "Branch admin details", "Branch documents"][
                  step
                ]
              }
            </h3>
            <p className="mt-1 text-sm text-muted" aria-live="polite">
              {step === 0
                ? "Add the branch name and location. Adding a branch changes this school to multiple branches."
                : step === 1
                  ? "Provide the primary contact details for this branch."
                  : "Upload any available documents for this branch. Documents are optional."}
            </p>
          </div>
          <button
            type="button"
            aria-label="Close add branch dialog"
            onClick={onCancel}
            disabled={isSubmitting}
            className="grid size-9 shrink-0 place-items-center rounded-xl text-muted transition-colors hover:bg-page hover:text-deep focus-visible:ring-2 focus-visible:ring-forest focus-visible:outline-none disabled:opacity-50"
          >
            <X aria-hidden="true" className="size-4" />
          </button>
        </div>

        {step === 0 ? (
          <>
            <div className="rounded-2xl border border-mint-strong/30 bg-mint/40 px-4 py-3">
              <p className="text-[10px] font-bold uppercase tracking-wide text-muted">
                School
              </p>
              <p className="mt-1 text-sm font-semibold text-deep">
                {schoolName || "Loading school…"}
              </p>
            </div>
            <InputField
              id="newBranchName"
              label="Branch name"
              icon={Building2}
              error={errors.name?.message}
              registration={register("name")}
              required
            />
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
              <InputField
                id="newBranchLatitude"
                label="Latitude"
                icon={MapPin}
                inputMode="decimal"
                error={errors.latitude?.message}
                registration={register("latitude")}
              />
              <InputField
                id="newBranchLongitude"
                label="Longitude"
                icon={MapPin}
                inputMode="decimal"
                error={errors.longitude?.message}
                registration={register("longitude")}
              />
              <div className="sm:col-span-2">
                <InputField
                  id="newBranchNearestLandmark"
                  label="Nearest Landmark (optional)"
                  icon={MapPin}
                  error={errors.nearestLandmark?.message}
                  registration={register("nearestLandmark")}
                />
              </div>
            </div>
          </>
        ) : step === 1 ? (
          <section aria-labelledby="branch-admin-title" className="space-y-4">
            <h4
              id="branch-admin-title"
              className="text-sm font-semibold text-deep"
            >
              Branch administrator contact
            </h4>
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
              <label
                htmlFor="branchAdminTitle"
                className="block text-xs font-semibold text-deep"
              >
                Branch admin role
              </label>
              <select
                id="branchAdminTitle"
                aria-invalid={Boolean(errors.branchAdminTitle)}
                aria-describedby={
                  errors.branchAdminTitle
                    ? "branchAdminTitle-error"
                    : undefined
                }
                {...register("branchAdminTitle")}
                className={`h-12 w-full rounded-xl border bg-white px-4 text-sm text-ink outline-none transition focus:border-forest focus:ring-4 focus:ring-mint ${
                  errors.branchAdminTitle
                    ? "border-error-border"
                    : "border-line hover:border-mint-strong"
                }`}
              >
                <option value="">Select role</option>
                <option value="HEAD_TEACHER">Head Teacher</option>
                <option value="PRINCIPAL">Principal</option>
                <option value="BRANCH_ADMIN">Branch Admin</option>
              </select>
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
        ) : (
          <section
            aria-labelledby="branch-documents-title"
            className="space-y-3"
          >
            <div>
              <h4
                id="branch-documents-title"
                className="text-sm font-semibold text-deep"
              >
                Upload documents
              </h4>
              <p className="mt-1 text-xs leading-5 text-muted">
                Registration certificate and fire safety certificate are required.
                PDF, PNG, and JPG files up to 10 MB each.
              </p>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              {branchDocumentFields.map(([field, label]) => {
                const file = documents[field];
                const isRequired = requiredBranchDocumentFields.includes(field);
                const error = documentErrors[field];
                const inputId = `branch-document-${field}`;
                return (
                  <div
                    key={field}
                    className={`min-w-0 rounded-xl border bg-page/50 p-3 ${
                      error ? "border-error-border bg-error-soft/35" : "border-line"
                    }`}
                  >
                    <label
                      htmlFor={inputId}
                      className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-deep"
                    >
                      <FileText
                        aria-hidden="true"
                        className="size-4 shrink-0 text-forest"
                      />
                      <span className="min-w-0 flex-1 truncate">{label}</span>
                      <span className="shrink-0 rounded-lg border border-line bg-white px-2.5 py-1.5 text-[11px] text-forest">
                        {file ? "Replace" : "Choose file"}
                      </span>
                    </label>
                    <input
                      id={inputId}
                      type="file"
                      accept=".pdf,.png,.jpg,.jpeg,application/pdf,image/png,image/jpeg"
                      disabled={isSubmitting}
                      className="sr-only"
                      onChange={(event) => {
                        const selectedFile = event.target.files?.[0];
                        if (selectedFile) {
                          setDocuments((current) => ({
                            ...current,
                            [field]: selectedFile,
                          }));
                          setDocumentErrors((current) => ({
                            ...current,
                            [field]: undefined,
                          }));
                        }
                        event.target.value = "";
                      }}
                    />
                    <p className="mt-2 truncate text-[11px] text-muted">
                      {file?.name || (isRequired ? "Required" : "Optional")}
                    </p>
                    {error ? (
                      <p role="alert" className="mt-2 text-[11px] font-medium text-error">
                        {error}
                      </p>
                    ) : null}
                  </div>
                );
              })}
            </div>
          </section>
        )}

        <div className="flex flex-col-reverse gap-2 border-t border-line pt-4 sm:flex-row sm:items-center sm:justify-between">
          {step > 0 ? (
            <Button
              type="button"
              variant="outline"
              onClick={() => setStep((current) => current - 1)}
              disabled={isSubmitting}
            >
              <ArrowLeft aria-hidden="true" className="size-4" />
              Back
            </Button>
          ) : (
            <Button
              type="button"
              variant="outline"
              onClick={onCancel}
              disabled={isSubmitting}
            >
              Cancel
            </Button>
          )}
          {step === 0 ? (
            <Button
              type="button"
              onClick={() => void continueToBranchAdmin()}
              disabled={isSubmitting}
            >
              Continue to admin details
              <ArrowRight aria-hidden="true" className="size-4" />
            </Button>
          ) : step === 1 ? (
            <Button
              type="button"
              onClick={() => void continueToDocuments()}
              disabled={isSubmitting}
            >
              Continue to documents
              <ArrowRight aria-hidden="true" className="size-4" />
            </Button>
          ) : (
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? "Adding branch…" : "Add branch"}
            </Button>
          )}
        </div>
      </form>
    </div>
  );
}
