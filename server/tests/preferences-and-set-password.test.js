import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { ObjectId } from "mongodb";
import {
  setPasswordSchema,
  savePreferencesSchema,
  VALID_EXPERIENCE_LEVELS,
  PREFERENCE_EXPERIENCE_LEVELS,
  PREFERENCE_WORK_MODELS,
} from "../src/utils/validators.js";
import { DEFAULT_PREFERENCES } from "../src/controller/auth-controller/shared.js";
import {
  buildUserExperienceMigrationFilter,
  migrateUserExperiencePreferences,
} from "../scripts/migration/migrate-user-experience-preferences.js";

process.env.JWT_SECRET =
  process.env.JWT_SECRET || "test_jwt_secret_32_characters_long_12345";
process.env.JWT_REFRESH_SECRET =
  process.env.JWT_REFRESH_SECRET || "test_refresh_secret_32_characters_long_12345";

let mockUser = null;
let lastUserUpdate = null;
let lastUserUpdateMany = null;
let lastCountFilter = null;
let mockCountResult = 0;
let lastJobFindFilter = null;
let lastUserFindFilter = null;

const mockUsersCollection = {
  findOne: async (filter) => {
    if (!mockUser) return null;
    if (filter.email && mockUser.email === filter.email) return mockUser;
    if (filter._id && mockUser._id?.toString() === filter._id.toString()) {
      return mockUser;
    }
    return null;
  },
  updateOne: async (filter, update) => {
    lastUserUpdate = { filter, update };
    if (!mockUser) return { matchedCount: 0 };
    return { matchedCount: 1 };
  },
  countDocuments: async (filter) => {
    lastCountFilter = filter;
    return mockCountResult;
  },
  updateMany: async (filter, update) => {
    lastUserUpdateMany = { filter, update };
    return { modifiedCount: mockCountResult };
  },
  find: (filter) => {
    lastUserFindFilter = filter;
    return {
      toArray: async () => [],
    };
  },
};

const mockJobsCollection = {
  find: (filter) => {
    lastJobFindFilter = filter;
    return {
      sort: () => ({
        toArray: async () => [],
      }),
    };
  },
};

globalThis._mongoClientPromise = Promise.resolve({
  db: () => ({
    collection: (name) =>
      name === "jobs" ? mockJobsCollection : mockUsersCollection,
  }),
});

const { setPassword } = await import(
  "../src/controller/auth-controller/set-password.js"
);
const { savePreferences } = await import(
  "../src/controller/user-controller.js"
);
const { getUsers, getMatchingJobs } = await import(
  "../services/alert-service/jobAlert.js"
);

function createMockReqRes({ body = {}, params = {} } = {}) {
  const req = { body, params };
  let statusCode = 200;
  let jsonResponse = null;

  const res = {
    status(code) {
      statusCode = code;
      return this;
    },
    json(data) {
      jsonResponse = data;
      return this;
    },
    getStatusCode: () => statusCode,
    getJsonResponse: () => jsonResponse,
  };

  return { req, res };
}

