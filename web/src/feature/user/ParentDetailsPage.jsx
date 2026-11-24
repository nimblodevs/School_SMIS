import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  ArrowRight,
  Baby,
  Pencil,
  PhoneCall,
  ShieldCheck,
  UsersRound,
} from "lucide-react";
import { LoadingState } from "../../components/ui/LoadingState.jsx";
import { RetryState } from "../../components/ui/RetryState.jsx";
import { PageContainer } from "../../components/layout/PageContainer.jsx";
import { notifyError, notifySuccess } from "../../lib/notifications.js";
import { listSchoolBranches } from "../../lib/schoolApi.js";
import { getParent, updateParent } from "../../lib/userApi.js";
import { listStudents } from "../../lib/studentsApi.js";
import { useAuth } from "../../lib/useAuth.js";
import { useDebouncedValue } from "../../lib/useDebouncedValue.js";
import { canAccessAllPagesInDevelopment } from "../../lib/developmentPageAccess.js";
import { ModalShell } from "../student/StudentForm.jsx";
import { EditParentForm } from "./StudentParentDirectoryPage.jsx";
import { formatDate } from "../../utils/date.js";

const relationLabels = {
  MOTHER: "Mother",
  FATHER: "Father",
  GUARDIAN: "Guardian",
};

function DetailRow({ label, value }) {
  return (
    <div className="flex items-start justify-between gap-3 border-b border-line/60 py-2.5 last:border-b-0">
      <dt className="shrink-0 text-xs font-semibold text-muted">{label}</dt>
      <dd className="min-w-0 break-words text-right text-sm text-deep">
        {value || "—"}
      </dd>
    </div>
  );
}

