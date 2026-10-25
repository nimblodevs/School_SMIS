import { z } from "zod";

const phonePattern = /^[+]?[\d\s()-]{9,20}$/;
const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const locationDetailsShape = {
  county: z.string().trim(),
  subCounty: z.string().trim(),
  ward: z.string().trim(),
  area: z.string().trim(),
  latitude: z.string().trim(),
  longitude: z.string().trim(),
  nearestLandmark: z.string().trim(),
};
const locationDetailsSchema = z.object(locationDetailsShape);
const branchSchema = locationDetailsSchema.extend({
  name: z.string().trim(),
  branchAdminName: z.string().trim().optional().default(""),
  branchAdminTitle: z
    .enum(["HEAD_TEACHER", "PRINCIPAL", "BRANCH_ADMIN"])
    .or(z.literal(""))
    .nullable()
    .optional()
    .default(""),
  branchAdminEmail: z.string().trim().optional().default(""),
  branchAdminMobile: z.string().trim().optional().default(""),
  branchAdminAlternativeMobile: z.string().trim().optional().default(""),
});

export const schoolInformationSchema = z.object({
  schoolName: z
    .string()
    .trim()
    .min(2, "School name must be at least 2 characters"),
  schoolSlug: z
    .string()
    .trim()
    .min(2, "School slug is required")
    .regex(slugPattern, "Use lowercase letters, numbers, and hyphens only"),
  schoolNemisNo: z
    .string()
    .trim()
    .min(1, "NEMIS code is required")
    .max(50, "NEMIS code must be 50 characters or fewer"),
  schoolKraPin: z
    .string()
    .trim()
    .min(1, "KRA PIN is required")
    .max(32, "KRA PIN must be 32 characters or fewer"),
  schoolMotto: z.string().trim().min(3, "School motto is required"),
  visionStatement: z
    .string()
    .trim()
    .min(10, "Vision statement must be at least 10 characters"),
  missionStatement: z
    .string()
    .trim()
    .min(10, "Mission statement must be at least 10 characters"),
  schoolType: z.enum(["standalone", "multi-branch"]),
});

export const schoolLocationSchema = z.object({
  schoolLocation: locationDetailsSchema,
  branches: z.array(branchSchema),
});

function validateLocationDetails(location, path, context) {
  const requiredFields = [
    ["county", "County is required"],
    ["subCounty", "Sub County is required"],
    ["ward", "Ward is required"],
    ["area", "Area is required"],
    ["latitude", "Latitude is required"],
    ["longitude", "Longitude is required"],
    ["nearestLandmark", "Nearest landmark is required"],
  ];

  requiredFields.forEach(([field, message]) => {
    if (!location[field]) {
      context.addIssue({
        code: "custom",
        path: [...path, field],
        message,
      });
    }
  });

  [
    ["latitude", -90, 90, "Enter a valid latitude between -90 and 90"],
    ["longitude", -180, 180, "Enter a valid longitude between -180 and 180"],
  ].forEach(([field, min, max, message]) => {
    const value = location[field];
    if (
      value &&
      (!Number.isFinite(Number(value)) ||
        Number(value) < min ||
        Number(value) > max)
    ) {
      context.addIssue({
        code: "custom",
        path: [...path, field],
        message,
      });
    }
  });
}

export const schoolBranchSchema = branchSchema
  .extend({
    name: z.string().trim().min(2, "Branch name is required"),
    branchAdminName: z.string().trim().min(2, "Branch admin name is required"),
    branchAdminTitle: z.enum(
      ["HEAD_TEACHER", "PRINCIPAL", "BRANCH_ADMIN"],
      "Select a branch admin role",
    ),
    branchAdminEmail: z
      .string()
      .trim()
      .min(1, "Branch admin email is required")
      .email("Enter a valid email address"),
    branchAdminMobile: z
      .string()
      .trim()
      .min(9, "Branch admin mobile is required")
      .regex(phonePattern, "Enter a valid mobile number"),
    branchAdminAlternativeMobile: z
      .string()
      .trim()
      .optional()
      .or(z.literal(""))
      .refine(
        (value) => !value || phonePattern.test(value),
        "Enter a valid mobile number",
      ),
  })
  .superRefine((branch, context) => {
    validateLocationDetails(branch, [], context);
  });

function validateSchoolLocations(
  { schoolType, schoolLocation, branches },
  context,
) {
  if (schoolType === "standalone") {
    validateLocationDetails(schoolLocation, ["schoolLocation"], context);
    return;
  }

  if (branches.length === 0) {
    context.addIssue({
      code: "custom",
      path: ["schoolType"],
      message: "Add at least one branch before continuing.",
    });
    return;
  }

  branches.forEach((branch, index) => {
    if (!branch.name) {
      context.addIssue({
        code: "custom",
        path: ["branches", index, "name"],
        message: "Branch name is required",
      });
    }
    validateLocationDetails(branch, ["branches", index], context);
  });
}