describe("Experience level schema & preferences validation", () => {
  test("PREFERENCE_EXPERIENCE_LEVELS and DEFAULT_PREFERENCES include the 6 selectable tiers without 'Not Specified'", () => {
    const expectedAllLevels = [
      "Junior",
      "Mid",
      "Senior",
      "Lead",
      "Staff / Architect",
      "Principal / Director",
      "Not Specified",
    ];
    const expectedPrefLevels = [
      "Junior",
      "Mid",
      "Senior",
      "Lead",
      "Staff / Architect",
      "Principal / Director",
    ];
    assert.deepEqual(VALID_EXPERIENCE_LEVELS, expectedAllLevels);
    assert.deepEqual(PREFERENCE_EXPERIENCE_LEVELS, expectedPrefLevels);
    assert.deepEqual(DEFAULT_PREFERENCES.experienceLevels, expectedPrefLevels);
    assert.deepEqual(PREFERENCE_WORK_MODELS, ["Remote", "Onsite", "Hybrid"]);
  });

  test("savePreferencesSchema accepts all 6 selectable experience levels", () => {
    const valid = savePreferencesSchema.safeParse({
      params: { id: "507f1f77bcf86cd799439011" },
      body: {
        categories: ["web", "ai/ml"],
        workModel: ["Remote", "Hybrid"],
        experienceLevels: [
          "Junior",
          "Mid",
          "Senior",
          "Lead",
          "Staff / Architect",
          "Principal / Director",
        ],
        alertTiming: "Morning",
      },
    });
    assert.strictEqual(valid.success, true);
  });

  test("savePreferencesSchema rejects 'Not Specified' and invalid experience levels", () => {
    const withNotSpecified = savePreferencesSchema.safeParse({
      params: { id: "507f1f77bcf86cd799439011" },
      body: {
        categories: ["web"],
        workModel: ["Remote"],
        experienceLevels: ["Not Specified"],
        alertTiming: "Morning",
      },
    });
    assert.strictEqual(withNotSpecified.success, false);

    const invalid = savePreferencesSchema.safeParse({
      params: { id: "507f1f77bcf86cd799439011" },
      body: {
        categories: ["web"],
        workModel: ["Remote"],
        experienceLevels: ["Intern"],
        alertTiming: "Morning",
      },
    });
    assert.strictEqual(invalid.success, false);
  });

  test("savePreferences controller stores experienceLevels and clears unsubscribe_at", async () => {
    const userId = "507f1f77bcf86cd799439011";
    mockUser = { _id: new ObjectId(userId), email: "user@example.com" };
    lastUserUpdate = null;

    const { req, res } = createMockReqRes({
      params: { id: userId },
      body: {
        categories: ["web", "devops"],
        workModel: ["Remote"],
        experienceLevels: ["Lead", "Staff / Architect"],
        alertTiming: "Evening",
      },
    });

    await savePreferences(req, res);

    assert.strictEqual(res.getStatusCode(), 200);
    const json = res.getJsonResponse();
    assert.strictEqual(json.status, 1);
    assert.deepEqual(json.data.experienceLevels, ["Lead", "Staff / Architect"]);
    assert.deepEqual(
      lastUserUpdate.update.$set.preferences.experienceLevels,
      ["Lead", "Staff / Architect"]
    );
    assert.deepEqual(lastUserUpdate.update.$unset, { unsubscribe_at: "" });
  });

  test("savePreferences controller returns 400 for 'Not Specified' or invalid experienceLevels", async () => {
    const userId = "507f1f77bcf86cd799439011";
    const { req, res } = createMockReqRes({
      params: { id: userId },
      body: {
        categories: ["web"],
        workModel: ["Remote"],
        experienceLevels: ["Not Specified"],
        alertTiming: "Morning",
      },
    });

    await savePreferences(req, res);

    assert.strictEqual(res.getStatusCode(), 400);
    assert.strictEqual(res.getJsonResponse().status, 0);
    assert.match(res.getJsonResponse().message, /Invalid experience levels/);
  });
});

describe("setPassword skipJobAlerts option", () => {
  test("setPasswordSchema defaults skipJobAlerts to false and accepts true", () => {
    const defaulted = setPasswordSchema.safeParse({
      body: { email: "test@example.com", password: "password123" },
    });
    assert.strictEqual(defaulted.success, true);
    assert.strictEqual(defaulted.data.body.skipJobAlerts, false);

    const skipped = setPasswordSchema.safeParse({
      body: {
        email: "test@example.com",
        password: "password123",
        skipJobAlerts: true,
      },
    });
    assert.strictEqual(skipped.success, true);
    assert.strictEqual(skipped.data.body.skipJobAlerts, true);
  });

  test("setPassword keeps subscription active when skipJobAlerts is false", async () => {
    mockUser = {
      _id: new ObjectId("507f1f77bcf86cd799439011"),
      email: "sub@example.com",
      verified: true,
      passwordHash: "",
    };
    lastUserUpdate = null;

    const { req, res } = createMockReqRes({
      body: {
        email: "sub@example.com",
        password: "securePassword123",
        skipJobAlerts: false,
      },
    });

    await setPassword(req, res);

    assert.strictEqual(res.getStatusCode(), 200);
    const json = res.getJsonResponse();
    assert.strictEqual(json.status, 1);
    assert.strictEqual(json.data.isSubscribed, true);
    assert.strictEqual(lastUserUpdate.update.$set.unsubscribe_at, undefined);
    assert.deepEqual(lastUserUpdate.update.$unset, { unsubscribe_at: "" });
  });

  test("setPassword marks user unsubscribed when skipJobAlerts is true", async () => {
    mockUser = {
      _id: new ObjectId("507f1f77bcf86cd799439012"),
      email: "nosub@example.com",
      verified: true,
      passwordHash: "",
    };
    lastUserUpdate = null;

    const { req, res } = createMockReqRes({
      body: {
        email: "nosub@example.com",
        password: "securePassword123",
        skipJobAlerts: true,
      },
    });

    await setPassword(req, res);

    assert.strictEqual(res.getStatusCode(), 200);
    const json = res.getJsonResponse();
    assert.strictEqual(json.status, 1);
    assert.strictEqual(json.data.isSubscribed, false);
    assert.strictEqual(lastUserUpdate.update.$set["preferences.categories"], null);
    assert.strictEqual(lastUserUpdate.update.$set["preferences.workModel"], null);
    assert.strictEqual(
      lastUserUpdate.update.$set["preferences.experienceLevels"],
      null
    );
    assert.strictEqual(lastUserUpdate.update.$set["preferences.alertTiming"], null);
    assert.ok(lastUserUpdate.update.$set.unsubscribe_at);
  });
});