export function ParentDetailsPage() {
  const { parentId } = useParams();
  const navigate = useNavigate();
  const actor = useAuth((state) => state.user);
  const queryClient = useQueryClient();
  const isPlatformAdmin =
    actor?.role === "SUPER_ADMIN" && !actor.isImpersonated;
  const branchLocked = actor?.role === "BRANCH_ADMIN";
  const canEditParent =
    canAccessAllPagesInDevelopment(actor) ||
    actor?.role === "ADMIN" ||
    isPlatformAdmin;
  const [schoolId, setSchoolId] = useState(
    () =>
      actor?.schoolId ||
      window.sessionStorage.getItem("schoolSmisSupportSchoolId") ||
      "",
  );
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [linkSearch, setLinkSearch] = useState("");
  const debouncedLinkSearch = useDebouncedValue(linkSearch);
  const selectedSchoolId = isPlatformAdmin ? schoolId : actor?.schoolId;

  useEffect(() => {
    if (!isPlatformAdmin) return undefined;
    const handleSupportScopeChange = () =>
      setSchoolId(
        window.sessionStorage.getItem("schoolSmisSupportSchoolId") || "",
      );
    window.addEventListener(
      "schoolSmisSupportScopeChanged",
      handleSupportScopeChange,
    );
    return () =>
      window.removeEventListener(
        "schoolSmisSupportScopeChanged",
        handleSupportScopeChange,
      );
  }, [isPlatformAdmin]);

  const detailsQuery = useQuery({
    queryKey: ["parents-directory", selectedSchoolId, "detail", parentId],
    queryFn: ({ signal }) => getParent(parentId, selectedSchoolId, { signal }),
    enabled: Boolean(selectedSchoolId && parentId),
  });
  const branchesQuery = useQuery({
    queryKey: ["schools", selectedSchoolId, "branches"],
    queryFn: () => listSchoolBranches(selectedSchoolId),
    enabled: Boolean(selectedSchoolId && isEditOpen),
  });
  const linkStudentsQuery = useQuery({
    queryKey: ["students", selectedSchoolId, "link-search", debouncedLinkSearch],
    queryFn: () =>
      listStudents(
        {
          schoolId: selectedSchoolId,
          search: debouncedLinkSearch || undefined,
          isActive: "true",
          pageSize: 50,
        },
        {},
      ),
    enabled: Boolean(selectedSchoolId && isEditOpen),
  });
  const parent = detailsQuery.data?.data;
  const branches = branchesQuery.data || [];
  const students = linkStudentsQuery.data?.data?.items || [];
  const studentLink = {
    students,
    isLoading: linkStudentsQuery.isFetching,
    search: linkSearch,
    onSearchChange: setLinkSearch,
  };

  const updateMutation = useMutation({
    mutationFn: (body) => updateParent(parentId, body, selectedSchoolId),
    onSuccess: async () => {
      setIsEditOpen(false);
      notifySuccess("Parent record updated.", {
        description: "Directory details and student links are up to date.",
      });
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: ["parents-directory", selectedSchoolId],
        }),
        queryClient.invalidateQueries({
          queryKey: ["managed-users", selectedSchoolId],
        }),
        queryClient.invalidateQueries({ queryKey: ["students"] }),
      ]);
    },
    onError: notifyError,
  });

  if (!selectedSchoolId) {
    return (
      <PageContainer width="wide">
        <p className="rounded-3xl border border-line bg-white px-5 py-14 text-center text-sm text-muted">
          Choose a school in the top navigation to view this parent.
        </p>
      </PageContainer>
    );
  }

  return (
    <PageContainer width="wide" className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <button
          type="button"
          onClick={() => navigate("/parents")}
          className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-line bg-white px-3.5 text-sm font-semibold text-forest transition hover:bg-mint/30 sm:min-h-10"
        >
          <ArrowLeft aria-hidden="true" className="size-4" />
          Back to parents
        </button>
        {parent && canEditParent ? (
          <button
            type="button"
            onClick={() => {
              setLinkSearch("");
              setIsEditOpen(true);
            }}
            className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-line bg-white px-3.5 text-sm font-semibold text-forest transition hover:bg-mint/30 sm:min-h-10"
          >
            <Pencil aria-hidden="true" className="size-4" />
            Edit details
          </button>
        ) : null}
      </div>

      {detailsQuery.isPending ? (
        <LoadingState label="Loading parent details…" />
      ) : detailsQuery.isError ? (
        <RetryState
          label="Parent details unavailable"
          onRetry={() => detailsQuery.refetch()}
        />
      ) : parent ? (
        <>
          <header className="relative overflow-hidden rounded-[2rem] bg-sidebar p-5 text-white shadow-xl sm:p-8">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-12 -top-24 size-80 rounded-full bg-mint-strong/10 blur-3xl"
            />
            <div className="relative flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
              <div className="min-w-0">
                <p className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.15em] text-mint-strong">
                  <UsersRound aria-hidden="true" className="size-4" />
                  Guardian profile
                </p>
                <h1 className="mt-2 break-words text-2xl font-semibold tracking-tight sm:text-3xl">
                  {parent.fullName}
                </h1>
                <p className="mt-2 break-words text-sm text-white/70">
                  {[
                    relationLabels[parent.relation] || parent.relation,
                    parent.phone,
                    parent.email,
                  ]
                    .filter(Boolean)
                    .join(" · ") || "No contact details on record"}
                </p>
              </div>
              <span
                className={`inline-flex w-fit rounded-full px-3 py-1.5 text-xs font-bold ${
                  !parent.userId
                    ? "bg-amber-100 text-amber-800"
                    : parent.accountActive
                      ? "bg-emerald-100 text-emerald-800"
                      : "bg-slate-200 text-slate-700"
                }`}
              >
                {!parent.userId
                  ? "No login account"
                  : parent.accountActive
                    ? "Active account"
                    : "Inactive account"}
              </span>
            </div>
          </header>

          <div className="grid gap-5 lg:grid-cols-3">
            <section className="rounded-3xl border border-line/80 bg-white p-5 shadow-sm">
              <h2 className="flex items-center gap-2 font-semibold text-deep">
                <ShieldCheck aria-hidden="true" className="size-4 text-forest" />
                Personal details
              </h2>
              <dl className="mt-3">
                <DetailRow label="Full name" value={parent.fullName} />
                <DetailRow
                  label="Relationship"
                  value={relationLabels[parent.relation] || parent.relation}
                />
                <DetailRow label="Phone" value={parent.phone} />
                <DetailRow label="Email" value={parent.email} />
                <DetailRow label="National ID" value={parent.nationalIdNumber} />
                <DetailRow label="Passport no" value={parent.passportNumber} />
                <DetailRow
                  label="Branch"
                  value={
                    branches.find((branch) => branch.id === parent.branchId)
                      ?.name || "School-wide / unassigned"
                  }
                />
                <DetailRow
                  label="Record created"
                  value={formatDate(parent.createdAt)}
                />
              </dl>
            </section>

            <section className="space-y-5 lg:col-span-2">
              <div className="rounded-3xl border border-line/80 bg-white p-5 shadow-sm">
                <h2 className="flex items-center gap-2 font-semibold text-deep">
                  <Baby aria-hidden="true" className="size-4 text-forest" />
                  Linked students
                </h2>
                {parent.linkedStudents?.length ? (
                  <ul className="mt-3 grid gap-3 sm:grid-cols-2">
                    {parent.linkedStudents.map((child) => (
                      <li
                        key={child.id}
                        className="flex items-center justify-between gap-3 rounded-2xl border border-line/70 px-4 py-3"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-deep">
                            {child.name}
                          </p>
                          {child.isSuspended ? (
                            <span className="mt-1 inline-flex rounded-full bg-error-soft px-2 py-0.5 text-[10px] font-bold text-error">
                              Suspended
                            </span>
                          ) : null}
                          <p className="mt-0.5 truncate text-xs text-muted">
                            {child.admissionNo || "No admission number"}
                          </p>
                        </div>
                        <Link
                          to={`/students/${child.id}`}
                          className="inline-flex min-h-11 shrink-0 items-center gap-1 rounded-lg border border-line px-3 text-xs font-semibold text-forest hover:bg-mint/30 sm:min-h-9 sm:px-2.5"
                        >
                          Details
                          <ArrowRight aria-hidden="true" className="size-3.5" />
                        </Link>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-3 rounded-2xl border border-dashed border-line px-4 py-6 text-center text-xs text-muted">
                    No students are linked to this guardian yet. Use Edit
                    details to connect them.
                  </p>
                )}
              </div>

              <div className="rounded-3xl border border-line/80 bg-white p-5 shadow-sm">
                <h2 className="font-semibold text-deep">Account access</h2>
                <p className="mt-3 text-xs leading-relaxed text-muted">
                  {parent.userId
                    ? `This guardian signs in as ${parent.username || parent.email}. Deactivate the account from the parents directory.`
                    : "Guardians created during enrolment have no sign-in account. They still appear in the directory and can be linked to students."}
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {parent.userId ? (
                    <Link
                      to={`/users/${parent.userId}`}
                      className="inline-flex min-h-11 items-center gap-1 rounded-lg border border-line px-3 text-xs font-semibold text-forest hover:bg-mint/30 sm:min-h-9"
                    >
                      Open account
                      <ArrowRight aria-hidden="true" className="size-3.5" />
                    </Link>
                  ) : null}
                  <Link
                    to="/parents"
                    className="inline-flex min-h-11 items-center gap-1 rounded-lg border border-line px-3 text-xs font-semibold text-forest hover:bg-mint/30 sm:min-h-9"
                  >
                    Parents directory
                    <ArrowRight aria-hidden="true" className="size-3.5" />
                  </Link>
                  <Link
                    to="/cocurricular"
                    className="inline-flex min-h-11 items-center gap-1 rounded-lg border border-line px-3 text-xs font-semibold text-forest hover:bg-mint/30 sm:min-h-9"
                  >
                    Co-curricular
                    <ArrowRight aria-hidden="true" className="size-3.5" />
                  </Link>
                </div>
              </div>

              <div className="rounded-3xl border border-line/80 bg-white p-5 shadow-sm">
                <h2 className="flex items-center gap-2 font-semibold text-deep">
                  <PhoneCall aria-hidden="true" className="size-4 text-forest" />
                  Contact summary
                </h2>
                <p className="mt-3 text-sm text-deep">
                  {parent.phone || "No phone on record"}
                </p>
                <p className="mt-1 break-all text-xs text-muted">
                  {parent.email || "No email on record"}
                </p>
              </div>
            </section>
          </div>

          {isEditOpen ? (
            <ModalShell
              eyebrow="Guardian record"
              title={`Edit ${parent.fullName}`}
              description="Sign-in username and identity documents cannot be changed here."
              onClose={() => setIsEditOpen(false)}
            >
              <EditParentForm
                key={parent.id}
                initial={parent}
                branches={branches}
                branchLocked={branchLocked}
                studentLink={studentLink}
                saving={updateMutation.isPending}
                onCancel={() => setIsEditOpen(false)}
                onSubmit={(body) => updateMutation.mutate(body)}
              />
            </ModalShell>
          ) : null}
        </>
      ) : null}
    </PageContainer>
  );
}

export default ParentDetailsPage;
