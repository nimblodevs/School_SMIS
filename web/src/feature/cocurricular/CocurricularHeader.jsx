import { Trophy } from "lucide-react";

const SECTION_COPY = {
  activities: {
    title: "Clubs, sports & activities",
    subtitle:
      "Manage school clubs, sports teams, term schedules, patrons, and activity rosters.",
  },
  patron: {
    title: "Patron dashboard",
    subtitle:
      "Track assigned activities, upcoming practice roll calls, and scheduled fixtures or trips.",
  },
  reports: {
    title: "Co-curricular reports",
    subtitle:
      "Analyze participation rates, session attendance, unassigned learners, and termly awards.",
  },
};

export function CocurricularHeader({ section = "activities", action = null }) {
  const copy = SECTION_COPY[section] || SECTION_COPY.activities;

  return (
    <header className="rounded-3xl border border-line bg-surface p-5 shadow-sm sm:p-7">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.15em] text-forest">
            <Trophy aria-hidden="true" className="size-4" />
            Co-curricular
          </p>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight text-deep sm:text-3xl">
            {copy.title}
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm text-muted">{copy.subtitle}</p>
        </div>
        {action}
      </div>
    </header>
  );
}
