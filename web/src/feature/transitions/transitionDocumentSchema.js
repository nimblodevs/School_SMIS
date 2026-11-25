import { formatDateShort, formatKes } from "./transitionConstants.js";

export const CURRICULUM_LEAVING_PROFILES = Object.freeze({
  CBC: {
    code: "CBC",
    label: "CBC (Competency-Based Curriculum)",
    programmeTitle: "Kenya Competency-Based Education (CBC)",
    completionStage: "Junior School (Grade 9) / Senior School Pathway",
    assessmentBody: "Kenya National Examinations Council (KNEC — KPSEA / KJSEA)",
    academicSectionLabel: "Learning Areas & Core Competencies Completed",
    pathwayStatement:
      "has satisfactorily completed the prescribed learning areas, School-Based Assessments (SBA), and Community Service Learning (CSL) requirements under the Competency-Based Curriculum.",
    defaultSubjects: [
      "English",
      "Kiswahili",
      "Mathematics",
      "Integrated Science",
      "Social Studies",
      "Pre-Technical Studies",
      "Agriculture & Nutrition",
      "Creative Arts & Sports",
      "Religious Education",
    ],
  },
  KCSE: {
    code: "KCSE",
    label: "KCSE (8-4-4 Secondary)",
    programmeTitle: "Kenya Certificate of Secondary Education (KCSE)",
    completionStage: "Form 4 Secondary School Course",
    assessmentBody: "Kenya National Examinations Council (KNEC — KCSE)",
    academicSectionLabel: "KCSE Subjects Studied",
    pathwayStatement:
      "has satisfactorily completed the prescribed four-year secondary school course of study and fulfilled candidate assessment requirements for KCSE.",
    defaultSubjects: [
      "English",
      "Kiswahili",
      "Mathematics",
      "Biology",
      "Chemistry",
      "Physics",
      "History & Government",
      "Business Studies",
    ],
  },
  CAMBRIDGE: {
    code: "CAMBRIDGE",
    label: "Cambridge International",
    programmeTitle: "Cambridge Assessment International Education",
    completionStage: "Cambridge IGCSE / AS & A-Level Pathway",
    assessmentBody: "Cambridge Assessment International Education (CAIE)",
    academicSectionLabel: "Cambridge Syllabi & Subjects Completed",
    pathwayStatement:
      "has satisfactorily completed the prescribed Cambridge International curriculum coursework and candidate assessment requirements.",
    defaultSubjects: [
      "First Language English",
      "Mathematics",
      "Co-ordinated Sciences",
      "Global Perspectives",
      "History",
      "Computer Science",
    ],
  },
  IB: {
    code: "IB",
    label: "International Baccalaureate (IB)",
    programmeTitle: "International Baccalaureate (IB) Programme",
    completionStage: "IB Middle Years (MYP) / Diploma Programme (DP)",
    assessmentBody: "International Baccalaureate Organization (IBO)",
    academicSectionLabel: "IB Subject Groups & Core Components",
    pathwayStatement:
      "has satisfactorily completed the prescribed International Baccalaureate subject groups together with core project and Creativity, Activity, Service (CAS) requirements.",
    defaultSubjects: [
      "Studies in Language & Literature",
      "Language Acquisition",
      "Individuals & Societies",
      "Experimental Sciences",
      "Mathematics",
      "IB Core (TOK / Personal Project / CAS)",
    ],
  },
});

export const CURRICULUM_OPTIONS = Object.values(CURRICULUM_LEAVING_PROFILES).map(
  (item) => ({
    value: item.code,
    label: item.label,
  }),
);

export function getCurriculumLeavingProfile(curriculumCode) {
  const key = String(curriculumCode || "CBC").trim().toUpperCase();
  return CURRICULUM_LEAVING_PROFILES[key] || CURRICULUM_LEAVING_PROFILES.CBC;
}

