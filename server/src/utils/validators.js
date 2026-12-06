import { z } from "zod";
import {
  VALID_CATEGORIES,
  VALID_WORK_MODELS,
  VALID_EXPERIENCE_LEVELS,
  PREFERENCE_WORK_MODELS,
  PREFERENCE_EXPERIENCE_LEVELS,
} from "./job-filter-values.js";
export {
  VALID_CATEGORIES,
  VALID_WORK_MODELS,
  VALID_EXPERIENCE_LEVELS,
  PREFERENCE_WORK_MODELS,
  PREFERENCE_EXPERIENCE_LEVELS,
} from "./job-filter-values.js";

// ─── Shared enum values ───────────────────────────────────────────────────────

export const VALID_ALERT_TIMINGS = ["Morning", "Evening", "Night"];

// ─── Helpers ──────────────────────────────────────────────────────────────────

/** Validates a 24-char hex MongoDB ObjectId string */
const objectId = (fieldName = "ID") =>
  z.string().regex(/^[a-f\d]{24}$/i, `Invalid ${fieldName} format`);

/** Comma-separated enum query param — unknown values yield 400 */
const commaSeparatedEnum = (validValues, fieldName) =>
  z
    .string()
    .optional()
    .refine(
      (val) => {
        if (!val) return true;
        return val
          .split(",")
          .map((v) => v.trim())
          .every((v) => validValues.includes(v));
      },
      { message: `${fieldName} must be one of: ${validValues.join(", ")}` }
    );

// ─── Auth Schemas ─────────────────────────────────────────────────────────────

export const subscribeSchema = z.object({
  body: z.object({
    email: z.string().email("Invalid email address"),
    ipAddress: z.string().optional().nullable(),
    latlong: z.string().optional().nullable(),
    country: z.string().optional().nullable(),
  }),
});

export const verifyOtpSchema = z.object({
  body: z.object({
    email: z.string().email("Invalid email address"),
    code: z.string().min(1, "Verification code is required"),
  }),
});

export const resendOtpSchema = z.object({
  body: z.object({
    email: z.string().email("Invalid email address"),
  }),
});

export const setPasswordSchema = z.object({
  body: z.object({
    email: z.string().email("Invalid email address"),
    password: z.string().min(8, "Password must be at least 8 characters"),
    skipJobAlerts: z.boolean().optional().default(false),
  }),
});

export const loginSchema = z.object({
  body: z.object({
    email: z.string().email("Invalid email address"),
    password: z.string().min(1, "Password is required"),
  }),
});

export const refreshSchema = z.object({
  body: z.object({
    refreshToken: z.string().min(1, "Refresh token is required"),
  }),
});

export const forgotPasswordSchema = z.object({
  body: z.object({
    email: z.string().email("Invalid email address"),
  }),
});

export const resetPasswordSchema = z.object({
  body: z.object({
    email: z.string().email("Invalid email address"),
    code: z.string().min(1, "Reset code is required"),
    password: z.string().min(8, "Password must be at least 8 characters"),
  }),
});

// ─── User Schemas ─────────────────────────────────────────────────────────────

export const getPreferencesSchema = z.object({
  params: z.object({
    id: objectId("User ID"),
  }),
});

export const savePreferencesSchema = z.object({
  params: z.object({
    id: objectId("User ID"),
  }),
  body: z.object({
    categories: z.array(z.enum(VALID_CATEGORIES)).optional().default([]),
    workModel: z.array(z.enum(PREFERENCE_WORK_MODELS)).optional().default([]),
    experienceLevels: z.array(z.enum(PREFERENCE_EXPERIENCE_LEVELS)).optional().default([]),
    alertTiming: z.enum(VALID_ALERT_TIMINGS).optional().nullable(),
  }),
});

export const getSavedJobsSchema = getPreferencesSchema;

export const saveJobSchema = z.object({
  params: z.object({ id: objectId("User ID") }),
  body: z.object({ jobId: objectId("Job ID") }),
});

export const removeSavedJobSchema = z.object({
  params: z.object({
    id: objectId("User ID"),
    jobId: objectId("Job ID"),
  }),
});

// ─── Job Schemas ──────────────────────────────────────────────────────────────

