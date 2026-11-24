import { useEffect, useMemo, useState } from "react";
import {
  Award,
  Check,
  ClipboardCheck,
  FileCheck2,
  FileOutput,
  FilePlus2,
  Maximize2,
  Printer,
  X,
} from "lucide-react";
import { Button } from "../../components/ui/Button.jsx";
import { cn } from "../../lib/cn.js";
import {
  CLEARANCE_DEPARTMENT_LABELS,
  formatDateShort,
  formatKes,
  inputControlClass,
  selectControlClass,
  todayInputDate,
} from "./transitionConstants.js";

const DEFAULT_DEPARTMENTS = [
  "FEES",
  "LIBRARY",
  "STORES",
  "BOARDING",
  "TEXTBOOKS",
  "OTHER",
];

const STANDARD_TRANSFER_IN_DOCS = [
  "Official Transfer Letter",
  "Term Report Card / Transcript",
  "Birth Certificate Copy",
  "NEMIS / UPI Transfer Extract",
  "Medical & Immunization Record",
];

const TEMPLATE_DEFINITIONS = [
  {
    id: "transfer-in",
    title: "Transfer In Letter Template",
    shortLabel: "Transfer In Letter",
    subtitle:
      "Admission placement confirmation, sending school verification & submitted documents checklist.",
    formatLabel: "Portrait A4",
    icon: FilePlus2,
  },
  {
    id: "transfer-out",
    title: "Transfer Out Letter Template",
    shortLabel: "Transfer Out Letter",
    subtitle:
      "Official leaving certificate & release letter citing destination school, clearance & ledger note.",
    formatLabel: "Portrait A4",
    icon: FileOutput,
  },
  {
    id: "exit-clearance",
    title: "Exit Clearance Form Template",
    shortLabel: "Exit Clearance Form",
    subtitle:
      "Structured 6-department sign-off sheet with fee snapshot, waiver attestation & bursar/registrar lines.",
    formatLabel: "Portrait A4",
    icon: ClipboardCheck,
  },
  {
    id: "graduation-certificate",
    title: "Graduation Certificate Template",
    shortLabel: "Graduation Certificate",
    subtitle:
      "Formal archival certificate bearing school crest, certificate number, ceremony date & board seal.",
    formatLabel: "Archival Certificate",
    icon: Award,
  },
];

