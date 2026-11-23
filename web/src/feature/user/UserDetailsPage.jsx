import { useQuery } from "@tanstack/react-query";
import {
  ArrowLeft,
  ArrowUpRight,
  BadgeCheck,
  Baby,
  Building2,
  CalendarDays,
  Check,
  Clock3,
  KeyRound,
  Mail,
  Phone,
  ShieldCheck,
  UserRound,
} from "lucide-react";
import { Link, useParams } from "react-router-dom";
import { LoadingState } from "../../components/ui/LoadingState.jsx";
import { RetryState } from "../../components/ui/RetryState.jsx";
import { PageContainer } from "../../components/layout/PageContainer.jsx";
import { getUserDetails } from "../../lib/userApi.js";

const roleLabels = {
  ADMIN: "School administrator",
  BRANCH_ADMIN: "Branch administrator",
  TEACHER: "Teacher",
  STAFF: "Staff",
  MANAGER: "Manager",
  BURSAR: "Bursar",
  STUDENT: "Student",
  PARENT: "Parent",
};

function initials(name) {
  return (
    name
      ?.split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0].toUpperCase())
      .join("") || "U"
  );
}

function formatDate(value, options = { dateStyle: "medium" }) {
  return value ? new Date(value).toLocaleString(undefined, options) : null;
}

function SectionHeading({ eyebrow, title, description, icon: Icon }) {
  return (
    <div className="flex items-start gap-3 border-b border-line/80 pb-4">
      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-mint/45 text-forest">
        <Icon aria-hidden="true" className="size-[18px]" />
      </span>
      <div>
        {eyebrow ? (
          <p className="text-[9px] font-bold uppercase tracking-[0.15em] text-forest/70">
            {eyebrow}
          </p>
        ) : null}
        <h2 className="text-base font-semibold text-deep">{title}</h2>
        {description ? (
          <p className="mt-1 text-xs leading-5 text-muted">{description}</p>
        ) : null}
      </div>
    </div>
  );
}

function InfoItem({ label, value, icon: Icon, mono = false }) {
  return (
    <div className="min-w-0 rounded-2xl bg-page/75 p-3.5 sm:p-4">
      <div className="flex items-center gap-2 text-muted">
        {Icon ? <Icon aria-hidden="true" className="size-3.5 shrink-0" /> : null}
        <p className="text-[10px] font-bold uppercase tracking-[0.11em]">
          {label}
        </p>
      </div>
      <p
        className={`mt-2 break-words text-sm font-semibold text-deep ${
          mono ? "font-mono text-xs" : ""
        }`}
      >
        {value || <span className="font-normal text-muted">Not provided</span>}
      </p>
    </div>
  );
}