export const schoolContactSchema = z.object({
  officialPhone: z
    .string()
    .trim()
    .min(9, "Official phone number is required")
    .regex(phonePattern, "Enter a valid phone number"),
  schoolEmail: z
    .string()
    .trim()
    .min(1, "School email is required")
    .email("Enter a valid email address"),
  ownerPassword: z
    .string()
    .min(10, "Use at least 10 characters for your admin account password")
    .max(128, "Password must be 128 characters or fewer")
    .regex(/[^A-Za-z0-9\s]/, "Include at least one symbol in your password"),
  confirmOwnerPassword: z
    .string()
    .min(1, "Confirm your admin account password"),
  website: z
    .string()
    .trim()
    .optional()
    .or(z.literal(""))
    .refine(
      (value) => !value || /^https?:\/\/[^\s/$.?#].[^\s]*$/i.test(value),
      "Enter a valid URL including http:// or https://",
    ),
  headOfficeAddress: z.string().optional(),
});

function validateAccountPassword(values, context) {
  if (values.ownerPassword !== values.confirmOwnerPassword) {
    context.addIssue({
      code: "custom",
      path: ["confirmOwnerPassword"],
      message: "Passwords do not match",
    });
  }
}

const ownershipEntrySchema = z.object({
  ownershipType: z
    .string()
    .trim()
    .min(1, "Select an ownership type")
    .refine(
      (value) => value === "public" || value === "private",
      "Choose Public or Private",
    ),
  schoolAdminName: z.string().trim().min(2, "School admin name is required"),
  schoolAdminEmail: z
    .string()
    .trim()
    .min(1, "School admin email is required")
    .email("Enter a valid email address"),
  schoolAdminMobile: z
    .string()
    .trim()
    .min(1, "School admin mobile is required")
    .regex(phonePattern, "Enter a valid mobile number"),
  alternativeMobile: z
    .string()
    .trim()
    .optional()
    .or(z.literal(""))
    .refine(
      (value) => !value || phonePattern.test(value),
      "Enter a valid mobile number",
    ),
});

export const schoolOwnershipSchema = z.object({
  ownerships: z
    .array(ownershipEntrySchema)
    .min(1, "Add at least one ownership entry"),
});

export const reviewSchema = z.object({
  confirmedAccurate: z
    .boolean()
    .refine(
      (value) => value === true,
      "Please confirm that the information is accurate",
    ),
});

export const onboardingSchema = schoolInformationSchema
  .merge(schoolLocationSchema)
  .merge(schoolContactSchema)
  .merge(schoolOwnershipSchema)
  .merge(reviewSchema)
  .superRefine((values, context) => {
    validateSchoolLocations(values, context);
    validateAccountPassword(values, context);
  });

export const schoolProfileSchema = schoolInformationSchema
  .pick({
    schoolSlug: true,
    schoolMotto: true,
    visionStatement: true,
    missionStatement: true,
    schoolType: true,
  })
  .extend({
    schoolLocation: locationDetailsSchema,
    branches: z.array(
      branchSchema.extend({
        id: z.string().uuid().optional(),
        branchAdminEmail: z
          .string()
          .trim()
          .email("Enter a valid email address")
          .or(z.literal("")),
        branchAdminMobile: z
          .string()
          .trim()
          .regex(phonePattern, "Enter a valid mobile number")
          .or(z.literal("")),
        branchAdminAlternativeMobile: z
          .string()
          .trim()
          .optional()
          .or(z.literal(""))
          .refine(
            (value) => !value || phonePattern.test(value),
            "Enter a valid mobile number",
          ),
      }),
    ),
    officialPhone: schoolContactSchema.shape.officialPhone,
    schoolEmail: schoolContactSchema.shape.schoolEmail,
    website: schoolContactSchema.shape.website,
    headOfficeAddress: schoolContactSchema.shape.headOfficeAddress,
    ownerships: schoolOwnershipSchema.shape.ownerships.element
      .extend({
        id: z.string().uuid().optional(),
      })
      .array(),
  })
  .superRefine(validateSchoolLocations);

export const STEP_SCHEMAS = [
  schoolInformationSchema.passthrough(),
  schoolInformationSchema
    .merge(schoolLocationSchema)
    .passthrough()
    .superRefine(validateSchoolLocations),
  schoolInformationSchema
    .merge(schoolLocationSchema)
    .passthrough()
    .superRefine(validateSchoolLocations),
  schoolInformationSchema
    .merge(schoolLocationSchema)
    .merge(schoolContactSchema)
    .merge(schoolOwnershipSchema)
    .passthrough()
    .superRefine(validateAccountPassword),
  onboardingSchema,
];

export const defaultOnboardingValues = {
  schoolName: "",
  schoolSlug: "",
  schoolNemisNo: "",
  schoolKraPin: "",
  schoolMotto: "",
  visionStatement: "",
  missionStatement: "",
  schoolType: "standalone",
  schoolLocation: {
    county: "",
    subCounty: "",
    ward: "",
    area: "",
    latitude: "",
    longitude: "",
    nearestLandmark: "",
  },
  branches: [],
  officialPhone: "",
  schoolEmail: "",
  ownerPassword: "",
  confirmOwnerPassword: "",
  website: "",
  headOfficeAddress: "",
  ownerships: [
    {
      ownershipType: "",
      schoolAdminName: "",
      schoolAdminEmail: "",
      schoolAdminMobile: "",
      alternativeMobile: "",
    },
  ],
  confirmedAccurate: false,
};

export const STEP_FIELDS = {
  0: [
    "schoolName",
    "schoolSlug",
    "schoolNemisNo",
    "schoolKraPin",
    "schoolMotto",
    "visionStatement",
    "missionStatement",
    "schoolType",
  ],
  1: ["schoolType", "schoolLocation", "branches"],
  2: [],
  3: [
    "officialPhone",
    "schoolEmail",
    "ownerPassword",
    "confirmOwnerPassword",
    "website",
    "headOfficeAddress",
    "ownerships",
  ],
  4: ["confirmedAccurate"],
};
