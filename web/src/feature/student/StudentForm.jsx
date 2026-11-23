import { useEffect, useMemo, useState } from "react";
import { Check, X } from "lucide-react";
import { LinkSearchFieldset } from "../../components/ui/LinkSearchFieldset.jsx";
import { InputField } from "../../components/ui/InputField.jsx";
import { inputClass } from "./studentFormStyles.js";

const labelClass = "grid gap-1.5 text-xs font-semibold text-deep";

const bloodGroupLabels = {
  A_POSITIVE: "A+",
  A_NEGATIVE: "A-",
  B_POSITIVE: "B+",
  B_NEGATIVE: "B-",
  AB_POSITIVE: "AB+",
  AB_NEGATIVE: "AB-",
  O_POSITIVE: "O+",
  O_NEGATIVE: "O-",
};
const identityOptions = [
  { value: "nationalIdNumber", label: "National ID" },
  { value: "passportNumber", label: "Passport" },
];

export function StudentForm({
  mode,
  initial,
  branches,
  branchLocked,
  years,
  classes,
  guardianLink,
  saving,
  onCancel,
  onSubmit,
}) {
  const isCreate = mode === "create";
  const [values, setValues] = useState(() => ({
    firstName: initial?.firstName || "",
    middleName: initial?.middleName || "",
    lastName: initial?.lastName || "",
    gender: initial?.gender || "",
    dateOfBirth: initial?.dateOfBirth || "",
    admissionNo: initial?.admissionNo || "",
    admissionDate: initial?.admissionDate || "",
    identityType: initial?.nationalIdNumber
      ? "nationalIdNumber"
      : "passportNumber",
    nationalIdNumber: initial?.nationalIdNumber || "",
    passportNumber: initial?.passportNumber || "",
    birthCertificateNumber: initial?.birthCertificateNumber || "",
    bloodGroup: initial?.bloodGroup || "",
    branchId: initial?.branchId || "",
    academicYearId: "",
    classLevelId: "",
    streamId: "",
    guardianIds: [],
  }));
  const setField = (field) => (event) =>
    setValues((previous) => ({ ...previous, [field]: event.target.value }));
  const toggleGuardian = (id) =>
    setValues((previous) => ({
      ...previous,
      guardianIds: previous.guardianIds.includes(id)
        ? previous.guardianIds.filter((guardianId) => guardianId !== id)
        : [...previous.guardianIds, id],
    }));
  const streams = useMemo(
    () => classes.find((level) => level.id === values.classLevelId)?.streams || [],
    [classes, values.classLevelId],
  );

  const submit = (event) => {
    event.preventDefault();
    const identityValue = values[values.identityType].trim();
    const placement =
      isCreate && values.academicYearId && values.streamId
        ? {
            academicYearId: values.academicYearId,
            streamId: values.streamId,
          }
        : undefined;
    if (isCreate) {
      onSubmit({
        firstName: values.firstName.trim(),
        ...(values.middleName.trim()
          ? { middleName: values.middleName.trim() }
          : {}),
        lastName: values.lastName.trim(),
        gender: values.gender,
        dateOfBirth: values.dateOfBirth,
        ...(identityValue ? { [values.identityType]: identityValue } : {}),
        ...(values.birthCertificateNumber.trim()
          ? { birthCertificateNumber: values.birthCertificateNumber.trim() }
          : {}),
        ...(values.bloodGroup ? { bloodGroup: values.bloodGroup } : {}),
        ...(values.admissionNo.trim()
          ? { admissionNo: values.admissionNo.trim() }
          : {}),
        ...(values.admissionDate ? { admissionDate: values.admissionDate } : {}),
        ...(branchLocked ? {} : { branchId: values.branchId || null }),
        ...(placement ? { placement } : {}),
        ...(values.guardianIds.length
          ? { guardianIds: values.guardianIds }
          : {}),
      });
      return;
    }
    onSubmit({
      firstName: values.firstName.trim(),
      middleName: values.middleName.trim() || null,
      lastName: values.lastName.trim(),
      ...(values.gender ? { gender: values.gender } : {}),
      ...(values.dateOfBirth ? { dateOfBirth: values.dateOfBirth } : {}),
      ...(identityValue ? { [values.identityType]: identityValue } : {}),
      ...(values.birthCertificateNumber.trim()
        ? { birthCertificateNumber: values.birthCertificateNumber.trim() }
        : {}),
      bloodGroup: values.bloodGroup || null,
      ...(branchLocked ? {} : { branchId: values.branchId || null }),
    });
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <InputField
          label="First name"
          value={values.firstName}
          onChange={setField("firstName")}
          required
        />
        <InputField
          label="Middle name"
          value={values.middleName}
          onChange={setField("middleName")}
        />
        <InputField
          label="Last name"
          value={values.lastName}
          onChange={setField("lastName")}
          required
        />
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className={labelClass}>
          Gender
          <select
            className={inputClass}
            value={values.gender}
            onChange={setField("gender")}
            required={isCreate}
          >
            <option value="">Select gender</option>
            <option value="FEMALE">Female</option>
            <option value="MALE">Male</option>
            <option value="OTHER">Other</option>
          </select>
        </label>
        <label className={labelClass}>
          Date of birth
          <input
            className={inputClass}
            type="date"
            value={values.dateOfBirth}
            onChange={setField("dateOfBirth")}
            required={isCreate}
          />
        </label>
      </div>
      {isCreate ? (
        <div className="grid gap-3 sm:grid-cols-2">
          <InputField
            label="Admission number"
            value={values.admissionNo}
            onChange={setField("admissionNo")}
            hint="Auto-generate if left blank"
          />
          <label className={labelClass}>
            Admission date
            <input
              className={inputClass}
              type="date"
              value={values.admissionDate}
              onChange={setField("admissionDate")}
            />
          </label>
        </div>
      ) : null}
      <div className="grid gap-3 sm:grid-cols-3">
        <label className={labelClass}>
          ID type
          <select
            className={inputClass}
            value={values.identityType}
            onChange={setField("identityType")}
          >
            {identityOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
        <InputField
          label={
            values.identityType === "nationalIdNumber"
              ? "National ID (optional)"
              : "Passport number (optional)"
          }
          value={values[values.identityType]}
          onChange={setField(values.identityType)}
          minLength={5}
        />
        <InputField
          label={
            isCreate
              ? "Birth certificate number"
              : "Birth certificate number (optional)"
          }
          value={values.birthCertificateNumber}
          onChange={setField("birthCertificateNumber")}
          required={isCreate}
          minLength={5}
        />
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className={labelClass}>
          Blood group
          <select
            className={inputClass}
            value={values.bloodGroup}
            onChange={setField("bloodGroup")}
          >
            <option value="">Not specified</option>
            {Object.entries(bloodGroupLabels).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        {branchLocked ? null : (
          <label className={labelClass}>
            Branch assignment
            <select
              className={inputClass}
              value={values.branchId}
              onChange={setField("branchId")}
            >
              <option value="">School-wide / unassigned</option>
              {branches.map((branch) => (
                <option key={branch.id} value={branch.id}>
                  {branch.name}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>
      {isCreate ? (
        <fieldset className="space-y-3 rounded-2xl border border-line p-3">
          <legend className="px-1 text-xs font-semibold text-deep">
            Class placement (optional)
          </legend>
          <div className="grid gap-3 sm:grid-cols-3">
            <label className={labelClass}>
              Academic year
              <select
                className={inputClass}
                value={values.academicYearId}
                onChange={setField("academicYearId")}
              >
                <option value="">Not placed</option>
                {years.map((year) => (
                  <option key={year.id} value={year.id}>
                    {year.name}
                  </option>
                ))}
              </select>
            </label>
            <label className={labelClass}>
              Class
              <select
                className={inputClass}
                value={values.classLevelId}
                onChange={(event) => {
                  setValues((previous) => ({
                    ...previous,
                    classLevelId: event.target.value,
                    streamId: "",
                  }));
                }}
              >
                <option value="">Select class</option>
                {classes.map((level) => (
                  <option key={level.id} value={level.id}>
                    {level.name}
                  </option>
                ))}
              </select>
            </label>
            <label className={labelClass}>
              Stream
              <select
                className={inputClass}
                value={values.streamId}
                onChange={setField("streamId")}
                disabled={!values.classLevelId}
              >
                <option value="">Select stream</option>
                {streams.map((stream) => (
                  <option key={stream.id} value={stream.id}>
                    {stream.name}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </fieldset>
      ) : null}
      {isCreate ? (
        <LinkSearchFieldset
          legend="Link guardians"
          searchLabel="Search guardians to link"
          placeholder="Search by guardian name, phone, or student name"
          selectedNoun="guardian"
          emptySearchText="No guardian matches that search."
          emptyListText="No guardians are available to link yet."
          items={guardianLink?.items || []}
          isLoading={guardianLink?.isLoading}
          search={guardianLink?.search || ""}
          onSearchChange={
            guardianLink?.onSearchChange || (() => undefined)
          }
          selectedIds={values.guardianIds}
          onToggle={toggleGuardian}
        />
      ) : null}
      <div className="flex flex-col-reverse gap-2 border-t border-line pt-4 sm:flex-row sm:justify-end">
        <button
          type="button"
          onClick={onCancel}
          className="min-h-11 rounded-xl border border-line px-4 text-sm font-semibold text-muted hover:bg-page sm:min-h-10"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={saving}
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-forest px-5 text-sm font-bold text-on-forest hover:bg-forest-dark disabled:opacity-60 sm:min-h-10"
        >
          <Check aria-hidden="true" className="size-4" />
          {saving
            ? "Saving…"
            : isCreate
              ? "Create student record"
              : "Save changes"}
        </button>
      </div>
    </form>
  );
}

export function ModalShell({
  title,
  eyebrow,
  description,
  onClose,
  children,
}) {
  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const handleKeyDown = (event) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-[70] grid items-end justify-items-center overflow-y-auto bg-[#091410]/65 p-0 backdrop-blur-sm sm:place-items-center sm:p-4"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="student-modal-title"
        className="flex max-h-[92dvh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl border border-line bg-white shadow-2xl sm:rounded-3xl"
      >
        <div className="flex shrink-0 items-start justify-between gap-4 border-b border-line/70 px-4 pt-4 pb-3 sm:px-7 sm:pt-7 sm:pb-4">
          <div className="min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-forest">
              {eyebrow}
            </p>
            <h2
              id="student-modal-title"
              className="mt-1 text-lg font-semibold text-deep sm:text-xl"
            >
              {title}
            </h2>
            <p className="mt-1 text-sm text-muted">{description}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="grid size-11 shrink-0 place-items-center rounded-xl border border-line text-muted hover:bg-page sm:size-9"
          >
            <X aria-hidden="true" className="size-4" />
          </button>
        </div>
        <div className="overflow-y-auto p-4 sm:px-7 sm:pt-5 sm:pb-7">
          {children}
        </div>
      </section>
    </div>
  );
}