export function schoolInitials(schoolName) {
  const words = String(schoolName || "SM")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (!words.length) return "SM";
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0]}${words[1][0]}`.toUpperCase();
}

export function normalizeSchool(school) {
  return {
    schoolName: school?.schoolName || "SCHOOL INSTITUTION",
    schoolInitials: schoolInitials(school?.schoolName || "SCHOOL INSTITUTION"),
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

function p(key, label, category, required = false, blankFallback = "____________________") {
  return {
    key,
    token: `{{${key}}}`,
    label,
    category,
    required,
    blankFallback,
  };
}

export const DOCUMENT_TEMPLATE_SCHEMAS = Object.freeze([
  {
    id: "transfer-in",
    documentCode: "FORM SMIS-TI-01",
    title: "Transfer In Letter Template",
    shortLabel: "Transfer In Letter",
    subtitle:
      "Admission placement confirmation, sending school verification & submitted documents checklist.",
    formatLabel: "Portrait A4",
    category: "ADMISSIONS",
    referencePattern: "TI-{{transition.previousAdmissionNo}}",
    placeholders: [
      p("document.referenceNo", "Transfer-In Reference No.", "document", true),
      p("document.issueDate", "Issue Date", "document", true),
      p("document.verificationCode", "QR Verification Code", "document", false),
      p("document.verificationUrl", "QR Verification Link", "document", false),
      p("school.schoolName", "Receiving School Name", "school", true),
      p("school.schoolCode", "School Code", "school", false),
      p("school.schoolNemisNo", "NEMIS Code", "school", false),
      p("student.fullName", "Student Full Name", "student", true),
      p("student.admissionNo", "Assigned Admission No.", "student", false),
      p("transition.previousSchool", "Previous / Sending School", "transition", true),
      p("transition.previousClass", "Previous Class Level", "transition", true),
      p("transition.previousAdmissionNo", "Previous Admission No.", "transition", false),
      p("transition.placementLabel", "Assigned Class & Stream", "transition", true),
      p("transition.academicYear", "Academic Year", "transition", false),
      p("transition.effectiveDate", "Approval / Effective Date", "transition", false),
      p("transition.previousResultsSummary", "Prior Academic Summary", "transition", false),
      p("transition.remarks", "Admissions Remarks", "transition", false, ""),
      p("signatures.principalName", "Principal / Head Teacher Name", "signatures", false),
      p("signatures.principalTitle", "Principal / Head Teacher Title", "signatures", true),
      p("signatures.registrarName", "Admissions Registrar Name", "signatures", false),
      p("signatures.registrarTitle", "Admissions Registrar Title", "signatures", true),
    ],
    sections: [
      {
        id: "intro",
        type: "paragraph",
        title: "Placement Confirmation",
        templateText:
          "This letter formally confirms receipt and institutional verification of incoming transfer credentials for {{student.fullName}}, transferring from {{transition.previousSchool}}.",
      },
      {
        id: "details",
        type: "field-grid",
        title: "Admission & Placement Details",
        fields: [
          { label: "Student Name & Admission No.", placeholderKey: "student.identityLabel", token: "{{student.identityLabel}}" },
          { label: "Assigned Class & Stream Placement", placeholderKey: "transition.placementLabel", token: "{{transition.placementLabel}}" },
          { label: "Previous School & Class Level", placeholderKey: "transition.previousSchoolAndClass", token: "{{transition.previousSchoolAndClass}}" },
          { label: "Previous Admission No. & Academic Year", placeholderKey: "transition.previousAdmAndYear", token: "{{transition.previousAdmAndYear}}" },
          { label: "Placement Approval Status", placeholderKey: "transition.approvalStatusLabel", token: "{{transition.approvalStatusLabel}}" },
          { label: "Approval / Review Date", placeholderKey: "transition.effectiveDate", token: "{{transition.effectiveDate}}" },
        ],
      },
      {
        id: "checklist",
        type: "checklist",
        title: "Verified Transfer Documents Checklist",
      },
    ],
    signatures: [
      {
        slot: "left",
        nameKey: "signatures.principalName",
        titleKey: "signatures.principalTitle",
        defaultTitle: "Principal / Head Teacher",
      },
      {
        slot: "right",
        nameKey: "signatures.registrarName",
        titleKey: "signatures.registrarTitle",
        defaultTitle: "Admissions Registrar",
      },
    ],
    stamp: {
      enabled: true,
      defaultLabel: "Official School Stamp & Date",
    },
  },
  {
    id: "transfer-out",
    documentCode: "FORM SMIS-TO-02",
    title: "Transfer Out Letter Template",
    shortLabel: "Transfer Out Letter",
    subtitle:
      "Official leaving certificate & release letter citing destination school, clearance & ledger note.",
    formatLabel: "Portrait A4",
    category: "EXIT",
    referencePattern: "TR-{{school.schoolInitials}}-{{transition.year}}-{{document.sequence}}",
    placeholders: [
      p("document.referenceNo", "Transfer Letter Reference", "document", true),
      p("document.issueDate", "Letter Issue Date", "document", true),
      p("document.verificationCode", "QR Verification Code", "document", false),
      p("document.verificationUrl", "QR Verification Link", "document", false),
      p("school.schoolName", "Sending School Name", "school", true),
      p("school.schoolCode", "School Code", "school", false),
      p("school.schoolNemisNo", "NEMIS Code", "school", false),
      p("student.fullName", "Student Full Name", "student", true),
      p("student.admissionNo", "Admission Number", "student", true),
      p("student.className", "Last Recorded Class", "student", false),
      p("transition.destinationSchool", "Receiving / Destination School", "transition", true),
      p("transition.effectiveDate", "Transfer Effective Date", "transition", true),
      p("transition.reason", "Stated Transfer Reason", "transition", false),
      p("transition.clearanceStatus", "Exit Clearance Status", "transition", false),
      p("transition.remarks", "Conduct & Principal Remarks", "transition", false, ""),
      p("signatures.principalName", "Principal / Head Name", "signatures", false),
      p("signatures.principalTitle", "Principal / Head Title", "signatures", true),
      p("signatures.registrarName", "Registrar / Records Officer Name", "signatures", false),
      p("signatures.registrarTitle", "Registrar / Records Officer Title", "signatures", true),
    ],
    sections: [
      {
        id: "addressee",
        type: "addressee",
        title: "Receiving Institution",
        templateText: "To: The Principal / Head of Institution, {{transition.destinationSchool}}",
      },
      {
        id: "certification",
        type: "paragraph",
        title: "Release Certification",
        templateText:
          "This is to certify that {{student.fullName}}, holding Admission Number {{student.admissionNo}}, has been a bona fide learner of {{school.schoolName}} and has been granted an official transfer effective {{transition.effectiveDate}}.",
      },
      {
        id: "details",
        type: "field-grid",
        title: "Transfer & Clearance Summary",
        fields: [
          { label: "Transfer Letter Reference", placeholderKey: "document.referenceNo", token: "{{document.referenceNo}}" },
          { label: "Receiving Institution", placeholderKey: "transition.destinationSchool", token: "{{transition.destinationSchool}}" },
          { label: "Last Recorded Class / Standing", placeholderKey: "student.classAndStanding", token: "{{student.classAndStanding}}" },
          { label: "Exit Clearance & Documents Status", placeholderKey: "transition.clearanceAndDocs", token: "{{transition.clearanceAndDocs}}" },
          { label: "Stated Reason for Transfer", placeholderKey: "transition.reason", token: "{{transition.reason}}" },
        ],
      },
    ],
    signatures: [
      {
        slot: "left",
        nameKey: "signatures.principalName",
        titleKey: "signatures.principalTitle",
        defaultTitle: "Principal / Head of School",
      },
      {
        slot: "right",
        nameKey: "signatures.registrarName",
        titleKey: "signatures.registrarTitle",
        defaultTitle: "Registrar / Records Officer",
      },
    ],
    stamp: {
      enabled: true,
      defaultLabel: "Official School Stamp & Date",
    },
  },
  {
    id: "exit-clearance",
    documentCode: "FORM SMIS-EC-03",
    title: "Exit Clearance Form Template",
    shortLabel: "Exit Clearance Form",
    subtitle:
      "Structured 6-department sign-off sheet with fee snapshot, waiver attestation & bursar/registrar lines.",
    formatLabel: "Portrait A4",
    category: "CLEARANCE",
    referencePattern: "CLR-{{student.admissionNo}}",
    placeholders: [
      p("document.referenceNo", "Clearance Reference No.", "document", true),
      p("document.issueDate", "Clearance Date", "document", false),
      p("document.verificationCode", "QR Verification Code", "document", false),
      p("document.verificationUrl", "QR Verification Link", "document", false),
      p("school.schoolName", "School Name", "school", true),
      p("student.fullName", "Student Full Name", "student", true),
      p("student.admissionNo", "Admission Number", "student", true),
      p("student.className", "Class Level", "student", false),
      p("transition.exitType", "Exit Reason / Type", "transition", true),
      p("transition.feeBalanceSnapshot", "Fee Balance Snapshot", "transition", false),
      p("transition.clearanceStatus", "Overall Clearance Status", "transition", true),
      p("transition.completedAt", "Completed / Waived Date", "transition", false),
      p("transition.waiveReason", "Waiver Justification", "transition", false, ""),
      p("signatures.registrarName", "Bursar / Clearance Coordinator Name", "signatures", false),
      p("signatures.registrarTitle", "Bursar / Clearance Coordinator Title", "signatures", true),
      p("signatures.principalName", "Principal / Authorized Approver Name", "signatures", false),
      p("signatures.principalTitle", "Principal / Authorized Approver Title", "signatures", true),
    ],
    sections: [
      {
        id: "summary",
        type: "field-grid",
        title: "Learner & Fee Snapshot",
        fields: [
          { label: "Student Full Name", placeholderKey: "student.fullName", token: "{{student.fullName}}" },
          { label: "Admission No. & Class", placeholderKey: "student.admAndClass", token: "{{student.admAndClass}}" },
          { label: "Exit Reason / Type", placeholderKey: "transition.exitType", token: "{{transition.exitType}}" },
          { label: "Fee Balance Snapshot", placeholderKey: "transition.feeBalanceSnapshot", token: "{{transition.feeBalanceSnapshot}}" },
          { label: "Overall Clearance Status", placeholderKey: "transition.clearanceStatus", token: "{{transition.clearanceStatus}}" },
          { label: "Completed / Waived Date", placeholderKey: "transition.completedAt", token: "{{transition.completedAt}}" },
        ],
      },
      {
        id: "departments",
        type: "table",
        title: "6-Department Property & Obligation Sign-Off",
      },
    ],
    signatures: [
      {
        slot: "left",
        nameKey: "signatures.registrarName",
        titleKey: "signatures.registrarTitle",
        defaultTitle: "Bursar / Clearance Coordinator",
      },
      {
        slot: "right",
        nameKey: "signatures.principalName",
        titleKey: "signatures.principalTitle",
        defaultTitle: "Principal / Authorized Approver",
      },
    ],
    stamp: {
      enabled: true,
      defaultLabel: "School Official Stamp",
    },
  },
  {
    id: "graduation-certificate",
    documentCode: "CERT-GRAD-04",
    title: "Graduation Certificate Template",
    shortLabel: "Graduation Certificate",
    subtitle:
      "Formal archival certificate bearing school crest, certificate number, ceremony date & board seal.",
    formatLabel: "Archival Certificate",
    category: "COMPLETION",
    referencePattern: "CERT-{{school.schoolInitials}}-{{transition.year}}-{{document.sequence}}",
    placeholders: [
      p("document.referenceNo", "Graduation Certificate No.", "document", true),
      p("document.issueDate", "Ceremony / Award Date", "document", true),
      p("document.verificationCode", "QR Verification Code", "document", false),
      p("document.verificationUrl", "QR Verification Link", "document", false),
      p("school.schoolName", "School Name", "school", true),
      p("school.schoolMotto", "School Motto", "school", false),
      p("student.fullName", "Graduating Student Name", "student", true),
      p("student.admissionNo", "Admission Number", "student", true),
      p("student.className", "Graduating Class", "student", true),
      p("transition.academicYear", "Academic Year", "transition", true),
      p("transition.ceremonyDate", "Ceremony Date", "transition", true),
      p("transition.finalResultsRef", "Assessment Reference", "transition", false),
      p("transition.remarks", "Honors / Citation Remarks", "transition", false, ""),
      p("signatures.principalName", "Principal / Head of School Name", "signatures", false),
      p("signatures.principalTitle", "Principal / Head of School Title", "signatures", true),
      p("signatures.registrarName", "Board Chair / Registrar Name", "signatures", false),
      p("signatures.registrarTitle", "Board Chair / Registrar Title", "signatures", true),
    ],
    sections: [
      {
        id: "citation",
        type: "paragraph",
        title: "Graduation Citation",
        templateText:
          "having satisfactorily completed the prescribed course of study, assessments, and character requirements for {{student.className}} during the {{transition.academicYear}} academic year, is hereby awarded this Certificate of Graduation with all honors and standing appertaining thereto.",
      },
      {
        id: "details",
        type: "field-grid",
        title: "Conferral Details",
        fields: [
          { label: "Graduating Class", placeholderKey: "student.className", token: "{{student.className}}" },
          { label: "Academic Year", placeholderKey: "transition.academicYear", token: "{{transition.academicYear}}" },
          { label: "Ceremony Date", placeholderKey: "transition.ceremonyDate", token: "{{transition.ceremonyDate}}" },
          { label: "Assessment Ref", placeholderKey: "transition.finalResultsRef", token: "{{transition.finalResultsRef}}" },
        ],
      },
    ],
    signatures: [
      {
        slot: "left",
        nameKey: "signatures.principalName",
        titleKey: "signatures.principalTitle",
        defaultTitle: "Principal / Head of School",
      },
      {
        slot: "right",
        nameKey: "signatures.registrarName",
        titleKey: "signatures.registrarTitle",
        defaultTitle: "Board of Management / Registrar",
      },
    ],
    stamp: {
      enabled: true,
      defaultLabel: "Official Seal",
    },
  },
  {
    id: "leaving-certificate",
    documentCode: "FORM SMIS-LC-05",
    title: "School Leaving Certificate Template",
    shortLabel: "Leaving Certificate",
    subtitle:
      "Curriculum completion leaving certificate tailored to CBC, KCSE, Cambridge, and IB study pathways.",
    formatLabel: "Portrait A4",
    category: "COMPLETION",
    referencePattern: "LC-{{school.schoolInitials}}-{{transition.year}}-{{document.sequence}}",
    placeholders: [
      p("document.referenceNo", "Leaving Certificate Serial No.", "document", true),
      p("document.issueDate", "Certificate Issue Date", "document", true),
      p("document.verificationCode", "QR Verification Code", "document", false),
      p("document.verificationUrl", "QR Verification Link", "document", false),
      p("school.schoolName", "School Name", "school", true),
      p("school.schoolCode", "Institution Code", "school", false),
      p("school.schoolNemisNo", "NEMIS / Registration No.", "school", false),
      p("student.fullName", "Learner Full Name", "student", true),
      p("student.admissionNo", "Admission Number", "student", true),
      p("student.dateOfBirth", "Date of Birth", "student", false),
      p("student.gender", "Gender", "student", false),
      p("student.admissionDate", "Date of Admission", "student", true),
      p("student.className", "Final Class / Stage Completed", "student", true),
      p("student.cocurricularSummary", "Co-Curricular & Leadership Record", "student", false),
      p("curriculum.code", "Curriculum Track Code (CBC / KCSE / CAMBRIDGE / IB)", "curriculum", true),
      p("curriculum.programmeTitle", "Curriculum Programme Title", "curriculum", true),
      p("curriculum.completionStage", "Curriculum Completion Stage", "curriculum", true),
      p("curriculum.assessmentBody", "Examination / Assessment Body", "curriculum", false),
      p("curriculum.assessmentRef", "Candidate / Assessment Index Ref", "curriculum", false),
      p("curriculum.subjectsList", "Subjects / Learning Areas Studied", "curriculum", true),
      p("transition.academicYear", "Completion Academic Year", "transition", true),
      p("transition.completionDate", "Date of Curriculum Completion / Leaving", "transition", true),
      p("transition.conductRemarks", "Conduct, Character & Diligence", "transition", true),
      p("transition.remarks", "Head of Institution Endorsement", "transition", false, ""),
      p("signatures.principalName", "Principal / Head of Institution Name", "signatures", false),
      p("signatures.principalTitle", "Principal / Head of Institution Title", "signatures", true),
      p("signatures.registrarName", "Academic Registrar / Dean of Curriculum Name", "signatures", false),
      p("signatures.registrarTitle", "Academic Registrar / Dean of Curriculum Title", "signatures", true),
    ],
    sections: [
      {
        id: "certification",
        type: "paragraph",
        title: "Curriculum Completion Attestation",
        templateText:
          "This is to certify that {{student.fullName}}, Admission Number {{student.admissionNo}}, was a bona fide learner at {{school.schoolName}} from {{student.admissionDate}} to {{transition.completionDate}}, completed {{student.className}} under the {{curriculum.programmeTitle}}, and {{curriculum.pathwayStatement}}",
      },
      {
        id: "learner-profile",
        type: "field-grid",
        title: "Learner & Curriculum Completion Profile",
        fields: [
          { label: "Learner Full Name", placeholderKey: "student.fullName", token: "{{student.fullName}}" },
          { label: "Admission Number", placeholderKey: "student.admissionNo", token: "{{student.admissionNo}}" },
          { label: "Date of Birth & Gender", placeholderKey: "student.dobAndGender", token: "{{student.dobAndGender}}" },
          { label: "Curriculum & Stage", placeholderKey: "curriculum.codeAndStage", token: "{{curriculum.codeAndStage}}" },
          { label: "Date of Admission", placeholderKey: "student.admissionDate", token: "{{student.admissionDate}}" },
          { label: "Date of Leaving / Completion", placeholderKey: "transition.completionDate", token: "{{transition.completionDate}}" },
          { label: "Final Class & Academic Year", placeholderKey: "student.classAndYear", token: "{{student.classAndYear}}" },
          { label: "Assessment Body & Index Ref", placeholderKey: "curriculum.assessmentSummary", token: "{{curriculum.assessmentSummary}}" },
        ],
      },
      {
        id: "subjects",
        type: "curriculum-subjects",
        title: "Curriculum Subjects / Learning Areas Completed",
      },
      {
        id: "conduct",
        type: "field-grid",
        title: "Conduct, Character & Co-Curricular Record",
        fields: [
          { label: "Conduct & Character", placeholderKey: "transition.conductRemarks", token: "{{transition.conductRemarks}}" },
          { label: "Co-Curricular Participation", placeholderKey: "student.cocurricularSummary", token: "{{student.cocurricularSummary}}" },
        ],
      },
    ],
    signatures: [
      {
        slot: "left",
        nameKey: "signatures.principalName",
        titleKey: "signatures.principalTitle",
        defaultTitle: "Principal / Head of Institution",
      },
      {
        slot: "right",
        nameKey: "signatures.registrarName",
        titleKey: "signatures.registrarTitle",
        defaultTitle: "Academic Registrar / Dean of Curriculum",
      },
    ],
    stamp: {
      enabled: true,
      defaultLabel: "Official School Stamp & Seal",
    },
  },
]);

export function getDocumentTemplateSchema(templateId) {
  return (
    DOCUMENT_TEMPLATE_SCHEMAS.find((tpl) => tpl.id === templateId) ||
    DOCUMENT_TEMPLATE_SCHEMAS[0]
  );
}

export function resolvePlaceholderValue(context, key) {
  if (!context || !key) return "";
  const parts = String(key).split(".");
  let current = context;
  for (const part of parts) {
    if (current === null || current === undefined || typeof current !== "object") {
      return "";
    }
    current = current[part];
  }
  if (current === null || current === undefined) return "";
  if (Array.isArray(current)) return current.join(", ");
  return String(current);
}

export function extractTemplatePlaceholders(templateText) {
  const matches = String(templateText || "").matchAll(/\{\{\s*([a-zA-Z0-9_.]+)\s*\}\}/g);
  return Array.from(new Set(Array.from(matches, (m) => m[1])));
}

export function renderTemplateSegments(templateText, context, { blankMode = false } = {}) {
  const source = String(templateText || "");
  const regex = /\{\{\s*([a-zA-Z0-9_.]+)\s*\}\}/g;
  const segments = [];
  let lastIndex = 0;
  let match;

  while ((match = regex.exec(source)) !== null) {
    if (match.index > lastIndex) {
      segments.push({
        type: "text",
        text: source.slice(lastIndex, match.index),
      });
    }
    const key = match[1];
    const resolved = resolvePlaceholderValue(context, key);
    const keepSchoolOrCurriculum =
      key.startsWith("school.") || key === "curriculum.programmeTitle" || key === "curriculum.pathwayStatement";
    const isBlank = Boolean(blankMode && !keepSchoolOrCurriculum);
    segments.push({
      type: "placeholder",
      key,
      value: isBlank ? "" : resolved,
      blank: isBlank || !resolved,
    });
    lastIndex = regex.lastIndex;
  }

  if (lastIndex < source.length) {
    segments.push({
      type: "text",
      text: source.slice(lastIndex),
    });
  }

  return segments;
}

export function interpolateTemplateString(
  templateText,
  context,
  { blankMode = false, blankFallback = "____________________" } = {},
) {
  return renderTemplateSegments(templateText, context, { blankMode })
    .map((segment) => {
      if (segment.type === "text") return segment.text;
      return segment.blank || !segment.value ? blankFallback : segment.value;
    })
    .join("");
}

function formatGenderLabel(gender) {
  const raw = String(gender || "").trim().toUpperCase();
  if (!raw) return "";
  if (raw === "MALE") return "Male";
  if (raw === "FEMALE") return "Female";
  return raw;
}

function fnv1aHash32(input, seed = 0x811c9dc5) {
  let hash = seed >>> 0;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16).toUpperCase().padStart(8, "0");
}

export function computeDocumentVerificationCode({
  templateType = "",
  referenceNo = "",
  schoolCode = "",
} = {}) {
  const ref = String(referenceNo || "").trim().toUpperCase();
  if (!ref || ref.startsWith("[")) return "";
  const type = String(templateType || "").trim().toLowerCase();
  const school = String(schoolCode || "").trim().toUpperCase();
  const digest = fnv1aHash32(`${type}|${ref}|${school}`, 0x811c9dc5);
  return `SMIS-${digest}`;
}

export function resolveSafeAppOrigin(explicitOrigin) {
  const fallbackOrigin = "https://schools.smis.app";
  const candidate =
    explicitOrigin ||
    (typeof window !== "undefined" && window.location?.origin
      ? window.location.origin
      : fallbackOrigin);
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol === "http:" || parsed.protocol === "https:") {
      return parsed.origin;
    }
  } catch {
    // Fall back to safe HTTPS origin
  }
  return fallbackOrigin;
}

export function buildVerificationPath({
  referenceNo = "",
  templateType = "",
  schoolCode = "",
  signature = "",
} = {}) {
  const cleanRef = String(referenceNo || "").trim();
  if (!cleanRef || cleanRef.startsWith("[")) return "";
  const params = new URLSearchParams();
  params.set("code", cleanRef);
  if (templateType) params.set("type", String(templateType).trim());
  if (schoolCode) params.set("school", String(schoolCode).trim());
  if (signature) params.set("sig", String(signature).trim());
  return `/verify-document?${params.toString()}`;
}

export function buildVerificationUrl({
  referenceNo = "",
  templateType = "",
  schoolCode = "",
  signature = "",
  origin,
} = {}) {
  const path = buildVerificationPath({
    referenceNo,
    templateType,
    schoolCode,
    signature,
  });
  if (!path) return "";
  return `${resolveSafeAppOrigin(origin)}${path}`;
}

export function buildTemplateContext({
  templateType,
  school: rawSchool,
  record = null,
  options = {},
  blankMode = false,
}) {
  const school = normalizeSchool(rawSchool);
  const schema = getDocumentTemplateSchema(templateType);
  const isBlank = Boolean(blankMode || !record);

  const curriculumCode = String(
    options.curriculum || record?.curriculum || "CBC",
  ).toUpperCase();
  const curriculumProfile = getCurriculumLeavingProfile(curriculumCode);

  const rawIssueDate =
    options.issueDate ||
    record?.issuedAt ||
    record?.ceremonyDate ||
    record?.completionDate ||
    record?.completedAt ||
    record?.approvedAt ||
    record?.effectiveDate ||
    record?.createdAt ||
    "";
  const formattedIssueDate = !isBlank && rawIssueDate ? formatDateShort(rawIssueDate) : "";

  const studentName = isBlank
    ? ""
    : record?.studentName || record?.fullName || "";
  const admissionNo = isBlank
    ? ""
    : record?.admissionNo || record?.studentAdmissionNo || "";
  const className = isBlank
    ? ""
    : record?.className || record?.placementClassName || "";
  const admissionDateRaw = isBlank ? "" : record?.admissionDate || "";
  const admissionDateFormatted = admissionDateRaw
    ? formatDateShort(admissionDateRaw)
    : "";
  const dobRaw = isBlank ? "" : record?.dateOfBirth || "";
  const dobFormatted = dobRaw ? formatDateShort(dobRaw) : "";
  const genderLabel = isBlank ? "" : formatGenderLabel(record?.gender);

  const completionRaw = isBlank
    ? ""
    : record?.completionDate || record?.ceremonyDate || record?.effectiveDate || rawIssueDate || "";
  const completionFormatted = completionRaw ? formatDateShort(completionRaw) : "";
  const yearToken = completionRaw
    ? String(completionRaw).slice(0, 4)
    : String(new Date().getUTCFullYear());

  let referenceNo = "";
  if (!isBlank) {
    if (templateType === "transfer-in") {
      referenceNo = record?.previousAdmissionNo
        ? `TI-${record.previousAdmissionNo}`
        : `TI-${String(record?.id || "").slice(-6).toUpperCase()}`;
    } else if (templateType === "transfer-out") {
      referenceNo =
        record?.transferLetterNo || (record?.status ? `[${record.status}]` : "");
    } else if (templateType === "exit-clearance") {
      referenceNo = record?.admissionNo
        ? `CLR-${record.admissionNo}`
        : `CLR-${String(record?.id || "").slice(-6).toUpperCase()}`;
    } else if (templateType === "leaving-certificate") {
      referenceNo =
        record?.leavingCertificateNo ||
        (record?.certificateNo && String(record.certificateNo).startsWith("CERT-")
          ? String(record.certificateNo).replace(/^CERT-/, "LC-")
          : `LC-${school.schoolInitials}-${yearToken}-${String(record?.id || "00001")
              .slice(-5)
              .toUpperCase()}`);
    } else {
      referenceNo = record?.certificateNo || "";
    }
  }

  const verificationSig = isBlank
    ? ""
    : templateType === "leaving-certificate"
      ? record?.leavingVerificationSig || ""
      : record?.verificationSig || "";
  const verificationCode = isBlank
    ? ""
    : (templateType === "leaving-certificate"
        ? record?.leavingVerificationCode
        : record?.verificationCode) ||
      computeDocumentVerificationCode({
        templateType,
        referenceNo,
        schoolCode: school.schoolCode,
      });
  const verificationPath = isBlank
    ? ""
    : buildVerificationPath({
        referenceNo,
        templateType,
        schoolCode: school.schoolCode,
        signature: verificationSig,
      });
  const verificationUrl = isBlank
    ? ""
    : buildVerificationUrl({
        referenceNo,
        templateType,
        schoolCode: school.schoolCode,
        signature: verificationSig,
        origin: options.origin,
      });

  const subjectsArray = isBlank
    ? curriculumProfile.defaultSubjects
    : Array.isArray(record?.subjectsStudied) && record.subjectsStudied.length
      ? record.subjectsStudied
      : curriculumProfile.defaultSubjects;

  const placementLabel = isBlank
    ? ""
    : [record?.placementClassName, record?.placementStreamName]
        .filter(Boolean)
        .join(" · ");

  const clearanceStatus = isBlank ? "" : record?.clearance?.status || record?.status || "";
  const assessmentRef = isBlank ? "" : record?.finalResultsRef || "";

  const defaultSigLeft = schema.signatures?.[0]?.defaultTitle || "Principal / Head of School";
  const defaultSigRight = schema.signatures?.[1]?.defaultTitle || "Academic Registrar";

  return {
    document: {
      code: schema.documentCode,
      title: schema.title,
      referenceNo,
      issueDate: formattedIssueDate,
      sequence: "00001",
      verificationCode,
      verificationUrl,
      verificationPath,
      verificationSig,
    },
    school,
    student: {
      fullName: studentName,
      admissionNo,
      identityLabel: [studentName || "Pending Enrollment", admissionNo ? `(${admissionNo})` : ""]
        .filter(Boolean)
        .join(" "),
      dateOfBirth: dobFormatted,
      gender: genderLabel,
      dobAndGender: [dobFormatted, genderLabel].filter(Boolean).join(" · "),
      admissionDate: admissionDateFormatted,
      className,
      admAndClass: [admissionNo, className].filter(Boolean).join(" · "),
      classAndStanding: [className, record?.lifecycleStatus || record?.status]
        .filter(Boolean)
        .join(" · "),
      classAndYear: [className || curriculumProfile.completionStage, record?.academicYearName]
        .filter(Boolean)
        .join(" · "),
      cocurricularSummary: isBlank
        ? ""
        : record?.cocurricularSummary || "Active participation in school co-curricular life",
    },
    curriculum: {
      code: curriculumProfile.code,
      label: curriculumProfile.label,
      programmeTitle: curriculumProfile.programmeTitle,
      completionStage: curriculumProfile.completionStage,
      codeAndStage: `${curriculumProfile.code} — ${curriculumProfile.completionStage}`,
      assessmentBody: curriculumProfile.assessmentBody,
      assessmentRef: assessmentRef || "School-Verified Completion",
      assessmentSummary: [
        curriculumProfile.assessmentBody,
        assessmentRef ? `Ref: ${assessmentRef}` : null,
      ]
        .filter(Boolean)
        .join(" · "),
      pathwayStatement: curriculumProfile.pathwayStatement,
      academicSectionLabel: curriculumProfile.academicSectionLabel,
      subjectsStudied: subjectsArray,
      subjectsList: isBlank ? "" : subjectsArray.join(", "),
    },
    transition: {
      year: yearToken,
      academicYear: isBlank ? "" : record?.academicYearName || "",
      effectiveDate: isBlank
        ? ""
        : record?.effectiveDate
          ? formatDateShort(record.effectiveDate)
          : record?.approvedAt
            ? formatDateShort(record.approvedAt)
            : "",
      ceremonyDate: isBlank
        ? ""
        : record?.ceremonyDate
          ? formatDateShort(record.ceremonyDate)
          : formattedIssueDate,
      completionDate: completionFormatted,
      previousSchool: isBlank ? "" : record?.previousSchool || "",
      previousClass: isBlank ? "" : record?.previousClass || "",
      previousAdmissionNo: isBlank ? "" : record?.previousAdmissionNo || "",
      previousSchoolAndClass: isBlank
        ? ""
        : [record?.previousSchool, record?.previousClass].filter(Boolean).join(" · "),
      previousAdmAndYear: isBlank
        ? ""
        : [record?.previousAdmissionNo || "—", record?.academicYearName]
            .filter(Boolean)
            .join(" · "),
      placementLabel,
      approvalStatusLabel: isBlank
        ? ""
        : record?.status === "APPROVED"
          ? "Approved for Enrollment"
          : "Pending Placement Approval",
      previousResultsSummary: isBlank ? "" : record?.previousResultsSummary || "",
      destinationSchool: isBlank ? "" : record?.destinationSchool || "",
      reason: isBlank ? "" : record?.reason || "",
      exitType: isBlank
        ? ""
        : String(record?.exitType || "EXIT").replaceAll("_", " "),
      feeBalanceSnapshot: isBlank
        ? ""
        : formatKes(record?.feeBalanceSnapshot),
      clearanceStatus,
      clearanceAndDocs: isBlank
        ? ""
        : `${record?.clearance?.status || "Not Initiated"} · ${
            record?.documentsReleased
              ? "Academic Documents Released"
              : "Documents Pending Release"
          }`,
      completedAt: isBlank
        ? ""
        : record?.completedAt
          ? formatDateShort(record.completedAt)
          : "In Progress",
      waiveReason: isBlank ? "" : record?.waiveReason || "",
      finalResultsRef: isBlank ? "" : record?.finalResultsRef || "Verified",
      conductRemarks: isBlank
        ? ""
        : options.conductRemarks ||
          record?.conductRemarks ||
          "Good conduct, character, and satisfactory diligence throughout attendance.",
      remarks: options.remarks || "",
    },
    signatures: {
      principalName: options.principalName || "",
      principalTitle: options.principalTitle || defaultSigLeft,
      registrarName: options.registrarName || "",
      registrarTitle: options.registrarTitle || defaultSigRight,
      stampLabel: schema.stamp?.defaultLabel || "Official School Stamp & Date",
    },
  };
}

export function populateDocumentTemplate(
  templateId,
  { school, record = null, options = {}, blankMode = false } = {},
) {
  const schema = getDocumentTemplateSchema(templateId);
  const isBlank = Boolean(blankMode || !record);
  const context = buildTemplateContext({
    templateType: schema.id,
    school,
    record,
    options,
    blankMode: isBlank,
  });

  const placeholders = schema.placeholders.map((descriptor) => {
    const value = resolvePlaceholderValue(context, descriptor.key);
    return {
      ...descriptor,
      value,
      populated: Boolean(value),
    };
  });

  const missingRequiredKeys = placeholders
    .filter((item) => item.required && !item.populated)
    .map((item) => item.key);

  const renderedSections = schema.sections.map((section) => ({
    ...section,
    renderedText: section.templateText
      ? interpolateTemplateString(section.templateText, context, { blankMode: isBlank })
      : null,
    fields: Array.isArray(section.fields)
      ? section.fields.map((field) => ({
          ...field,
          value: isBlank ? "" : resolvePlaceholderValue(context, field.placeholderKey),
        }))
      : undefined,
  }));

  const signatures = schema.signatures.map((sig) => ({
    ...sig,
    name: resolvePlaceholderValue(context, sig.nameKey),
    title: resolvePlaceholderValue(context, sig.titleKey) || sig.defaultTitle,
  }));

  return {
    schema,
    isBlank,
    context,
    placeholders,
    renderedSections,
    signatures,
    missingRequiredKeys,
  };
}
