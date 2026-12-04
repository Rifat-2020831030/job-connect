import dotenv from "dotenv";
import { MongoClient } from "mongodb";
import path from "path";
import { fileURLToPath } from "url";
import { PREFERENCE_EXPERIENCE_LEVELS } from "../../src/utils/job-filter-values.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.join(__dirname, "../../.env") });

const DB_URI = process.env.db_uri;
const DB_NAME = process.env.MONGO_DATABASE || "job-collection";

/**
 * Filter matching active/subscribed user records that lack experienceLevels.
 * Skips unsubscribed accounts (where unsubscribe_at is set or categories are null)
 * so opted-out users are never accidentally re-subscribed or populated.
 */
export function buildUserExperienceMigrationFilter() {
  return {
    $and: [
      { $or: [{ unsubscribe_at: null }, { unsubscribe_at: { $exists: false } }, { unsubscribe_at: "" }] },
      {
        $or: [
          { "preferences.experienceLevels": { $exists: false } },
          { "preferences.experienceLevels": null },
        ],
      },
    ],
    "preferences.categories": { $type: "array" },
  };
}

export async function migrateUserExperiencePreferences(db, { dryRun = false } = {}) {
  const usersCol = db.collection("users");
  const filter = buildUserExperienceMigrationFilter();
  const matchedCount = await usersCol.countDocuments(filter);

  if (dryRun || matchedCount === 0) {
    return { matchedCount, modifiedCount: 0, dryRun };
  }

  const now = new Date().toISOString();
  const result = await usersCol.updateMany(filter, {
    $set: {
      "preferences.experienceLevels": [...PREFERENCE_EXPERIENCE_LEVELS],
      updatedAt: now,
    },
  });

  return {
    matchedCount,
    modifiedCount: result.modifiedCount ?? 0,
    dryRun: false,
  };
}

async function run() {
  if (!DB_URI) {
    console.error("db_uri is not set in environment variables.");
    process.exit(1);
  }

  const dryRun = process.argv.includes("--dry-run");
  const client = new MongoClient(DB_URI);

  try {
    await client.connect();
    console.log("Connected to MongoDB");
    const db = client.db(DB_NAME);

    const summary = await migrateUserExperiencePreferences(db, { dryRun });
    if (dryRun) {
      console.log(`[DRY RUN] Would update ${summary.matchedCount} user(s) with default experienceLevels:`, PREFERENCE_EXPERIENCE_LEVELS);
    } else {
      console.log(`Migration complete. Matched=${summary.matchedCount}, Modified=${summary.modifiedCount}.`);
    }
  } catch (error) {
    console.error("Migration failed:", error);
    process.exitCode = 1;
  } finally {
    await client.close();
  }
}

const isDirectRun =
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isDirectRun) {
  run();
}
