export const VALID_CATEGORIES = [
  "web", "ai/ml", "data science", "devops", "mobile", "security", "design", "PM", "other",
];

export const VALID_WORK_MODELS = ["Remote", "Onsite", "Hybrid", "Not Specified"];

export const PREFERENCE_WORK_MODELS = VALID_WORK_MODELS.filter(
  (model) => model !== "Not Specified"
);

export const VALID_EXPERIENCE_LEVELS = [
  "Junior", "Mid", "Senior", "Lead", "Staff / Architect", "Principal / Director", "Not Specified",
];

export const PREFERENCE_EXPERIENCE_LEVELS = VALID_EXPERIENCE_LEVELS.filter(
  (level) => level !== "Not Specified"
);
