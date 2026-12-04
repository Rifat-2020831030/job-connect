import { ObjectId } from "mongodb";
import { getDB } from "../db/database.js";
import { logger } from "../utils/logger.js";
import {
  VALID_CATEGORIES,
  VALID_EXPERIENCE_LEVELS,
  VALID_WORK_MODELS,
} from "../utils/job-filter-values.js";
import { VALID_ALERT_TIMINGS } from "../utils/validators.js";

const PREFERENCE_WORK_MODELS = VALID_WORK_MODELS.filter((model) => model !== "Not Specified");

// ─── GET /api/users/:id/preferences ─────────────────────────────────────────
export const getPreferences = async (req, res) => {
  try {
    const db = await getDB();
    const { id } = req.params;

    if (!ObjectId.isValid(id)) {
      return res.status(400).json({ status: 0, message: "Invalid user ID" });
    }

    const user = await db
      .collection("users")
      .findOne({ _id: new ObjectId(id) }, { projection: { preferences: 1, unsubscribe_at: 1 } });

    if (!user) {
      return res.status(404).json({ status: 0, message: "User not found" });
    }

    return res.status(200).json({ status: 1, data: { ...user.preferences, unsubscribe_at: user.unsubscribe_at } });
  } catch (error) {
    logger.error({ error }, "getPreferences error");
    return res.status(500).json({ status: 0, message: "Internal Server Error" });
  }
};

// ─── POST /api/users/:id/preferences ────────────────────────────────────────
export const savePreferences = async (req, res) => {
  try {
    const db = await getDB();
    const { id } = req.params;
    const { categories = [], workModel = [], experienceLevels = [], alertTiming } = req.body;

    if (!ObjectId.isValid(id)) {
      return res.status(400).json({ status: 0, message: "Invalid user ID" });
    }

    // Validate
    const invalidCats = categories.filter((c) => !VALID_CATEGORIES.includes(c));
    if (invalidCats.length) {
      return res.status(400).json({ status: 0, message: `Invalid categories: ${invalidCats.join(", ")}` });
    }
    const invalidModels = workModel.filter((m) => !PREFERENCE_WORK_MODELS.includes(m));
    if (invalidModels.length) {
      return res.status(400).json({ status: 0, message: `Invalid work models: ${invalidModels.join(", ")}` });
    }
    const invalidExpLevels = experienceLevels.filter((level) => !VALID_EXPERIENCE_LEVELS.includes(level));
    if (invalidExpLevels.length) {
      return res.status(400).json({ status: 0, message: `Invalid experience levels: ${invalidExpLevels.join(", ")}` });
    }
    if (alertTiming && !VALID_ALERT_TIMINGS.includes(alertTiming)) {
      return res.status(400).json({ status: 0, message: `Invalid alertTiming. Must be one of: ${VALID_ALERT_TIMINGS.join(", ")}` });
    }

    const preferences = {
      categories,
      workModel,
      experienceLevels,
      alertTiming: alertTiming || "Morning",
    };

    const result = await db.collection("users").updateOne(
      { _id: new ObjectId(id) },
      { 
        $set: { preferences, updatedAt: new Date().toISOString() },
        $unset: { unsubscribe_at: "" }
      }
    );

    if (result.matchedCount === 0) {
      return res.status(404).json({ status: 0, message: "User not found" });
    }

    return res.status(200).json({ status: 1, message: "Preferences saved", data: preferences });
  } catch (error) {
    logger.error({ error }, "savePreferences error");
    return res.status(500).json({ status: 0, message: "Internal Server Error" });
  }
};

