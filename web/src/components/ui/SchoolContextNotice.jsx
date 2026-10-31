import { Building2 } from "lucide-react";
import { formatSchoolName } from "../../lib/formatSchoolName.js";

export function SchoolContextNotice({ school, isLoading = false, error }) {
  const schoolName = school?.schoolName
    ? formatSchoolName(school.schoolName)
    : null;

  return (
    <div
      className="mb-5 flex items-start gap-3 rounded-2xl border border-line bg-mint/30 px-4 py-3"
      aria-live="polite"
    >
      <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-xl bg-white text-forest">
        <Building2 aria-hidden="true" className="size-4" />
      </span>
      <div className="min-w-0">
        <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-forest">
          Adding to school
        </p>
        {schoolName ? (
          <p className="mt-0.5 break-words text-sm font-semibold text-deep">
            {schoolName}
            {school.schoolCode ? (
              <span className="ml-1.5 text-xs font-medium text-muted">
                · {school.schoolCode}
              </span>
            ) : null}
          </p>
        ) : isLoading ? (
          <p className="mt-0.5 text-sm text-muted">Loading school details…</p>
        ) : error ? (
          <p role="alert" className="mt-0.5 text-sm text-error">
            Could not load the school name: {error.message}
          </p>
        ) : (
          <p className="mt-0.5 text-sm text-error">
            School details are unavailable.
          </p>
        )}
      </div>
    </div>
  );
}