describe("jobAlert filtering with implicit 'Not Specified' matching", () => {
  test("getUsers excludes users with unsubscribe_at", async () => {
    const db = (await globalThis._mongoClientPromise).db();
    await getUsers(db, "Morning");
    assert.strictEqual(lastUserFindFilter.verified, true);
    assert.strictEqual(lastUserFindFilter["preferences.alertTiming"], "Morning");
    assert.strictEqual(lastUserFindFilter.unsubscribe_at, null);
  });

  test("getMatchingJobs automatically includes 'Not Specified' for job_type and experience.level", async () => {
    const db = (await globalThis._mongoClientPromise).db();
    lastJobFindFilter = null;

    await getMatchingJobs(db, {
      preferences: {
        categories: ["web"],
        workModel: ["Remote"],
        experienceLevels: ["Senior", "Lead"],
      },
    });

    assert.deepEqual(lastJobFindFilter.job_type, {
      $in: ["Remote", "Not Specified"],
    });
    assert.deepEqual(lastJobFindFilter["experience.level"], {
      $in: ["Senior", "Lead", "Not Specified"],
    });
  });

  test("getMatchingJobs omits experience.level filter when experienceLevels is empty or missing", async () => {
    const db = (await globalThis._mongoClientPromise).db();
    lastJobFindFilter = null;

    await getMatchingJobs(db, {
      preferences: {
        categories: ["web"],
        workModel: ["Remote"],
      },
    });

    assert.strictEqual(lastJobFindFilter["experience.level"], undefined);
  });

  test("getMatchingJobs returns empty array without querying DB when categories or workModel are empty", async () => {
    const db = (await globalThis._mongoClientPromise).db();
    lastJobFindFilter = null;

    const jobs = await getMatchingJobs(db, {
      preferences: {
        categories: [],
        workModel: ["Remote"],
        experienceLevels: ["Junior"],
      },
    });

    assert.deepEqual(jobs, []);
    assert.strictEqual(lastJobFindFilter, null);
  });
});

describe("migrateUserExperiencePreferences script", () => {
  test("dry run counts matching active users without writing updates", async () => {
    const db = (await globalThis._mongoClientPromise).db();
    mockCountResult = 5;
    lastCountFilter = null;
    lastUserUpdateMany = null;

    const result = await migrateUserExperiencePreferences(db, { dryRun: true });

    assert.deepEqual(lastCountFilter, buildUserExperienceMigrationFilter());
    assert.strictEqual(result.matchedCount, 5);
    assert.strictEqual(result.modifiedCount, 0);
    assert.strictEqual(lastUserUpdateMany, null);
  });

  test("applies all 6 preference experience levels to active users missing experienceLevels", async () => {
    const db = (await globalThis._mongoClientPromise).db();
    mockCountResult = 3;
    lastUserUpdateMany = null;

    const result = await migrateUserExperiencePreferences(db);

    assert.strictEqual(result.matchedCount, 3);
    assert.strictEqual(result.modifiedCount, 3);
    assert.deepEqual(lastUserUpdateMany.filter, buildUserExperienceMigrationFilter());
    assert.deepEqual(
      lastUserUpdateMany.update.$set["preferences.experienceLevels"],
      PREFERENCE_EXPERIENCE_LEVELS
    );
    assert.ok(lastUserUpdateMany.update.$set.updatedAt);
  });
});
