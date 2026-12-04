# ADR 0002: Implicit "Not Specified" Matching for Job Alert Preferences

* **Status:** Accepted
* **Date:** 2026-12-05
* **Area:** Job Alerts & User Preferences (`server`, `client_v2`)
* **Technical Context:** Express 5, MongoDB Driver 7, Next.js 16 (App Router)

---

## 1. Context and Problem Statement

Scraped and AI-extracted job postings frequently contain `"Not Specified"` for structured metadata fields when the original job post omits details — specifically:
* `job_type` (`Remote`, `Onsite`, `Hybrid`, **`Not Specified`**)
* `experience.level` (`Junior`, `Mid`, `Senior`, `Lead`, `Staff / Architect`, `Principal / Director`, **`Not Specified`**)

Previously:
1. `Work Model` preferences excluded `"Not Specified"` (`PREFERENCE_WORK_MODELS`), so `jobAlert.js` querying `job_type: { $in: user.preferences.workModel }` silently skipped all jobs whose work model was `"Not Specified"`.
2. Exposing `"Not Specified"` as an explicit toggle on the Preferences UI forces users to know internal schema placeholders or risk missing relevant postings that omit work-model/experience fields.

---

## 2. Decision Drivers

* **No Silent False Negatives in Job Alerts**: Users should not miss relevant jobs simply because a company forgot to state whether a role is remote/onsite or forgot to mention years of experience.
* **Clean Preference UX**: The Preferences page should only present meaningful, intentional choices (`Remote`/`Onsite`/`Hybrid` and the 6 seniority tiers `Junior` through `Principal / Director`).
* **Consistent Behavior Across Preference Fields**: Any preference dimension whose underlying job field supports `"Not Specified"` should behave uniformly.
* **Preserve Explicit Filtering on `/jobs`**: Manual search/filtering on the jobs page still surfaces `"Not Specified"` in `JobFilters` so users can explicitly inspect or filter unspecified jobs when browsing.

---

## 3. Decision

1. **Exclude `"Not Specified"` from Preference Options & Defaults**:
   * `PREFERENCE_WORK_MODELS` (`["Remote", "Onsite", "Hybrid"]`) and `PREFERENCE_EXPERIENCE_LEVELS` (`["Junior", "Mid", "Senior", "Lead", "Staff / Architect", "Principal / Director"]`) are defined in `server/src/utils/job-filter-values.js` and enforced in `validators.js`, `user-controller.js`, `shared.js` (`DEFAULT_PREFERENCES`), and `client_v2/src/app/preferences/page.tsx`.
2. **Automatically Include `"Not Specified"` During Job Alert Matching**:
   * In `server/services/alert-service/jobAlert.js` (`getMatchingJobs`), whenever a user has non-empty selections for `workModel` or `experienceLevels`, `"Not Specified"` is appended to the `$in` filter for `job_type` and `experience.level` respectively.
   * Empty `categories` or `workModel` arrays short-circuit to `[]` so `"Not Specified"` never matches an unconfigured/empty preference set.
3. **Backfill Existing Active Users**:
   * Existing user records created before `experienceLevels` existed are backfilled via `server/scripts/migration/migrate-user-experience-preferences.js` to all 6 `PREFERENCE_EXPERIENCE_LEVELS` (skipping unsubscribed accounts).

---

## 4. Consequences

* **Positive**: Users get cleaner preference controls without losing alerts on incomplete job postings.
* **Future Extensions**: Any future preference field added to `preferences` whose scraped job schema includes `"Not Specified"` (or equivalent unknown sentinel) must follow the same split: omit the sentinel from preference selection UIs/validation and include it automatically in `jobAlert.js` at match time.
