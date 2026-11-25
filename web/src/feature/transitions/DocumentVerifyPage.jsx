import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  AlertTriangle,
  ArrowLeft,
  Building2,
  CheckCircle2,
  Clock,
  FileCheck2,
  GraduationCap,
  QrCode,
  Search,
  SearchX,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import { verifyTransitionDocument } from "../../lib/transitionsApi.js";
import { formatDateShort } from "./transitionConstants.js";
import { DOCUMENT_TEMPLATE_SCHEMAS } from "./transitionDocumentSchema.js";

const STATUS_PRESENTATION = {
  VERIFIED: {
    badgeLabel: "Authentic & Verified",
    heading: "Document Verified",
    tone: "border-emerald-200 bg-emerald-50/70 text-emerald-950",
    pillTone: "bg-emerald-700 text-white",
    iconBg: "bg-emerald-100 text-emerald-700",
    Icon: ShieldCheck,
  },
  PENDING: {
    badgeLabel: "Pending Completion",
    heading: "Record Pending Sign-Off",
    tone: "border-amber-200 bg-amber-50/70 text-amber-950",
    pillTone: "bg-amber-600 text-white",
    iconBg: "bg-amber-100 text-amber-700",
    Icon: Clock,
  },
  REVOKED: {
    badgeLabel: "Revoked / Superseded",
    heading: "Credential No Longer Valid",
    tone: "border-rose-200 bg-rose-50/70 text-rose-950",
    pillTone: "bg-rose-700 text-white",
    iconBg: "bg-rose-100 text-rose-700",
    Icon: AlertTriangle,
  },
  INVALID: {
    badgeLabel: "Invalid Signature",
    heading: "Verification Integrity Failed",
    tone: "border-rose-300 bg-rose-50 text-rose-950",
    pillTone: "bg-rose-800 text-white",
    iconBg: "bg-rose-100 text-rose-800",
    Icon: ShieldAlert,
  },
  NOT_FOUND: {
    badgeLabel: "Not Found",
    heading: "No Matching Record Found",
    tone: "border-stone-200 bg-stone-50 text-stone-900",
    pillTone: "bg-stone-700 text-white",
    iconBg: "bg-stone-200 text-stone-700",
    Icon: SearchX,
  },
};

const DETAIL_LABELS = {
  academicYear: "Academic Year",
  ceremonyDate: "Ceremony / Completion Date",
  finalResultsRef: "Assessment Reference",
  lifecycleStatus: "Learner Standing",
  destinationSchool: "Destination Institution",
  effectiveDate: "Transfer Effective Date",
  transferStatus: "Transfer Status",
  documentsReleased: "Academic Documents Released",
  exitType: "Exit / Clearance Type",
  clearanceStatus: "Clearance Status",
  completedAt: "Completed Date",
  previousSchool: "Sending Institution",
  previousClass: "Previous Class Level",
  placementClass: "Assigned Class Placement",
  approvalStatus: "Placement Approval Status",
};

function formatDetailValue(key, value) {
  if (value === null || value === undefined || value === "") return "—";
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (key === "ceremonyDate" || key === "effectiveDate" || key === "completedAt") {
    return formatDateShort(value);
  }
  return String(value).replaceAll("_", " ");
}