export function UserDetailsPage({ schoolId }) {
  const { userId } = useParams();
  const userQuery = useQuery({
    queryKey: ["managed-users", schoolId, "detail", userId],
    queryFn: ({ signal }) => getUserDetails(userId, schoolId, { signal }),
    enabled: Boolean(userId && schoolId),
  });
  const account = userQuery.data?.data;

  if (userQuery.isPending) {
    return <LoadingState label="Loading user profile…" />;
  }
  if (userQuery.isError) {
    return (
      <section className="mx-auto max-w-3xl rounded-3xl border border-line/80 bg-white p-6 shadow-sm">
        <h1 className="text-lg font-semibold text-deep">
          Could not load this user
        </h1>
        <RetryState
          hint={null}
          className="py-6"
          onRetry={() => userQuery.refetch()}
        />
      </section>
    );
  }

  const profile = account.profile;
  const fullName =
    [profile?.firstName, profile?.middleName, profile?.lastName]
      .filter(Boolean)
      .join(" ") || account.fullName;
  const role =
    roleLabels[account.role] || account.role || "Role not assigned";
  const designation =
    account.branchAdminTitle === "HEAD_TEACHER"
      ? "Head teacher"
      : account.branchAdminTitle === "PRINCIPAL"
        ? "Principal"
        : "";
  const profileDetails = [
    ...(profile?.admissionNo
      ? [{ label: "Admission number", value: profile.admissionNo }]
      : []),
    ...(profile?.employeeNo
      ? [{ label: "Employee number", value: profile.employeeNo }]
      : []),
    ...(profile?.department
      ? [{ label: "Department", value: profile.department }]
      : []),
    ...(profile?.jobTitle
      ? [{ label: "Job title", value: profile.jobTitle }]
      : []),
    ...(profile?.relation
      ? [{ label: "Relationship", value: profile.relation }]
      : []),
    ...(profile?.phone ? [{ label: "Profile phone", value: profile.phone }] : []),
    ...(profile?.dateOfBirth
      ? [{ label: "Date of birth", value: formatDate(profile.dateOfBirth) }]
      : []),
    ...(profile?.gender ? [{ label: "Gender", value: profile.gender }] : []),
    ...(profile?.hireDate
      ? [{ label: "Hire date", value: formatDate(profile.hireDate) }]
      : []),
    ...(profile?.admissionDate
      ? [{ label: "Admission date", value: formatDate(profile.admissionDate) }]
      : []),
  ];

  return (
    <PageContainer width="default" className="space-y-5 sm:space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/users"
          className="inline-flex min-h-11 items-center gap-2 rounded-xl px-2 text-xs font-semibold text-muted transition hover:bg-white hover:text-forest sm:min-h-9"
        >
          <ArrowLeft aria-hidden="true" className="size-4" />
          User directory
        </Link>
        <span className="inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-muted">
          <ShieldCheck aria-hidden="true" className="size-3.5 text-forest" />
          Account profile
        </span>
      </div>

      <header className="relative isolate overflow-hidden rounded-[2rem] bg-sidebar p-5 text-white shadow-xl sm:p-8 lg:p-9">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-12 -top-28 -z-10 size-96 rounded-full bg-mint-strong/10 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute bottom-0 left-1/3 -z-10 h-32 w-72 rounded-full bg-emerald-400/5 blur-3xl"
        />
        <div className="relative flex flex-col gap-6 sm:flex-row sm:items-center">
          <div className="relative shrink-0">
            <span className="grid size-[4.5rem] place-items-center rounded-[1.55rem] border border-white/15 bg-white/[0.09] text-lg font-bold text-mint-strong shadow-inner sm:size-20 sm:text-xl">
              {initials(fullName)}
            </span>
            <span
              aria-label={account.isActive ? "Account active" : "Account inactive"}
              title={account.isActive ? "Account active" : "Account inactive"}
              className={`absolute -bottom-1 -right-1 size-4 rounded-full border-[3px] border-sidebar ${
                account.isActive ? "bg-emerald-400" : "bg-slate-400"
              }`}
            />
          </div>

          <div className="min-w-0 flex-1">
            <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-mint-strong">
              School account
            </p>
            <h1 className="mt-1.5 break-words text-2xl font-semibold tracking-tight sm:text-3xl">
              {fullName}
            </h1>
            <p className="mt-1 break-all text-sm text-white/60 sm:truncate">
              {account.email}
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.07] px-3 py-1.5 text-[11px] font-semibold text-white/85">
                <BadgeCheck
                  aria-hidden="true"
                  className="size-3.5 text-mint-strong"
                />
                {role}
              </span>
              {designation ? (
                <span className="rounded-full border border-white/10 bg-white/[0.07] px-3 py-1.5 text-[11px] font-medium text-white/70">
                  {designation}
                </span>
              ) : null}
              <span
                className={`rounded-full px-3 py-1.5 text-[11px] font-semibold ${
                  account.isActive
                    ? "bg-emerald-300/15 text-emerald-100"
                    : "bg-white/10 text-white/70"
                }`}
              >
                {account.isActive ? "Active" : "Inactive"}
              </span>
            </div>
          </div>

          <Link
            to="/users"
            className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 self-start rounded-xl border border-white/15 bg-white/[0.06] px-3.5 text-xs font-semibold text-white/80 transition hover:border-white/30 hover:bg-white/[0.12] hover:text-white sm:min-h-10 sm:self-center"
          >
            <ArrowLeft aria-hidden="true" className="size-3.5 sm:hidden" />
            Back to users
            <ArrowUpRight aria-hidden="true" className="hidden size-3.5 sm:block" />
          </Link>
        </div>

        <div className="relative mt-6 grid gap-2 border-t border-white/10 pt-5 sm:grid-cols-3 sm:gap-3">
          <div className="flex items-center gap-2.5 rounded-xl bg-white/[0.045] px-3 py-2.5">
            <Building2
              aria-hidden="true"
              className="size-4 shrink-0 text-mint-strong"
            />
            <span className="min-w-0">
              <span className="block text-[9px] font-semibold uppercase tracking-[0.12em] text-white/45">
                Workspace
              </span>
              <span className="mt-0.5 block truncate text-xs font-semibold text-white/85">
                {account.branchName || "School-wide"}
              </span>
            </span>
          </div>
          <div className="flex items-center gap-2.5 rounded-xl bg-white/[0.045] px-3 py-2.5">
            <CalendarDays
              aria-hidden="true"
              className="size-4 shrink-0 text-mint-strong"
            />
            <span className="min-w-0">
              <span className="block text-[9px] font-semibold uppercase tracking-[0.12em] text-white/45">
                Joined
              </span>
              <span className="mt-0.5 block truncate text-xs font-semibold text-white/85">
                {formatDate(account.createdAt) || "Date unavailable"}
              </span>
            </span>
          </div>
          <div className="flex items-center gap-2.5 rounded-xl bg-white/[0.045] px-3 py-2.5">
            <Clock3
              aria-hidden="true"
              className="size-4 shrink-0 text-mint-strong"
            />
            <span className="min-w-0">
              <span className="block text-[9px] font-semibold uppercase tracking-[0.12em] text-white/45">
                Last sign-in
              </span>
              <span className="mt-0.5 block truncate text-xs font-semibold text-white/85">
                {formatDate(account.lastLoginAt) || "Never signed in"}
              </span>
            </span>
          </div>
        </div>
      </header>

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_19rem]">
        <div className="space-y-5">
          <section className="rounded-3xl border border-line/80 bg-white p-4 shadow-[0_18px_45px_-34px_rgba(13,47,34,0.38)] sm:p-6">
            <SectionHeading
              eyebrow="Account"
              title="Contact & account"
              description="The details attached to this sign-in."
              icon={UserRound}
            />
            <dl className="mt-4 grid gap-3 sm:grid-cols-2">
              <InfoItem
                label="Email address"
                value={account.email}
                icon={Mail}
              />
              <InfoItem
                label="Phone number"
                value={account.phone}
                icon={Phone}
              />
              <InfoItem
                label="Username"
                value={account.username}
                icon={UserRound}
              />
              <InfoItem
                label="Sign-in method"
                value={
                  account.authProvider === "GOOGLE"
                    ? "Google"
                    : account.authProvider || "School SMIS"
                }
                icon={KeyRound}
              />
            </dl>
          </section>

          <section className="rounded-3xl border border-line/80 bg-white p-4 shadow-[0_18px_45px_-34px_rgba(13,47,34,0.38)] sm:p-6">
            <SectionHeading
              eyebrow="School record"
              title="Linked profile"
              description="Student, parent, or employee information associated with this account."
              icon={Building2}
            />
            {profile ? (
              <>
                {profileDetails.length ? (
                  <dl className="mt-4 grid gap-3 sm:grid-cols-2">
                    {profileDetails.map(({ label, value }) => (
                      <InfoItem
                        key={label}
                        label={label}
                        value={value}
                        icon={
                          label === "Admission number" ? Baby : BadgeCheck
                        }
                        mono={label.includes("number")}
                      />
                    ))}
                  </dl>
                ) : (
                  <p className="mt-4 rounded-2xl bg-page/75 px-4 py-4 text-sm text-muted">
                    A school profile is linked, but there are no additional
                    profile details to show.
                  </p>
                )}
                {profile.children?.length ? (
                  <div className="mt-5 border-t border-line/80 pt-4">
                    <div className="mb-3 flex items-center justify-between gap-3">
                      <div>
                        <h3 className="text-sm font-semibold text-deep">
                          Linked students
                        </h3>
                        <p className="mt-0.5 text-xs text-muted">
                          Students connected to this parent account.
                        </p>
                      </div>
                      <span className="grid size-8 shrink-0 place-items-center rounded-xl bg-mint/45 text-forest">
                        <Baby aria-hidden="true" className="size-4" />
                      </span>
                    </div>
                    <ul className="grid gap-2 sm:grid-cols-2">
                      {profile.children.map((child) => (
                        <li key={child.id}>
                          <div className="flex min-w-0 items-center gap-3 rounded-2xl border border-line/80 bg-white p-3">
                            <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-mint/45 text-[10px] font-bold text-forest">
                              {initials(
                                [
                                  child.firstName,
                                  child.middleName,
                                  child.lastName,
                                ]
                                  .filter(Boolean)
                                  .join(" "),
                              )}
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-xs font-semibold text-deep">
                                {[
                                  child.firstName,
                                  child.middleName,
                                  child.lastName,
                                ]
                                  .filter(Boolean)
                                  .join(" ")}
                              </span>
                              <span className="mt-0.5 block truncate text-[10px] text-muted">
                                {child.admissionNo || "Student account"}
                              </span>
                              {child.isSuspended ? (
                                <span className="mt-1 inline-flex rounded-full bg-error-soft px-2 py-0.5 text-[10px] font-bold text-error">
                                  Suspended
                                </span>
                              ) : null}
                            </span>
                          </div>
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}
              </>
            ) : (
              <div className="mt-4 flex items-start gap-3 rounded-2xl bg-page/75 p-4">
                <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-white text-muted">
                  <UserRound aria-hidden="true" className="size-4" />
                </span>
                <div>
                  <p className="text-sm font-semibold text-deep">
                    No linked school profile
                  </p>
                  <p className="mt-1 text-xs leading-5 text-muted">
                    This account does not have an employee, student, or parent
                    record attached.
                  </p>
                </div>
              </div>
            )}
          </section>
        </div>

        <aside className="space-y-5">
          <section className="overflow-hidden rounded-3xl border border-line/80 bg-white shadow-sm">
            <div className="bg-page/65 p-4 sm:p-5">
              <p className="text-[9px] font-bold uppercase tracking-[0.16em] text-forest/70">
                Access snapshot
              </p>
              <h2 className="mt-1 text-base font-semibold text-deep">
                Account access
              </h2>
            </div>
            <div className="space-y-4 p-4 sm:p-5">
              <div className="flex items-start gap-3">
                <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-mint/45 text-forest">
                  <ShieldCheck aria-hidden="true" className="size-4" />
                </span>
                <div className="min-w-0">
                  <p className="text-[10px] font-bold uppercase tracking-[0.1em] text-muted">
                    Assigned role
                  </p>
                  <p className="mt-1 text-sm font-semibold text-deep">
                    {role}
                  </p>
                  {designation ? (
                    <p className="mt-0.5 text-xs text-muted">{designation}</p>
                  ) : null}
                </div>
              </div>

              <div className="flex items-start gap-3 border-t border-line/70 pt-4">
                <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-mint/45 text-forest">
                  <Building2 aria-hidden="true" className="size-4" />
                </span>
                <div className="min-w-0">
                  <p className="text-[10px] font-bold uppercase tracking-[0.1em] text-muted">
                    Workspace
                  </p>
                  <p className="mt-1 truncate text-sm font-semibold text-deep">
                    {account.branchName || "School-wide"}
                  </p>
                </div>
              </div>
            </div>
          </section>

          <section
            className={`rounded-3xl border p-4 sm:p-5 ${
              account.mustChangePassword
                ? "border-amber-200 bg-amber-50/80"
                : "border-emerald-100 bg-emerald-50/70"
            }`}
          >
            <span
              className={`grid size-10 place-items-center rounded-xl ${
                account.mustChangePassword
                  ? "bg-white text-amber-700"
                  : "bg-white text-emerald-700"
              }`}
            >
              {account.mustChangePassword ? (
                <KeyRound aria-hidden="true" className="size-5" />
              ) : (
                <Check aria-hidden="true" className="size-5" />
              )}
            </span>
            <p
              className={`mt-4 text-[9px] font-bold uppercase tracking-[0.15em] ${
                account.mustChangePassword
                  ? "text-amber-800/70"
                  : "text-emerald-800/70"
              }`}
            >
              Sign-in security
            </p>
            <h2 className="mt-1 text-sm font-semibold text-deep">
              {account.mustChangePassword
                ? "Password update required"
                : "Password is up to date"}
            </h2>
            <p className="mt-1.5 text-xs leading-5 text-muted">
              {account.mustChangePassword
                ? "The account must choose a new password at the next sign-in."
                : "No pending password change is required for this account."}
            </p>
          </section>

          <section className="rounded-3xl border border-line/80 bg-white p-4 shadow-sm sm:p-5">
            <h2 className="text-sm font-semibold text-deep">Account activity</h2>
            <div className="mt-3 flex items-start gap-3">
              <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-page text-forest">
                <Clock3 aria-hidden="true" className="size-4" />
              </span>
              <div className="min-w-0">
                <p className="text-[10px] font-bold uppercase tracking-[0.1em] text-muted">
                  Last sign-in
                </p>
                <p className="mt-1 text-xs font-semibold text-deep">
                  {formatDate(account.lastLoginAt) || "Never signed in"}
                </p>
              </div>
            </div>
            <div className="mt-4 flex items-start gap-3 border-t border-line/70 pt-4">
              <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-page text-forest">
                <CalendarDays aria-hidden="true" className="size-4" />
              </span>
              <div className="min-w-0">
                <p className="text-[10px] font-bold uppercase tracking-[0.1em] text-muted">
                  Account created
                </p>
                <p className="mt-1 text-xs font-semibold text-deep">
                  {formatDate(account.createdAt) || "Date unavailable"}
                </p>
              </div>
            </div>
          </section>
        </aside>
      </div>
    </PageContainer>
  );
}