// ─── GET /api/users/:id/saved-jobs ──────────────────────────────────────────
export const getSavedJobs = async (req, res) => {
  try {
    const db = await getDB();
    const { id } = req.params;

    if (!ObjectId.isValid(id)) {
      return res.status(400).json({ status: 0, message: "Invalid user ID" });
    }

    const user = await db
      .collection("users")
      .findOne({ _id: new ObjectId(id) }, { projection: { savedJobs: 1 } });

    if (!user) {
      return res.status(404).json({ status: 0, message: "User not found" });
    }

    const savedJobIds = (user.savedJobs || []).map((id) => new ObjectId(id));

    const jobs = savedJobIds.length
      ? await db
          .collection("jobs")
          .find(
            { _id: { $in: savedJobIds } },
            {
              projection: {
                title: 1, company: 1, logo: 1, location: 1, salary: 1,
                salary_min: 1, salary_max: 1, experience: 1,
                job_type: 1, skills: 1, deadline: 1, category: 1,
              },
            }
          )
          .toArray()
      : [];

    return res.status(200).json({ status: 1, data: jobs });
  } catch (error) {
    logger.error({ error }, "getSavedJobs error");
    return res.status(500).json({ status: 0, message: "Internal Server Error" });
  }
};

// ─── POST /api/users/:id/saved-jobs ─────────────────────────────────────────
export const saveJob = async (req, res) => {
  try {
    const db = await getDB();
    const { id } = req.params;
    const { jobId } = req.body;

    if (!ObjectId.isValid(id) || !ObjectId.isValid(jobId)) {
      return res.status(400).json({ status: 0, message: "Invalid user ID or job ID" });
    }

    // Verify job exists
    const job = await db.collection("jobs").findOne({ _id: new ObjectId(jobId) }, { projection: { _id: 1 } });
    if (!job) {
      return res.status(404).json({ status: 0, message: "Job not found" });
    }

    const user = await db
      .collection("users")
      .findOne({ _id: new ObjectId(id) }, { projection: { savedJobs: 1 } });

    if (!user) {
      return res.status(404).json({ status: 0, message: "User not found" });
    }

    const alreadySaved = (user.savedJobs || []).some((j) => j.toString() === jobId);
    if (alreadySaved) {
      return res.status(409).json({ status: 0, message: "Job already saved" });
    }

    await db.collection("users").updateOne(
      { _id: new ObjectId(id) },
      {
        $push: { savedJobs: new ObjectId(jobId) },
        $set: { updatedAt: new Date().toISOString() },
      }
    );

    const updated = await db
      .collection("users")
      .findOne({ _id: new ObjectId(id) }, { projection: { savedJobs: 1 } });

    return res.status(200).json({
      status: 1,
      message: "Job saved",
      data: { savedJobs: updated.savedJobs.map((j) => j.toString()) },
    });
  } catch (error) {
    logger.error({ error }, "saveJob error");
    return res.status(500).json({ status: 0, message: "Internal Server Error" });
  }
};

// ─── DELETE /api/users/:id/saved-jobs/:jobId ─────────────────────────────────
export const removeSavedJob = async (req, res) => {
  try {
    const db = await getDB();
    const { id, jobId } = req.params;

    if (!ObjectId.isValid(id) || !ObjectId.isValid(jobId)) {
      return res.status(400).json({ status: 0, message: "Invalid user ID or job ID" });
    }

    const user = await db
      .collection("users")
      .findOne({ _id: new ObjectId(id) }, { projection: { savedJobs: 1 } });

    if (!user) {
      return res.status(404).json({ status: 0, message: "User not found" });
    }

    const wasSaved = (user.savedJobs || []).some((j) => j.toString() === jobId);
    if (!wasSaved) {
      return res.status(404).json({ status: 0, message: "Job not in saved list" });
    }

    await db.collection("users").updateOne(
      { _id: new ObjectId(id) },
      {
        $pull: { savedJobs: new ObjectId(jobId) },
        $set: { updatedAt: new Date().toISOString() },
      }
    );

    return res.status(200).json({ status: 1, message: "Job removed from saved list" });
  } catch (error) {
    logger.error({ error }, "removeSavedJob error");
    return res.status(500).json({ status: 0, message: "Internal Server Error" });
  }
};