function VerifySearchForm({ initialCode, initialType, loading, onSearch }) {
  const [codeInput, setCodeInput] = useState(initialCode);
  const [typeInput, setTypeInput] = useState(initialType);

  function handleSubmit(event) {
    event.preventDefault();
    onSearch(codeInput, typeInput);
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="mt-4 grid gap-3 sm:grid-cols-[1fr_210px_auto]"
    >
      <div>
        <label
          htmlFor="verify-doc-code"
          className="mb-1 block text-xs font-semibold text-deep"
        >
          Reference or Verification Code
        </label>
        <input
          id="verify-doc-code"
          type="text"
          value={codeInput}
          onChange={(e) => setCodeInput(e.target.value)}
          placeholder="e.g. CERT-AGA-2025-00001 or SMIS-1A2B3C4D"
          className="h-11 w-full rounded-xl border border-line bg-white px-3.5 font-mono text-sm text-deep focus:border-forest focus:outline-none focus:ring-2 focus:ring-mint"
        />
      </div>

      <div>
        <label
          htmlFor="verify-doc-type"
          className="mb-1 block text-xs font-semibold text-deep"
        >
          Document Type (optional)
        </label>
        <select
          id="verify-doc-type"
          value={typeInput}
          onChange={(e) => setTypeInput(e.target.value)}
          className="h-11 w-full rounded-xl border border-line bg-white px-3 text-sm text-deep focus:border-forest focus:outline-none focus:ring-2 focus:ring-mint"
        >
          <option value="">Auto-detect document type</option>
          {DOCUMENT_TEMPLATE_SCHEMAS.map((tpl) => (
            <option key={tpl.id} value={tpl.id}>
              {tpl.shortLabel}
            </option>
          ))}
        </select>
      </div>

      <div className="flex items-end">
        <button
          type="submit"
          disabled={loading}
          className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-forest px-5 text-sm font-semibold text-on-forest transition-colors hover:bg-forest-dark disabled:opacity-60 sm:w-auto"
        >
          <Search className="h-4 w-4" />
          {loading ? "Verifying..." : "Verify"}
        </button>
      </div>
    </form>
  );
}