function schoolInitials(schoolName) {
  const words = String(schoolName || "SM")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (!words.length) return "SM";
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0]}${words[1][0]}`.toUpperCase();
}

function normalizeSchool(school) {
  return {
    schoolName: school?.schoolName || "SCHOOL INSTITUTION",
    schoolCode: school?.schoolCode || "",
    schoolNemisNo: school?.schoolNemisNo || "",
    schoolMotto: school?.schoolMotto || "",
    officialPhone: school?.officialPhone || "",
    schoolEmail: school?.schoolEmail || "",
    website: school?.website || "",
    headOfficeAddress: school?.headOfficeAddress || "",
    county: school?.county || "",
    subCounty: school?.subCounty || "",
    logoUrl: school?.logoUrl || null,
  };
}

function BlankRule({ minWidth = "min-w-[9rem]" }) {
  return (
    <span
      className={cn(
        "inline-block border-b border-stone-400 align-baseline leading-none text-transparent select-none",
        minWidth,
      )}
      aria-label="Blank entry line"
    >
      &nbsp;
    </span>
  );
}

function SchoolCrest({ school, size = "md" }) {
  const dimensions = size === "lg" ? "size-16" : "size-14";
  if (school.logoUrl) {
    return (
      <img
        src={school.logoUrl}
        alt={`${school.schoolName} crest`}
        className={cn(
          dimensions,
          "shrink-0 rounded-full border border-[#926B27]/40 bg-white object-cover p-0.5",
        )}
      />
    );
  }
  return (
    <div
      className={cn(
        dimensions,
        "flex shrink-0 items-center justify-center rounded-full border-2 border-[#146343]/35 bg-[#EEF7F2] text-[#146343]",
      )}
      aria-hidden="true"
    >
      <div className="flex size-[84%] items-center justify-center rounded-full border border-[#926B27]/45">
        <span className="font-[family-name:var(--font-certificate)] text-lg font-bold tracking-wider">
          {schoolInitials(school.schoolName)}
        </span>
      </div>
    </div>
  );
}

function InstitutionalLetterhead({ school, documentCode, issueDate, referenceNo }) {
  const metaBits = [
    school.schoolCode ? `Code: ${school.schoolCode}` : null,
    school.schoolNemisNo ? `NEMIS: ${school.schoolNemisNo}` : null,
    school.county
      ? [school.subCounty, `${school.county} County`].filter(Boolean).join(", ")
      : null,
  ].filter(Boolean);

  const contactBits = [
    school.headOfficeAddress || null,
    school.officialPhone ? `Tel: ${school.officialPhone}` : null,
    school.schoolEmail || null,
    school.website || null,
  ].filter(Boolean);

  return (
    <header className="border-b-2 border-[#146343] pb-4">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-start gap-3.5">
          <SchoolCrest school={school} />
          <div className="min-w-0">
            <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#57534E]">
              Office of the Principal &amp; Academic Registrar
            </p>
            <h2 className="mt-0.5 font-serif text-xl tracking-wide text-[#1C1917] uppercase sm:text-2xl">
              {school.schoolName}
            </h2>
            {school.schoolMotto ? (
              <p className="mt-0.5 font-[family-name:var(--font-editorial)] text-xs italic text-[#146343]">
                &ldquo;{school.schoolMotto}&rdquo;
              </p>
            ) : null}
            {metaBits.length ? (
              <p className="mt-1.5 text-[11px] font-medium tracking-wide text-[#57534E] tabular-nums">
                {metaBits.join("  ·  ")}
              </p>
            ) : null}
            {contactBits.length ? (
              <p className="mt-0.5 text-[11px] text-[#57534E]">
                {contactBits.join("  ·  ")}
              </p>
            ) : null}
          </div>
        </div>

        <div className="shrink-0 border border-stone-300 bg-white/80 px-3.5 py-2 text-left sm:text-right">
          <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#57534E]">
            {documentCode}
          </p>
          <p className="mt-1 text-xs font-semibold text-[#1C1917] tabular-nums">
            Ref: {referenceNo || <BlankRule minWidth="min-w-[7rem]" />}
          </p>
          <p className="mt-0.5 text-[11px] text-[#57534E] tabular-nums">
            Date:{" "}
            {issueDate ? (
              formatDateShort(issueDate)
            ) : (
              <BlankRule minWidth="min-w-[5.5rem]" />
            )}
          </p>
        </div>
      </div>
    </header>
  );
}

function SignatoryFooter({
  leftTitle = "Principal / Head of Institution",
  leftName = "",
  rightTitle = "Academic Registrar / Admissions",
  rightName = "",
  stampLabel = "Official School Stamp & Date",
}) {
  return (
    <footer className="mt-8 border-t border-stone-300 pt-6">
      <div className="grid grid-cols-1 gap-6 sm:grid-cols-3 sm:items-end">
        <div>
          <div className="h-9 border-b border-stone-400" />
          <p className="mt-1.5 text-xs font-semibold text-[#1C1917]">
            {leftName || leftTitle}
          </p>
          <p className="text-[11px] uppercase tracking-[0.08em] text-[#57534E]">
            {leftTitle}
          </p>
        </div>

        <div>
          <div className="h-9 border-b border-stone-400" />
          <p className="mt-1.5 text-xs font-semibold text-[#1C1917]">
            {rightName || rightTitle}
          </p>
          <p className="text-[11px] uppercase tracking-[0.08em] text-[#57534E]">
            {rightTitle}
          </p>
        </div>

        <div className="flex flex-col items-start sm:items-end">
          <div className="flex h-20 w-36 items-center justify-center border border-dashed border-stone-400 bg-white/60 px-2 text-center">
            <span className="text-[10px] font-medium uppercase tracking-[0.12em] text-[#78716C]">
              {stampLabel}
            </span>
          </div>
        </div>
      </div>
    </footer>
  );
}

export function TransferInLetterTemplate({
  school: rawSchool,
  record,
  blankMode = false,
  options = {},
}) {
  const school = normalizeSchool(rawSchool);
  const isBlank = Boolean(blankMode || !record);
  const issueDate = options.issueDate || record?.approvedAt || record?.createdAt || "";
  const refNo = isBlank
    ? ""
    : record?.previousAdmissionNo
      ? `TI-${record.previousAdmissionNo}`
      : `TI-${String(record?.id || "").slice(-6).toUpperCase()}`;

  const receivedSet = new Set(
    isBlank ? [] : (record?.documentsReceived || []).map((d) => d.trim()),
  );
  const mergedDocs = Array.from(
    new Set([
      ...STANDARD_TRANSFER_IN_DOCS,
      ...(isBlank ? [] : record?.documentsReceived || []),
    ]),
  );

  const placementLabel = isBlank
    ? ""
    : [record?.placementClassName, record?.placementStreamName]
        .filter(Boolean)
        .join(" · ");

  return (
    <article className="mx-auto w-full max-w-[820px] border border-stone-300 bg-[#FBF9F5] p-6 text-[#1C1917] shadow-sm sm:p-10 print:border-none print:bg-white print:p-0 print:shadow-none">
      <InstitutionalLetterhead
        school={school}
        documentCode="FORM SMIS-TI-01"
        issueDate={isBlank ? "" : issueDate}
        referenceNo={refNo}
      />

      <div className="mt-6 border-b border-stone-300 pb-3">
        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#146343]">
          Admissions &amp; Placement Office
        </p>
        <h1 className="mt-1 font-serif text-2xl tracking-tight text-[#1C1917]">
          Official Transfer-In &amp; Placement Confirmation Letter
        </h1>
      </div>

      <div className="mt-5 font-[family-name:var(--font-editorial)] text-[15px] leading-relaxed text-[#292524]">
        <p className="text-xs font-sans font-semibold uppercase tracking-[0.12em] text-[#57534E]">
          To: Parent / Guardian &amp; Receiving Academic Office
        </p>

        <p className="mt-4 max-w-prose">
          This letter formally confirms receipt and institutional verification of
          incoming transfer credentials for{" "}
          {isBlank ? (
            <BlankRule minWidth="min-w-[14rem]" />
          ) : (
            <strong className="font-semibold text-[#1C1917]">
              {record?.studentName || "Prospective Transfer Student"}
            </strong>
          )}
          , transferring from{" "}
          {isBlank ? (
            <BlankRule minWidth="min-w-[13rem]" />
          ) : (
            <strong className="font-semibold text-[#1C1917]">
              {record?.previousSchool}
            </strong>
          )}
          .
        </p>

        <dl className="mt-5 grid grid-cols-1 border-y border-stone-300 font-sans text-xs sm:grid-cols-2">
          <div className="border-b border-stone-200 py-2.5 sm:border-r sm:pr-4">
            <dt className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#57534E]">
              Student Name &amp; Admission No.
            </dt>
            <dd className="mt-1 font-semibold text-[#1C1917] tabular-nums">
              {isBlank ? (
                <BlankRule minWidth="min-w-[12rem]" />
              ) : (
                `${record?.studentName || "Pending Enrollment"}${
                  record?.studentAdmissionNo
                    ? ` (${record.studentAdmissionNo})`
                    : ""
                }`
              )}
            </dd>
          </div>
          <div className="border-b border-stone-200 py-2.5 sm:pl-4">
            <dt className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#57534E]">
              Assigned Class &amp; Stream Placement
            </dt>
            <dd className="mt-1 font-semibold text-[#146343]">
              {isBlank ? (
                <BlankRule minWidth="min-w-[11rem]" />
              ) : (
                placementLabel || "—"
              )}
            </dd>
          </div>
          <div className="border-b border-stone-200 py-2.5 sm:border-r sm:pr-4">
            <dt className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#57534E]">
              Previous School &amp; Class Level
            </dt>
            <dd className="mt-1 font-medium text-[#1C1917]">
              {isBlank ? (
                <BlankRule minWidth="min-w-[12rem]" />
              ) : (
                `${record?.previousSchool || "—"} · ${record?.previousClass || "—"}`
              )}
            </dd>
          </div>
          <div className="border-b border-stone-200 py-2.5 sm:pl-4">
            <dt className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#57534E]">
              Previous Admission No. &amp; Academic Year
            </dt>
            <dd className="mt-1 font-medium text-[#1C1917] tabular-nums">
              {isBlank ? (
                <BlankRule minWidth="min-w-[11rem]" />
              ) : (
                `${record?.previousAdmissionNo || "—"}${
                  record?.academicYearName ? ` · ${record.academicYearName}` : ""
                }`
              )}
            </dd>
          </div>
          <div className="py-2.5 sm:border-r sm:pr-4">
            <dt className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#57534E]">
              Placement Approval Status
            </dt>
            <dd className="mt-1 font-semibold text-[#1C1917]">
              {isBlank ? (
                <BlankRule minWidth="min-w-[10rem]" />
              ) : record?.status === "APPROVED" ? (
                "Approved for Enrollment"
              ) : (
                "Pending Placement Approval"
              )}
            </dd>
          </div>
          <div className="py-2.5 sm:pl-4">
            <dt className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#57534E]">
              Approval / Review Date
            </dt>
            <dd className="mt-1 font-medium text-[#1C1917] tabular-nums">
              {isBlank ? (
                <BlankRule minWidth="min-w-[9rem]" />
              ) : record?.approvedAt ? (
                formatDateShort(record.approvedAt)
              ) : (
                "Pending approval sign-off"
              )}
            </dd>
          </div>
        </dl>

        <div className="mt-5">
          <p className="font-sans text-[11px] font-semibold uppercase tracking-[0.14em] text-[#57534E]">
            Sending Institution Academic Summary (Reference Only)
          </p>
          <div className="mt-1.5 border border-stone-300 bg-white/70 px-3.5 py-2.5 font-sans text-xs text-[#292524]">
            {isBlank ? (
              <div className="space-y-3 py-1">
                <div className="border-b border-stone-300 pb-2" />
                <div className="border-b border-stone-300 pb-2" />
              </div>
            ) : (
              <p>
                {record?.previousResultsSummary ||
                  "No prior examination summary recorded."}
              </p>
            )}
            <p className="mt-1.5 text-[11px] italic text-[#57534E]">
              Note: Prior institutional assessments are filed for placement
              reference only and do not overwrite internal term transcripts.
            </p>
          </div>
        </div>

        <div className="mt-5">
          <p className="font-sans text-[11px] font-semibold uppercase tracking-[0.14em] text-[#57534E]">
            Verified Transfer Documents Checklist
          </p>
          <ul className="mt-2 grid grid-cols-1 gap-x-6 gap-y-1.5 font-sans text-xs sm:grid-cols-2">
            {mergedDocs.map((doc) => {
              const checked =
                !isBlank &&
                (receivedSet.has(doc) ||
                  Array.from(receivedSet).some((r) =>
                    doc.toLowerCase().includes(r.toLowerCase()),
                  ));
              return (
                <li
                  key={doc}
                  className="flex items-center gap-2 border-b border-stone-200/80 py-1"
                >
                  <span
                    className={cn(
                      "inline-flex size-4 shrink-0 items-center justify-center border",
                      checked
                        ? "border-[#146343] bg-[#EEF7F2] text-[#146343]"
                        : "border-stone-400 bg-white text-transparent",
                    )}
                    aria-hidden="true"
                  >
                    <Check className="size-3" />
                  </span>
                  <span className="text-[#1C1917]">{doc}</span>
                </li>
              );
            })}
          </ul>
        </div>

        {options.remarks ? (
          <p className="mt-4 max-w-prose border-t border-stone-200 pt-3 text-sm text-[#292524]">
            <span className="font-sans text-[11px] font-semibold uppercase tracking-[0.12em] text-[#57534E]">
              Admissions Remarks:{" "}
            </span>
            {options.remarks}
          </p>
        ) : null}
      </div>

      <SignatoryFooter
        leftTitle={options.principalTitle || "Principal / Head Teacher"}
        leftName={options.principalName || ""}
        rightTitle={options.registrarTitle || "Admissions Registrar"}
        rightName={options.registrarName || ""}
      />
    </article>
  );
}

export function TransferOutLetterTemplate({
  school: rawSchool,
  record,
  blankMode = false,
  options = {},
}) {
  const school = normalizeSchool(rawSchool);
  const isBlank = Boolean(blankMode || !record);
  const issueDate = options.issueDate || record?.issuedAt || record?.effectiveDate || "";
  const clearanceStatus = record?.clearance?.status || "";

  return (
    <article className="mx-auto w-full max-w-[820px] border border-stone-300 bg-[#FBF9F5] p-6 text-[#1C1917] shadow-sm sm:p-10 print:border-none print:bg-white print:p-0 print:shadow-none">
      <InstitutionalLetterhead
        school={school}
        documentCode="FORM SMIS-TO-02"
        issueDate={isBlank ? "" : issueDate}
        referenceNo={
          isBlank
            ? ""
            : record?.transferLetterNo ||
              (record?.status ? `[${record.status}]` : "")
        }
      />

      <div className="mt-6 border-b border-stone-300 pb-3">
        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#146343]">
          Official Leaving &amp; Transfer Certificate
        </p>
        <h1 className="mt-1 font-serif text-2xl tracking-tight text-[#1C1917]">
          Student Transfer-Out &amp; Release Letter
        </h1>
      </div>

      <div className="mt-5 font-[family-name:var(--font-editorial)] text-[15px] leading-relaxed text-[#292524]">
        <div className="font-sans text-xs text-[#292524]">
          <p className="font-semibold uppercase tracking-[0.12em] text-[#57534E]">
            To: The Principal / Head of Institution
          </p>
          <p className="mt-1 text-sm font-semibold text-[#1C1917]">
            {isBlank ? (
              <BlankRule minWidth="min-w-[16rem]" />
            ) : (
              record?.destinationSchool || "Receiving School"
            )}
          </p>
        </div>

        <p className="mt-5 max-w-prose">
          This is to certify that{" "}
          {isBlank ? (
            <BlankRule minWidth="min-w-[14rem]" />
          ) : (
            <strong className="font-semibold text-[#1C1917]">
              {record?.studentName || "Student"}
            </strong>
          )}
          , holding Admission Number{" "}
          {isBlank ? (
            <BlankRule minWidth="min-w-[9rem]" />
          ) : (
            <strong className="font-sans font-semibold text-[#1C1917] tabular-nums">
              {record?.admissionNo || "—"}
            </strong>
          )}
          , has been a bona fide learner of{" "}
          <strong className="font-semibold text-[#1C1917]">
            {school.schoolName}
          </strong>{" "}
          and has been granted an official transfer effective{" "}
          {isBlank ? (
            <BlankRule minWidth="min-w-[8rem]" />
          ) : (
            <strong className="font-sans font-semibold text-[#1C1917] tabular-nums">
              {formatDateShort(record?.effectiveDate)}
            </strong>
          )}
          .
        </p>

        <dl className="mt-5 grid grid-cols-1 border-y border-stone-300 font-sans text-xs sm:grid-cols-2">
          <div className="border-b border-stone-200 py-2.5 sm:border-r sm:pr-4">
            <dt className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#57534E]">
              Transfer Letter Reference
            </dt>
            <dd className="mt-1 font-semibold text-[#146343] tabular-nums">
              {isBlank ? (
                <BlankRule minWidth="min-w-[10rem]" />
              ) : (
                record?.transferLetterNo || "Pending Final Issuance"
              )}
            </dd>
          </div>
          <div className="border-b border-stone-200 py-2.5 sm:pl-4">
            <dt className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#57534E]">
              Receiving Institution
            </dt>
            <dd className="mt-1 font-semibold text-[#1C1917]">
              {isBlank ? (
                <BlankRule minWidth="min-w-[12rem]" />
              ) : (
                record?.destinationSchool || "—"
              )}
            </dd>
          </div>
          <div className="border-b border-stone-200 py-2.5 sm:border-r sm:pr-4">
            <dt className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#57534E]">
              Last Recorded Class / Standing
            </dt>
            <dd className="mt-1 font-medium text-[#1C1917]">
              {isBlank ? (
                <BlankRule minWidth="min-w-[11rem]" />
              ) : (
                [record?.className, record?.lifecycleStatus || record?.status]
                  .filter(Boolean)
                  .join(" · ") || "—"
              )}
            </dd>
          </div>
          <div className="border-b border-stone-200 py-2.5 sm:pl-4">
            <dt className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#57534E]">
              Exit Clearance &amp; Documents Status
            </dt>
            <dd className="mt-1 font-medium text-[#1C1917]">
              {isBlank ? (
                <BlankRule minWidth="min-w-[11rem]" />
              ) : (
                `${clearanceStatus || "Not Initiated"} · ${
                  record?.documentsReleased
                    ? "Academic Documents Released"
                    : "Documents Pending Release"
                }`
              )}
            </dd>
          </div>
          <div className="py-2.5 sm:col-span-2">
            <dt className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#57534E]">
              Stated Reason for Transfer
            </dt>
            <dd className="mt-1 text-[#292524]">
              {isBlank ? (
                <BlankRule minWidth="min-w-[20rem]" />
              ) : (
                record?.reason || "Parent / guardian transfer request"
              )}
            </dd>
          </div>
        </dl>

        <p className="mt-5 max-w-prose">
          All academic progress files, conduct records, and leaving credentials
          pertaining to this learner are released subject to institutional exit
          clearance. In accordance with school financial regulations, any
          unsettled fee ledger balance recorded prior to the transfer effective
          date remains payable on the school&apos;s books of account.
        </p>

        {options.remarks ? (
          <p className="mt-4 max-w-prose border-t border-stone-200 pt-3 text-sm text-[#292524]">
            <span className="font-sans text-[11px] font-semibold uppercase tracking-[0.12em] text-[#57534E]">
              Conduct &amp; Principal Remarks:{" "}
            </span>
            {options.remarks}
          </p>
        ) : null}
      </div>

      <SignatoryFooter
        leftTitle={options.principalTitle || "Principal / Head of School"}
        leftName={options.principalName || ""}
        rightTitle={options.registrarTitle || "Registrar / Records Officer"}
        rightName={options.registrarName || ""}
      />
    </article>
  );
}

export function ExitClearanceFormTemplate({
  school: rawSchool,
  record,
  blankMode = false,
  options = {},
}) {
  const school = normalizeSchool(rawSchool);
  const isBlank = Boolean(blankMode || !record);
  const issueDate = options.issueDate || record?.completedAt || record?.createdAt || "";

  const itemsByDept = new Map(
    (record?.items || []).map((item) => [item.department, item]),
  );
  const rows = DEFAULT_DEPARTMENTS.map((dept, index) => {
    const item = itemsByDept.get(dept);
    return {
      index: index + 1,
      department: dept,
      label: CLEARANCE_DEPARTMENT_LABELS[dept] || dept,
      isCleared: !isBlank && Boolean(item?.isCleared),
      clearedAt: !isBlank ? item?.clearedAt : null,
      notes: !isBlank ? item?.notes : null,
    };
  });

  return (
    <article className="mx-auto w-full max-w-[820px] border border-stone-300 bg-[#FBF9F5] p-6 text-[#1C1917] shadow-sm sm:p-10 print:border-none print:bg-white print:p-0 print:shadow-none">
      <InstitutionalLetterhead
        school={school}
        documentCode="FORM SMIS-EC-03"
        issueDate={isBlank ? "" : issueDate}
        referenceNo={
          isBlank
            ? ""
            : record?.admissionNo ||
              `CLR-${String(record?.id || "").slice(-6).toUpperCase()}`
        }
      />

      <div className="mt-6 border-b border-stone-300 pb-3">
        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#146343]">
          Departmental Sign-Off &amp; Property Return
        </p>
        <h1 className="mt-1 font-serif text-2xl tracking-tight text-[#1C1917]">
          Student Exit Clearance Certificate Form
        </h1>
      </div>

      <dl className="mt-5 grid grid-cols-1 border-y border-stone-300 text-xs sm:grid-cols-3">
        <div className="border-b border-stone-200 py-2.5 sm:border-r sm:pr-4">
          <dt className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#57534E]">
            Student Full Name
          </dt>
          <dd className="mt-1 font-semibold text-[#1C1917]">
            {isBlank ? (
              <BlankRule minWidth="min-w-[10rem]" />
            ) : (
              record?.studentName || "—"
            )}
          </dd>
        </div>
        <div className="border-b border-stone-200 py-2.5 sm:border-r sm:px-4">
          <dt className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#57534E]">
            Admission No. &amp; Class
          </dt>
          <dd className="mt-1 font-semibold text-[#1C1917] tabular-nums">
            {isBlank ? (
              <BlankRule minWidth="min-w-[9rem]" />
            ) : (
              [record?.admissionNo, record?.className].filter(Boolean).join(" · ") ||
              "—"
            )}
          </dd>
        </div>
        <div className="border-b border-stone-200 py-2.5 sm:pl-4">
          <dt className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#57534E]">
            Exit Reason / Type
          </dt>
          <dd className="mt-1 font-semibold text-[#1C1917]">
            {isBlank ? (
              <BlankRule minWidth="min-w-[8rem]" />
            ) : (
              String(record?.exitType || "EXIT").replaceAll("_", " ")
            )}
          </dd>
        </div>
        <div className="py-2.5 sm:border-r sm:pr-4">
          <dt className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#57534E]">
            Fee Balance Snapshot
          </dt>
          <dd className="mt-1 font-semibold text-[#1C1917] tabular-nums">
            {isBlank ? (
              <BlankRule minWidth="min-w-[8rem]" />
            ) : (
              formatKes(record?.feeBalanceSnapshot)
            )}
          </dd>
        </div>
        <div className="py-2.5 sm:border-r sm:px-4">
          <dt className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#57534E]">
            Overall Clearance Status
          </dt>
          <dd className="mt-1 font-semibold text-[#146343]">
            {isBlank ? (
              <BlankRule minWidth="min-w-[8rem]" />
            ) : (
              record?.status || "PENDING"
            )}
          </dd>
        </div>
        <div className="py-2.5 sm:pl-4">
          <dt className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#57534E]">
            Completed / Waived Date
          </dt>
          <dd className="mt-1 font-medium text-[#1C1917] tabular-nums">
            {isBlank ? (
              <BlankRule minWidth="min-w-[8rem]" />
            ) : record?.completedAt ? (
              formatDateShort(record.completedAt)
            ) : (
              "In Progress"
            )}
          </dd>
        </div>
      </dl>

      <div className="mt-5 overflow-x-auto">
        <table className="w-full border-collapse border border-stone-300 text-left text-xs">
          <thead>
            <tr className="border-b border-stone-300 bg-stone-100/90 text-[10px] font-bold uppercase tracking-[0.12em] text-[#57534E]">
              <th className="w-8 border-r border-stone-300 px-2.5 py-2.5 text-center">
                #
              </th>
              <th className="border-r border-stone-300 px-3 py-2.5">
                Department / Section
              </th>
              <th className="w-24 border-r border-stone-300 px-3 py-2.5">
                Status
              </th>
              <th className="border-r border-stone-300 px-3 py-2.5">
                Obligations / Asset Notes
              </th>
              <th className="w-28 border-r border-stone-300 px-3 py-2.5">
                Cleared Date
              </th>
              <th className="w-36 px-3 py-2.5">Officer Signature</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-300 bg-white/80">
            {rows.map((row) => (
              <tr key={row.department} className="align-top">
                <td className="border-r border-stone-300 px-2.5 py-3 text-center text-[#57534E] tabular-nums">
                  {row.index}
                </td>
                <td className="border-r border-stone-300 px-3 py-3 font-semibold text-[#1C1917]">
                  {row.label}
                </td>
                <td className="border-r border-stone-300 px-3 py-3 font-medium">
                  {isBlank ? (
                    <span className="text-[#78716C]">[ &nbsp; ] Cleared</span>
                  ) : row.isCleared ? (
                    <span className="font-semibold text-[#146343]">Cleared</span>
                  ) : record?.status === "WAIVED" ? (
                    <span className="text-[#1D5D8F]">Waived</span>
                  ) : (
                    <span className="text-[#945800]">Pending</span>
                  )}
                </td>
                <td className="border-r border-stone-300 px-3 py-3 text-[#292524]">
                  {isBlank ? "" : row.notes || "No pending items recorded"}
                </td>
                <td className="border-r border-stone-300 px-3 py-3 text-[#57534E] tabular-nums">
                  {isBlank
                    ? ""
                    : row.clearedAt
                      ? formatDateShort(row.clearedAt)
                      : "—"}
                </td>
                <td className="px-3 py-3 text-[#57534E]">
                  {!isBlank && row.isCleared ? (
                    <span className="text-[11px] italic text-[#57534E]">
                      Verified digitally
                    </span>
                  ) : null}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {!isBlank && record?.status === "WAIVED" && record?.waiveReason ? (
        <div className="mt-4 border border-stone-300 bg-white/80 px-4 py-3 text-xs">
          <p className="font-semibold uppercase tracking-[0.12em] text-[#1D5D8F]">
            Administrative Clearance Waiver Recorded
          </p>
          <p className="mt-1 text-[#292524]">{record.waiveReason}</p>
        </div>
      ) : null}

      <p className="mt-4 font-[family-name:var(--font-editorial)] text-xs leading-relaxed text-[#57534E]">
        All school property, library books, laboratory equipment, textbooks, and
        boarding items issued to the learner must be accounted for above prior to
        final transfer letter or testimonial release.
      </p>

      <SignatoryFooter
        leftTitle={options.registrarTitle || "Bursar / Clearance Coordinator"}
        leftName={options.registrarName || ""}
        rightTitle={options.principalTitle || "Principal / Authorized Approver"}
        rightName={options.principalName || ""}
        stampLabel="School Official Stamp"
      />
    </article>
  );
}

export function GraduationCertificateTemplate({
  school: rawSchool,
  record,
  blankMode = false,
  options = {},
}) {
  const school = normalizeSchool(rawSchool);
  const isBlank = Boolean(blankMode || !record);
  const issueDate = options.issueDate || record?.ceremonyDate || record?.issuedAt || "";

  return (
    <article className="mx-auto w-full max-w-[920px] border-2 border-[#146343] bg-[#FBF9F5] p-3 text-[#1C1917] shadow-sm sm:p-4 print:border-[#146343] print:bg-white print:p-3 print:shadow-none">
      <div className="border border-[#926B27]/65 p-6 sm:p-10 print:p-8">
        <div className="flex flex-col items-center justify-between gap-4 border-b border-[#926B27]/40 pb-6 sm:flex-row sm:items-start">
          <div className="flex items-center gap-3.5 text-left">
            <SchoolCrest school={school} size="lg" />
            <div>
              <h2 className="font-serif text-xl tracking-wide text-[#1C1917] uppercase sm:text-2xl">
                {school.schoolName}
              </h2>
              {school.schoolMotto ? (
                <p className="mt-0.5 font-[family-name:var(--font-editorial)] text-xs italic text-[#146343]">
                  &ldquo;{school.schoolMotto}&rdquo;
                </p>
              ) : null}
              <p className="mt-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#57534E]">
                {[
                  school.schoolCode ? `Institution Code ${school.schoolCode}` : null,
                  school.schoolNemisNo ? `NEMIS ${school.schoolNemisNo}` : null,
                ]
                  .filter(Boolean)
                  .join(" · ") || "Official Academic Registry"}
              </p>
            </div>
          </div>

          <div className="text-center sm:text-right">
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#57534E]">
              Certificate Number
            </p>
            <p className="mt-0.5 font-mono text-sm font-bold text-[#146343] tabular-nums">
              {isBlank ? (
                <BlankRule minWidth="min-w-[10rem]" />
              ) : (
                record?.certificateNo || "—"
              )}
            </p>
            <p className="mt-1 text-[11px] text-[#57534E] tabular-nums">
              Admission No.:{" "}
              {isBlank ? (
                <BlankRule minWidth="min-w-[7rem]" />
              ) : (
                record?.admissionNo || "—"
              )}
            </p>
          </div>
        </div>

        <div className="mt-8 text-center">
          <p className="text-[11px] font-semibold uppercase tracking-[0.26em] text-[#78350F]">
            Academic Completion &amp; Distinction
          </p>
          <h1 className="mt-2 font-[family-name:var(--font-certificate)] text-4xl font-semibold tracking-wide text-[#1C1917] sm:text-5xl">
            Certificate of Graduation
          </h1>
          <p className="mt-5 font-[family-name:var(--font-editorial)] text-sm italic text-[#57534E]">
            Be it known to all present that
          </p>

          <div className="mx-auto mt-3 max-w-xl border-b border-[#926B27]/50 pb-2">
            <p className="font-[family-name:var(--font-certificate)] text-3xl font-bold tracking-wide text-[#146343] sm:text-4xl">
              {isBlank ? (
                <BlankRule minWidth="min-w-[18rem]" />
              ) : (
                record?.studentName || "Graduating Learner"
              )}
            </p>
          </div>

          <p className="mx-auto mt-6 max-w-2xl font-[family-name:var(--font-editorial)] text-base leading-relaxed text-[#292524]">
            having satisfactorily completed the prescribed course of study,
            assessments, and character requirements for{" "}
            {isBlank ? (
              <BlankRule minWidth="min-w-[9rem]" />
            ) : (
              <strong className="font-semibold text-[#1C1917]">
                {record?.className || "the Final Graduating Class"}
              </strong>
            )}{" "}
            during the{" "}
            {isBlank ? (
              <BlankRule minWidth="min-w-[6rem]" />
            ) : (
              <strong className="font-semibold text-[#1C1917] tabular-nums">
                {record?.academicYearName || "Academic"}
              </strong>
            )}{" "}
            academic year, is hereby awarded this Certificate of Graduation with
            all honors and standing appertaining thereto.
          </p>

          {options.remarks ? (
            <p className="mx-auto mt-3 max-w-xl font-[family-name:var(--font-editorial)] text-sm italic text-[#57534E]">
              {options.remarks}
            </p>
          ) : null}
        </div>

        <dl className="mx-auto mt-8 grid max-w-3xl grid-cols-2 border-y border-stone-300 text-center text-xs sm:grid-cols-4">
          <div className="border-r border-b border-stone-200 px-3 py-3 sm:border-b-0">
            <dt className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#57534E]">
              Graduating Class
            </dt>
            <dd className="mt-1 font-semibold text-[#1C1917]">
              {isBlank ? (
                <BlankRule minWidth="min-w-[5.5rem]" />
              ) : (
                record?.className || "Final Class"
              )}
            </dd>
          </div>
          <div className="border-b border-stone-200 px-3 py-3 sm:border-r sm:border-b-0">
            <dt className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#57534E]">
              Academic Year
            </dt>
            <dd className="mt-1 font-semibold text-[#1C1917] tabular-nums">
              {isBlank ? (
                <BlankRule minWidth="min-w-[5rem]" />
              ) : (
                record?.academicYearName || "—"
              )}
            </dd>
          </div>
          <div className="border-r border-stone-200 px-3 py-3">
            <dt className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#57534E]">
              Ceremony Date
            </dt>
            <dd className="mt-1 font-semibold text-[#1C1917] tabular-nums">
              {isBlank ? (
                <BlankRule minWidth="min-w-[6rem]" />
              ) : (
                formatDateShort(issueDate)
              )}
            </dd>
          </div>
          <div className="px-3 py-3">
            <dt className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#57534E]">
              Assessment Ref
            </dt>
            <dd className="mt-1 font-semibold text-[#1C1917] tabular-nums">
              {isBlank ? (
                <BlankRule minWidth="min-w-[6rem]" />
              ) : (
                record?.finalResultsRef || "Verified"
              )}
            </dd>
          </div>
        </dl>

        <div className="mt-10 grid grid-cols-1 items-end gap-6 sm:grid-cols-3">
          <div className="text-center">
            <div className="mx-auto h-9 max-w-[14rem] border-b border-stone-400" />
            <p className="mt-1.5 text-xs font-semibold text-[#1C1917]">
              {options.principalName || options.principalTitle || "Principal"}
            </p>
            <p className="text-[10px] uppercase tracking-[0.12em] text-[#57534E]">
              {options.principalTitle || "Principal / Head of School"}
            </p>
          </div>

          <div className="flex flex-col items-center justify-center">
            <div className="flex size-20 items-center justify-center rounded-full border-2 border-[#926B27]/65 bg-[#FEF6E2]/55 p-1 text-center">
              <div className="flex size-full flex-col items-center justify-center rounded-full border border-[#926B27]/45 px-1">
                <span className="font-[family-name:var(--font-certificate)] text-xs font-bold tracking-widest text-[#78350F]">
                  {schoolInitials(school.schoolName)}
                </span>
                <span className="mt-0.5 text-[8px] font-semibold uppercase tracking-[0.16em] text-[#78350F]">
                  Official Seal
                </span>
              </div>
            </div>
          </div>

          <div className="text-center">
            <div className="mx-auto h-9 max-w-[14rem] border-b border-stone-400" />
            <p className="mt-1.5 text-xs font-semibold text-[#1C1917]">
              {options.registrarName || "Chair, Board of Management"}
            </p>
            <p className="text-[10px] uppercase tracking-[0.12em] text-[#57534E]">
              {options.registrarTitle || "Board of Management / Registrar"}
            </p>
          </div>
        </div>
      </div>
    </article>
  );
}

export function TransitionDocumentSheet({
  templateType,
  school,
  record,
  blankMode = false,
  options = {},
  printable = true,
}) {
  return (
    <div className={printable ? "transition-printable" : ""}>
      {templateType === "transfer-in" ? (
        <TransferInLetterTemplate
          school={school}
          record={record}
          blankMode={blankMode}
          options={options}
        />
      ) : templateType === "transfer-out" ? (
        <TransferOutLetterTemplate
          school={school}
          record={record}
          blankMode={blankMode}
          options={options}
        />
      ) : templateType === "exit-clearance" ? (
        <ExitClearanceFormTemplate
          school={school}
          record={record}
          blankMode={blankMode}
          options={options}
        />
      ) : (
        <GraduationCertificateTemplate
          school={school}
          record={record}
          blankMode={blankMode}
          options={options}
        />
      )}
    </div>
  );
}

export function TransitionDocumentModal({
  templateType,
  school,
  record,
  initialBlankMode = false,
  allowBlankToggle = true,
  onClose,
}) {
  const def =
    TEMPLATE_DEFINITIONS.find((t) => t.id === templateType) ||
    TEMPLATE_DEFINITIONS[0];
  const [blankMode, setBlankMode] = useState(
    Boolean(initialBlankMode || !record),
  );
  const [principalName, setPrincipalName] = useState("");
  const [registrarName, setRegistrarName] = useState("");
  const [issueDate, setIssueDate] = useState(todayInputDate());
  const [remarks, setRemarks] = useState("");

  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-3 backdrop-blur-xs sm:p-5 print:static print:block print:bg-transparent print:p-0"
      role="dialog"
      aria-modal="true"
      aria-labelledby="transition-doc-modal-title"
    >
      <div className="flex max-h-[94vh] w-full max-w-5xl flex-col overflow-hidden rounded-3xl border border-line bg-surface shadow-2xl print:max-h-none print:w-full print:max-w-none print:overflow-visible print:rounded-none print:border-none print:shadow-none">
        <div className="transition-no-print flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4">
          <div className="min-w-0">
            <h2
              id="transition-doc-modal-title"
              className="truncate text-base font-bold text-deep sm:text-lg"
            >
              {def.title}
            </h2>
            <p className="text-xs text-muted">{def.subtitle}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {allowBlankToggle && record ? (
              <button
                type="button"
                onClick={() => setBlankMode((prev) => !prev)}
                className="inline-flex min-h-9 items-center rounded-xl border border-line bg-page px-3 text-xs font-semibold text-deep transition hover:bg-soft"
              >
                {blankMode ? "Fill student record" : "Blank template view"}
              </button>
            ) : null}
            <Button
              type="button"
              onClick={() => window.print()}
              className="h-9 gap-1.5 px-3.5 text-xs"
            >
              <Printer aria-hidden="true" className="size-3.5" />
              Print / Save PDF
            </Button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close document preview"
              className="inline-flex size-9 items-center justify-center rounded-xl border border-line text-muted transition hover:bg-page hover:text-deep"
            >
              <X aria-hidden="true" className="size-4" />
            </button>
          </div>
        </div>

        <div className="transition-no-print grid gap-2.5 border-b border-line bg-page/70 px-5 py-3 sm:grid-cols-4">
          <input
            type="text"
            aria-label="Principal signatory name"
            placeholder="Principal / Head name (optional)"
            className={inputControlClass}
            value={principalName}
            onChange={(e) => setPrincipalName(e.target.value)}
          />
          <input
            type="text"
            aria-label="Registrar or counter-signatory name"
            placeholder={
              templateType === "graduation-certificate"
                ? "Board Chair name (optional)"
                : "Registrar / Bursar name (optional)"
            }
            className={inputControlClass}
            value={registrarName}
            onChange={(e) => setRegistrarName(e.target.value)}
          />
          <input
            type="date"
            aria-label="Document issue date"
            className={inputControlClass}
            value={issueDate}
            onChange={(e) => setIssueDate(e.target.value)}
          />
          <input
            type="text"
            aria-label="Official remarks"
            placeholder="Optional remarks / citation…"
            className={inputControlClass}
            value={remarks}
            onChange={(e) => setRemarks(e.target.value)}
          />
        </div>

        <div className="overflow-y-auto bg-stone-200/70 p-4 sm:p-6 print:overflow-visible print:bg-white print:p-0">
          <TransitionDocumentSheet
            templateType={templateType}
            school={school}
            record={record}
            blankMode={blankMode}
            options={{
              principalName,
              registrarName,
              issueDate,
              remarks,
            }}
          />
        </div>
      </div>
    </div>
  );
}

export function TransitionTemplatesGallery({
  school,
  transfersIn = [],
  transfersOut = [],
  clearances = [],
  graduations = [],
  onOpenModal,
  suppressInlinePrint = false,
}) {
  const [selectedTemplate, setSelectedTemplate] = useState("transfer-in");
  const [mode, setMode] = useState("populated");
  const [selectedRecordId, setSelectedRecordId] = useState("");
  const [principalName, setPrincipalName] = useState("");
  const [registrarName, setRegistrarName] = useState("");
  const [issueDate, setIssueDate] = useState(todayInputDate());
  const [remarks, setRemarks] = useState("");

  const recordsForTemplate = useMemo(() => {
    if (selectedTemplate === "transfer-in") {
      return transfersIn.map((item) => ({
        id: item.id,
        label: `${item.studentName || item.previousSchool} — ${item.placementClassName || item.previousClass}`,
        data: item,
      }));
    }
    if (selectedTemplate === "transfer-out") {
      return transfersOut.map((item) => ({
        id: item.id,
        label: `${item.studentName} (${item.admissionNo || "—"}) → ${item.destinationSchool}`,
        data: item,
      }));
    }
    if (selectedTemplate === "exit-clearance") {
      return clearances.map((item) => ({
        id: item.id,
        label: `${item.studentName} (${item.admissionNo || "—"}) — ${item.status}`,
        data: item,
      }));
    }
    return graduations.map((item) => ({
      id: item.id,
      label: `${item.studentName} — ${item.certificateNo}`,
      data: item,
    }));
  }, [clearances, graduations, selectedTemplate, transfersIn, transfersOut]);

  const activeRecord =
    mode === "blank"
      ? null
      : (
          recordsForTemplate.find((r) => r.id === selectedRecordId) ||
          recordsForTemplate[0]
        )?.data || null;

  const activeDefinition =
    TEMPLATE_DEFINITIONS.find((t) => t.id === selectedTemplate) ||
    TEMPLATE_DEFINITIONS[0];

  return (
    <section className="space-y-5">
      <div className="transition-no-print grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {TEMPLATE_DEFINITIONS.map((tpl) => {
          const Icon = tpl.icon;
          const active = tpl.id === selectedTemplate;
          return (
            <button
              key={tpl.id}
              type="button"
              onClick={() => {
                setSelectedTemplate(tpl.id);
                setSelectedRecordId("");
              }}
              className={cn(
                "flex flex-col justify-between rounded-2xl border p-4 text-left transition",
                active
                  ? "border-forest bg-soft/70 shadow-sm"
                  : "border-line bg-surface hover:border-line-strong hover:bg-page/70",
              )}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={cn(
                      "inline-flex size-9 items-center justify-center rounded-xl",
                      active
                        ? "bg-forest text-on-forest"
                        : "bg-page text-forest",
                    )}
                  >
                    <Icon aria-hidden="true" className="size-4" />
                  </span>
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-muted">
                    {tpl.formatLabel}
                  </span>
                </div>
                <h2 className="mt-3 text-sm font-bold text-deep">
                  {tpl.shortLabel}
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-muted">
                  {tpl.subtitle}
                </p>
              </div>
            </button>
          );
        })}
      </div>

      <div className="transition-no-print rounded-3xl border border-line bg-surface p-5 shadow-sm">
        <div className="flex flex-col gap-3 border-b border-line pb-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h3 className="flex items-center gap-2 text-base font-bold text-deep">
              <FileCheck2 aria-hidden="true" className="size-4 text-forest" />
              {activeDefinition.title}
            </h3>
            <p className="text-xs text-muted">
              Switch between a blank printable form or populate directly from an
              existing student transition record.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {onOpenModal ? (
              <button
                type="button"
                onClick={() =>
                  onOpenModal({
                    type: "document-preview",
                    templateType: selectedTemplate,
                    record: activeRecord,
                    blankMode: mode === "blank" || !activeRecord,
                  })
                }
                className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-line bg-surface px-3.5 text-xs font-semibold text-deep transition hover:bg-page"
              >
                <Maximize2 aria-hidden="true" className="size-3.5" />
                Full preview
              </button>
            ) : null}
            <Button
              type="button"
              onClick={() => window.print()}
              className="h-10 gap-1.5 px-4 text-xs"
            >
              <Printer aria-hidden="true" className="size-3.5" />
              Print / Save PDF
            </Button>
          </div>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <label
              htmlFor="tpl-mode-select"
              className="mb-1 block text-xs font-semibold text-muted"
            >
              Template mode
            </label>
            <select
              id="tpl-mode-select"
              className={selectControlClass}
              value={mode}
              onChange={(e) => setMode(e.target.value)}
            >
              <option value="populated">
                Pre-fill from student record ({recordsForTemplate.length} available)
              </option>
              <option value="blank">Blank printable template</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="tpl-record-select"
              className="mb-1 block text-xs font-semibold text-muted"
            >
              Student record
            </label>
            <select
              id="tpl-record-select"
              className={selectControlClass}
              disabled={mode === "blank" || !recordsForTemplate.length}
              value={activeRecord?.id || ""}
              onChange={(e) => setSelectedRecordId(e.target.value)}
            >
              {recordsForTemplate.length === 0 ? (
                <option value="">No records yet — showing blank template</option>
              ) : (
                recordsForTemplate.map((rec) => (
                  <option key={rec.id} value={rec.id}>
                    {rec.label}
                  </option>
                ))
              )}
            </select>
          </div>

          <div>
            <label
              htmlFor="tpl-issue-date"
              className="mb-1 block text-xs font-semibold text-muted"
            >
              Issue / ceremony date
            </label>
            <input
              id="tpl-issue-date"
              type="date"
              className={inputControlClass}
              value={issueDate}
              onChange={(e) => setIssueDate(e.target.value)}
            />
          </div>

          <div>
            <label
              htmlFor="tpl-principal-name"
              className="mb-1 block text-xs font-semibold text-muted"
            >
              Principal / Head name
            </label>
            <input
              id="tpl-principal-name"
              type="text"
              placeholder="e.g. Samuel Njoroge"
              className={inputControlClass}
              value={principalName}
              onChange={(e) => setPrincipalName(e.target.value)}
            />
          </div>

          <div>
            <label
              htmlFor="tpl-registrar-name"
              className="mb-1 block text-xs font-semibold text-muted"
            >
              {selectedTemplate === "graduation-certificate"
                ? "Board Chair / Registrar name"
                : "Registrar / Bursar name"}
            </label>
            <input
              id="tpl-registrar-name"
              type="text"
              placeholder="e.g. Grace Wanjiru"
              className={inputControlClass}
              value={registrarName}
              onChange={(e) => setRegistrarName(e.target.value)}
            />
          </div>

          <div>
            <label
              htmlFor="tpl-remarks"
              className="mb-1 block text-xs font-semibold text-muted"
            >
              Official remarks / citation
            </label>
            <input
              id="tpl-remarks"
              type="text"
              placeholder="Optional conduct or citation note…"
              className={inputControlClass}
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
            />
          </div>
        </div>
      </div>

      <div className="overflow-x-auto rounded-3xl border border-line bg-stone-200/70 p-4 sm:p-6 print:overflow-visible print:border-none print:bg-white print:p-0">
        <TransitionDocumentSheet
          templateType={selectedTemplate}
          school={school}
          record={activeRecord}
          blankMode={mode === "blank" || !activeRecord}
          printable={!suppressInlinePrint}
          options={{
            principalName,
            registrarName,
            issueDate,
            remarks,
          }}
        />
      </div>
    </section>
  );
}