export const getJobsSchema = z.object({
  query: z.object({
    page: z.string().optional().refine(
      (val) => !val || !isNaN(parseInt(val, 10)),
      "Page must be a number"
    ),
    limit: z.string().optional().refine(
      (val) => !val || !isNaN(parseInt(val, 10)),
      "Limit must be a number"
    ),
    category: commaSeparatedEnum(VALID_CATEGORIES, "category"),
    experience_level: commaSeparatedEnum(VALID_EXPERIENCE_LEVELS, "experience_level"),
    job_type: commaSeparatedEnum(VALID_WORK_MODELS, "job_type"),
    company: z.string().optional(),
    salary_min: z.string().optional().refine(
      (val) => !val || !isNaN(parseInt(val, 10)),
      "salary_min must be a number"
    ),
    salary_max: z.string().optional().refine(
      (val) => !val || !isNaN(parseInt(val, 10)),
      "salary_max must be a number"
    ),
    sort: z.enum(["recent", "salary_high"]).optional(),
    q: z.string().optional(),
    location: z.string().optional(),
  }),
});

export const getJobByIdSchema = z.object({
  params: z.object({ id: objectId("Job ID") }),
});

export const locationSuggestionsSchema = z.object({
  query: z.object({ q: z.string().optional() }),
});

// Legacy aliases (for old email router usage)
export const subscribeEmailSchema = subscribeSchema;
export const unsubscribeEmailSchema = z.object({
  query: z.object({ id: objectId("ID") }),
});
export const verifyCodeSchema = verifyOtpSchema;

// ─── Tracker Schemas ─────────────────────────────────────────────────────────

export const VALID_TRACKER_STATUSES = [
  "PENDING_CONFIRMATION",
  "APPLIED",
  "INTERVIEWING",
  "OFFER",
  "REJECTED"
];

export const getTrackedJobsSchema = z.object({
  params: z.object({
    id: objectId("User ID"),
  }),
  query: z.object({
    page: z.string().optional().refine(
      (val) => !val || !isNaN(parseInt(val, 10)),
      "Page must be a number"
    ),
    limit: z.string().optional().refine(
      (val) => !val || !isNaN(parseInt(val, 10)),
      "Limit must be a number"
    ).default("10"),
    status: commaSeparatedEnum(VALID_TRACKER_STATUSES, "status"),
    q: z.string().optional(),
    company: z.string().optional(),
    sort: z.enum(["updatedAt_desc", "updatedAt_asc", "createdAt_desc", "createdAt_asc"]).optional(),
  }),
});

export const addTrackedJobSchema = z.object({
  params: z.object({ id: objectId("User ID") }),
  body: z.discriminatedUnion("type", [
    z.object({
      type: z.literal("INTERNAL"),
      jobId: z.string().min(1, "Job ID is required"),
      status: z.enum(VALID_TRACKER_STATUSES).optional().default("PENDING_CONFIRMATION"),
      notes: z.string().optional(),
    }),
    z.object({
      type: z.literal("EXTERNAL"),
      url: z.string().url("Must be a valid URL"),
      title: z.string().min(1, "Title is required"),
      company: z.string().min(1, "Company is required"),
      deadline: z.string().nullable().optional(),
      applicationTime: z.string().optional(), // ISO date string
      cvLink: z.string().url("Must be a valid URL").optional(),
      platform: z.string().min(1, "Platform is required"),
      status: z.enum(VALID_TRACKER_STATUSES).optional().default("PENDING_CONFIRMATION"),
      notes: z.string().optional(),
    }),
  ]),
});

export const updateTrackedJobSchema = z.object({
  params: z.object({
    id: objectId("User ID"),
    jobId: objectId("Job ID"), // Actually this could be tracking document ID, but we'll use tracking doc _id
  }),
  body: z.object({
    status: z.enum(VALID_TRACKER_STATUSES).optional(),
    notes: z.string().optional(),
  }),
});

export const deleteTrackedJobSchema = z.object({
  params: z.object({
    id: objectId("User ID"),
    jobId: objectId("Job ID"), 
  }),
});


export const trackerSuggestionsSchema = z.object({
  params: z.object({
    id: objectId("User ID"),
  }),
  query: z.object({
    field: z.enum(["title", "company"]),
    q: z.string().optional(),
  }),
});