export function DocumentVerifyPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const queryCode = searchParams.get("code") || "";
  const queryType = searchParams.get("type") || "";
  const querySchool = searchParams.get("school") || "";
  const querySig = searchParams.get("sig") || "";

  const requestKey = `${queryCode}|${queryType}|${querySchool}|${querySig}`;
  const [validationError, setValidationError] = useState("");
  const [verificationState, setVerificationState] = useState({
    key: "",
    error: "",
    result: null,
  });

  useEffect(() => {
    if (!queryCode.trim()) return undefined;

    const controller = new AbortController();

    verifyTransitionDocument({
      code: queryCode,
      type: queryType || undefined,
      school: querySchool || undefined,
      sig: querySig || undefined,
      signal: controller.signal,
    })
      .then((data) => {
        if (controller.signal.aborted) return;
        setVerificationState({
          key: requestKey,
          error: "",
          result: data || null,
        });
      })
      .catch((err) => {
        if (err?.name === "AbortError" || controller.signal.aborted) return;
        setVerificationState({
          key: requestKey,
          error: err?.message || "Failed to verify document.",
          result: null,
        });
      });

    return () => controller.abort();
  }, [queryCode, queryType, querySchool, querySig, requestKey]);

  function handleSearch(rawCode, rawType) {
    const trimmed = rawCode.trim();
    if (!trimmed) {
      setValidationError(
        "Enter a certificate, transfer reference, or SMIS verification code.",
      );
      return;
    }
    setValidationError("");
    const next = new URLSearchParams();
    next.set("code", trimmed);
    if (rawType) next.set("type", rawType);
    if (querySchool && trimmed === queryCode.trim()) {
      next.set("school", querySchool);
    }
    setSearchParams(next);
  }

  const hasQuery = Boolean(queryCode.trim());
  const loading = hasQuery && verificationState.key !== requestKey;
  const result =
    hasQuery && verificationState.key === requestKey
      ? verificationState.result
      : null;
  const error =
    validationError ||
    (hasQuery && verificationState.key === requestKey
      ? verificationState.error
      : "");

  const presentation =
    STATUS_PRESENTATION[result?.status] || STATUS_PRESENTATION.NOT_FOUND;
  const StatusIcon = presentation.Icon;
  const detailEntries = Object.entries(result?.details || {}).filter(
    ([, v]) => v !== undefined && v !== null && v !== "",
  );

  return (
    <div className="min-h-screen bg-page text-deep">
      <header className="border-b border-line bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-forest text-white shadow-sm">
              <QrCode className="h-5 w-5" />
            </span>
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-forest">
                School SMIS Verification Portal
              </p>
              <h1 className="text-base font-bold text-deep sm:text-lg">
                Certificate & Transfer Authenticity Check
              </h1>
            </div>
          </div>
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-white px-3 py-2 text-xs font-semibold text-deep transition-colors hover:border-forest hover:text-forest"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Portal Home
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-4xl space-y-6 px-4 py-8 sm:px-6">
        <section className="rounded-2xl border border-line bg-white p-5 shadow-sm sm:p-6">
          <div className="max-w-2xl">
            <h2 className="text-sm font-semibold text-deep">
              Verify an Issued School Document
            </h2>
            <p className="mt-1 text-xs leading-5 text-muted">
              Scan a document QR code or enter the reference number (such as{" "}
              <span className="font-mono font-semibold text-deep">
                CERT-AGA-2025-00001
              </span>
              ,{" "}
              <span className="font-mono font-semibold text-deep">
                LC-AGA-2025-00001
              </span>
              ,{" "}
              <span className="font-mono font-semibold text-deep">
                TR-AGA-2025-00001
              </span>
              , or short code{" "}
              <span className="font-mono font-semibold text-deep">
                SMIS-XXXXXXXX
              </span>
              ) to validate authenticity.
            </p>
          </div>

          <VerifySearchForm
            key={`${queryCode}|${queryType}`}
            initialCode={queryCode}
            initialType={queryType}
            loading={loading}
            onSearch={handleSearch}
          />
        </section>

        {error ? (
          <div
            role="alert"
            className="rounded-2xl border border-rose-200 bg-rose-50 px-5 py-4 text-sm text-rose-900"
          >
            {error}
          </div>
        ) : null}

        {loading ? (
          <div className="rounded-2xl border border-line bg-white p-8 text-center shadow-sm">
            <p className="text-sm font-semibold text-deep">
              Validating institutional record and cryptographic signature…
            </p>
            <p className="mt-1 text-xs text-muted">
              Checking issued certificates, transfer clearances, and status history.
            </p>
          </div>
        ) : null}

        {!loading && result ? (
          <section
            aria-live="polite"
            className={`rounded-2xl border p-5 shadow-sm sm:p-6 ${presentation.tone}`}
          >
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="flex items-start gap-3.5">
                <span
                  className={`inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${presentation.iconBg}`}
                >
                  <StatusIcon className="h-6 w-6" />
                </span>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`inline-flex items-center rounded-md px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider ${presentation.pillTone}`}
                    >
                      {presentation.badgeLabel}
                    </span>
                    {result.signatureVerified === true ? (
                      <span className="inline-flex items-center gap-1 rounded-md border border-emerald-300 bg-white px-2 py-0.5 text-[11px] font-semibold text-emerald-800">
                        <CheckCircle2 className="h-3 w-3" />
                        Cryptographic QR Signature Verified
                      </span>
                    ) : result.signatureVerified === false ? (
                      <span className="inline-flex items-center gap-1 rounded-md border border-rose-300 bg-white px-2 py-0.5 text-[11px] font-semibold text-rose-800">
                        <ShieldAlert className="h-3 w-3" />
                        Signature Mismatch
                      </span>
                    ) : result.valid ? (
                      <span className="inline-flex items-center gap-1 rounded-md border border-line bg-white px-2 py-0.5 text-[11px] font-semibold text-muted">
                        <FileCheck2 className="h-3 w-3" />
                        Registry Reference Lookup
                      </span>
                    ) : null}
                  </div>
                  <h3 className="mt-2 text-lg font-bold text-deep">
                    {presentation.heading}
                  </h3>
                  <p className="mt-1 text-sm text-stone-700">{result.message}</p>
                </div>
              </div>

              {result.verificationCode ? (
                <div className="rounded-xl border border-line bg-white px-3.5 py-2 text-right">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-muted">
                    Verification Code
                  </p>
                  <p className="font-mono text-sm font-bold text-deep">
                    {result.verificationCode}
                  </p>
                </div>
              ) : null}
            </div>

            {result.school || result.student ? (
              <div className="mt-6 grid gap-4 sm:grid-cols-2">
                {result.school ? (
                  <div className="rounded-xl border border-line bg-white p-4">
                    <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-muted">
                      <Building2 className="h-3.5 w-3.5 text-forest" />
                      Issuing Institution
                    </div>
                    <p className="mt-2 text-sm font-bold text-deep">
                      {result.school.schoolName}
                    </p>
                    <p className="mt-1 text-xs text-muted">
                      School Code:{" "}
                      <span className="font-mono font-semibold text-deep">
                        {result.school.schoolCode || "—"}
                      </span>
                      {result.school.county ? ` · ${result.school.county}` : ""}
                    </p>
                    <p className="mt-1 text-xs text-muted">
                      Document:{" "}
                      <span className="font-semibold text-deep">
                        {result.documentTitle}
                      </span>{" "}
                      ({result.documentCode})
                    </p>
                    <p className="mt-1 text-xs text-muted">
                      Reference:{" "}
                      <span className="font-mono font-semibold text-deep">
                        {result.referenceNo}
                      </span>
                    </p>
                  </div>
                ) : null}

                {result.student ? (
                  <div className="rounded-xl border border-line bg-white p-4">
                    <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-muted">
                      <GraduationCap className="h-3.5 w-3.5 text-forest" />
                      Learner Record Summary
                    </div>
                    <p className="mt-2 text-sm font-bold text-deep">
                      {result.student.fullName}
                    </p>
                    <dl className="mt-2 space-y-1 text-xs">
                      <div className="flex justify-between gap-2">
                        <dt className="text-muted">Admission No.</dt>
                        <dd className="font-mono font-semibold text-deep">
                          {result.student.admissionNo || "—"}
                        </dd>
                      </div>
                      {result.student.className ? (
                        <div className="flex justify-between gap-2">
                          <dt className="text-muted">Class / Stage</dt>
                          <dd className="font-semibold text-deep">
                            {result.student.className}
                          </dd>
                        </div>
                      ) : null}
                      {result.student.curriculum ? (
                        <div className="flex justify-between gap-2">
                          <dt className="text-muted">Curriculum Track</dt>
                          <dd className="font-semibold text-deep">
                            {result.student.curriculum}
                          </dd>
                        </div>
                      ) : null}
                      {result.issuedAt ? (
                        <div className="flex justify-between gap-2">
                          <dt className="text-muted">Issued / Recorded</dt>
                          <dd className="font-semibold text-deep">
                            {formatDateShort(result.issuedAt)}
                          </dd>
                        </div>
                      ) : null}
                    </dl>
                  </div>
                ) : null}
              </div>
            ) : null}

            {detailEntries.length > 0 ? (
              <div className="mt-4 rounded-xl border border-line bg-white p-4">
                <h4 className="text-xs font-bold uppercase tracking-wider text-muted">
                  Credential Attestation Details
                </h4>
                <dl className="mt-2.5 grid gap-x-6 gap-y-2 text-xs sm:grid-cols-2">
                  {detailEntries.map(([key, value]) => (
                    <div
                      key={key}
                      className="flex items-baseline justify-between gap-3 border-b border-stone-100 pb-1.5"
                    >
                      <dt className="text-muted">
                        {DETAIL_LABELS[key] || key}
                      </dt>
                      <dd className="font-semibold text-deep text-right">
                        {formatDetailValue(key, value)}
                      </dd>
                    </div>
                  ))}
                </dl>
              </div>
            ) : null}
          </section>
        ) : null}
      </main>
    </div>
  );
}
