import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import {
  ArrowLeft,
  BadgeCheck,
  Save,
  ShieldCheck,
  UserRound,
} from "lucide-react";
import { Link } from "react-router-dom";
import { notifyError, notifySuccess } from "../../lib/notifications.js";
import { authApi } from "../../lib/authApi.js";
import { useAuth } from "../../lib/useAuth.js";

const inputClass =
  "w-full rounded-xl border border-line bg-white px-3.5 py-3 text-sm text-deep outline-none transition placeholder:text-muted/60 focus:border-forest focus:ring-2 focus:ring-mint";
const labelClass = "grid gap-2 text-xs font-semibold text-deep";

export function UserProfilePage() {
  const user = useAuth((state) => state.user);
  const refreshUser = useAuth((state) => state.refreshUser);
  const profile =
    user.teacher || user.staff || user.student || user.parent || null;
  const [values, setValues] = useState({
    firstName: profile?.firstName || "",
    middleName: profile?.middleName || "",
    lastName: profile?.lastName || "",
    phone: user.phone || "",
  });
  const updateMutation = useMutation({
    mutationFn: (body) => authApi.updateMyProfile(body),
    onSuccess: async () => {
      try {
        await refreshUser();
        notifySuccess("Your profile has been updated.");
      } catch (error) {
        notifyError(error);
      }
    },
    onError: notifyError,
  });
  const fullName = user.fullName || "School SMIS user";
  const role =
    user.role === "BRANCH_ADMIN"
      ? `Branch administrator${
          user.branchAdminTitle === "HEAD_TEACHER"
            ? " · Head Teacher"
            : user.branchAdminTitle === "PRINCIPAL"
              ? " · Principal"
              : ""
        }`
      : user.role || "User";
  const initials = fullName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join("");
  const setField = (field) => (event) =>
    setValues((previous) => ({ ...previous, [field]: event.target.value }));

  const submit = (event) => {
    event.preventDefault();
    updateMutation.mutate({
      ...(profile
        ? {
            firstName: values.firstName,
            middleName: values.middleName,
            lastName: values.lastName,
          }
        : {}),
      ...(values.phone.trim() || user.phone
        ? { phone: values.phone.trim() || null }
        : {}),
    });
  };

  return (
    <div className="mx-auto w-full max-w-5xl space-y-6">
      <header className="relative overflow-hidden rounded-[2rem] bg-sidebar p-6 text-white shadow-xl sm:p-9">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-10 -top-24 size-80 rounded-full bg-mint-strong/10 blur-3xl"
        />
        <div className="relative flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <Link
              to="/overview"
              className="inline-flex items-center gap-2 text-xs font-semibold text-white/60 transition hover:text-white"
            >
              <ArrowLeft aria-hidden="true" className="size-3.5" />
              Back to overview
            </Link>
            <p className="mt-6 text-xs font-bold uppercase tracking-[0.18em] text-mint-strong">
              Personal workspace
            </p>
            <h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">
              Your profile
            </h1>
            <p className="mt-2 max-w-xl text-sm text-white/65">
              Keep the details connected to your School SMIS account up to date.
            </p>
          </div>
          <div className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.07] p-3.5 backdrop-blur">
            <span className="grid size-12 place-items-center rounded-2xl bg-mint-strong text-sm font-bold text-forest shadow-lg">
              {initials || <UserRound aria-hidden="true" className="size-5" />}
            </span>
            <span className="min-w-0">
              <span className="block max-w-52 truncate text-sm font-semibold">
                {fullName}
              </span>
              <span className="mt-1 inline-flex items-center gap-1.5 text-[11px] text-white/60">
                <BadgeCheck
                  aria-hidden="true"
                  className="size-3.5 text-mint-strong"
                />
                {role}
              </span>
            </span>
          </div>
        </div>
      </header>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_18rem]">
        <form
          onSubmit={submit}
          className="rounded-3xl border border-line/80 bg-white p-5 shadow-[0_18px_45px_-34px_rgba(13,47,34,0.42)] sm:p-7"
        >
          <div className="flex items-start justify-between gap-4 border-b border-line pb-5">
            <div>
              <h2 className="text-lg font-semibold text-deep">
                Personal information
              </h2>
              <p className="mt-1 text-sm text-muted">
                Your email address and role are managed by your school.
              </p>
            </div>
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-mint/50 text-forest">
              <UserRound aria-hidden="true" className="size-4.5" />
            </span>
          </div>

          {profile ? (
            <div className="mt-5 grid gap-4 sm:grid-cols-3">
              <label className={labelClass}>
                First name
                <input
                  className={inputClass}
                  value={values.firstName}
                  onChange={setField("firstName")}
                  required
                  maxLength={100}
                />
              </label>
              <label className={labelClass}>
                Middle name
                <input
                  className={inputClass}
                  value={values.middleName}
                  onChange={setField("middleName")}
                  maxLength={100}
                />
              </label>
              <label className={labelClass}>
                Last name
                <input
                  className={inputClass}
                  value={values.lastName}
                  onChange={setField("lastName")}
                  required
                  maxLength={100}
                />
              </label>
            </div>
          ) : null}

          <div className={`mt-4 grid gap-4 ${profile ? "sm:grid-cols-2" : ""}`}>
            <label className={labelClass}>
              Email address
              <input className={inputClass} value={user.email || ""} disabled />
              <span className="font-normal text-muted">
                Contact a school administrator to change your email.
              </span>
            </label>
            <label className={labelClass}>
              Phone number
              <input
                className={inputClass}
                type="tel"
                minLength={7}
                maxLength={30}
                value={values.phone}
                onChange={setField("phone")}
                placeholder="Add a contact number"
              />
            </label>
          </div>

          <div className="mt-6 flex flex-col-reverse gap-3 border-t border-line pt-5 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs text-muted">
              Changes are saved to your account immediately.
            </p>
            <button
              type="submit"
              disabled={
                updateMutation.isPending ||
                (!profile && !values.phone.trim() && !user.phone)
              }
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-forest px-5 text-sm font-bold text-on-forest shadow-lg shadow-forest/15 transition hover:bg-deep disabled:cursor-wait disabled:opacity-60"
            >
              <Save aria-hidden="true" className="size-4" />
              {updateMutation.isPending ? "Saving…" : "Save changes"}
            </button>
          </div>
        </form>

        <aside className="space-y-4">
          <section className="rounded-3xl border border-line/80 bg-white p-5 shadow-sm">
            <span className="grid size-10 place-items-center rounded-xl bg-page text-forest">
              <ShieldCheck aria-hidden="true" className="size-5" />
            </span>
            <h2 className="mt-4 font-semibold text-deep">Account security</h2>
            <p className="mt-1 text-sm leading-6 text-muted">
              Your role and sign-in email are protected from profile edits.
              Change your password any time from the account menu.
            </p>
            <Link
              to="/auth/change-password"
              className="mt-4 inline-flex text-xs font-bold text-forest hover:text-deep"
            >
              Change password
              <span aria-hidden="true" className="ml-1">
                ↗
              </span>
            </Link>
          </section>
          <section className="rounded-3xl border border-forest/10 bg-mint/30 p-5">
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-forest/70">
              Your account
            </p>
            <p className="mt-2 text-sm font-semibold text-deep">{role}</p>
            <p className="mt-1 text-xs text-muted">
              Member since{" "}
              {user.createdAt
                ? new Date(user.createdAt).toLocaleDateString()
                : "—"}
            </p>
          </section>
        </aside>
      </div>
    </div>
  );
}
