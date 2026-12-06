"use client";

import { useState, useEffect, Suspense } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Loader2 } from "lucide-react";
import { getUserInfo, setIsSubscribed } from "@/lib/auth";
import { fetchWithAuth } from "@/lib/apiClient";
import { getApiErrorMessage } from "@/lib/utils";
import { toast } from "sonner";
import { logger } from "@/lib/logger";

const ALL_CATEGORIES = [
  { id: "web", label: "Web", skeletonWidth: "w-10" },
  { id: "ai/ml", label: "AI/ML", skeletonWidth: "w-12" },
  { id: "data science", label: "Data Science", skeletonWidth: "w-24" },
  { id: "devops", label: "DevOps", skeletonWidth: "w-14" },
  { id: "PM", label: "PM", skeletonWidth: "w-8" },
  { id: "design", label: "Design", skeletonWidth: "w-14" },
  { id: "mobile", label: "Mobile", skeletonWidth: "w-14" },
  { id: "security", label: "Security", skeletonWidth: "w-16" },
  { id: "other", label: "Other", skeletonWidth: "w-12" },
];

const ALL_EXPERIENCE_LEVELS = [
  { id: "Junior", label: "Junior", hint: "0–2 yrs / Freshers", skeletonWidth: "w-32" },
  { id: "Mid", label: "Mid", hint: "2–5 yrs", skeletonWidth: "w-20" },
  { id: "Senior", label: "Senior", hint: "5–7 yrs", skeletonWidth: "w-24" },
  { id: "Lead", label: "Lead", hint: "7–9 yrs / Team Lead", skeletonWidth: "w-32" },
  { id: "Staff / Architect", label: "Staff / Architect", hint: "9–12 yrs", skeletonWidth: "w-40" },
  { id: "Principal / Director", label: "Principal / Director", hint: "12+ yrs / Head & VP", skeletonWidth: "w-48" },
];

const WORK_MODELS = [
  { id: "Onsite", icon: "🏙️", desc: "Standard office attendance" },
  { id: "Remote", icon: "🏠", desc: "Work from anywhere" },
  { id: "Hybrid", icon: "🔄", desc: "Flexible office/home split" },
];

const FREQUENCIES = [
  { id: "Morning", desc: "Start your day with updates (8 AM)" },
  { id: "Evening", desc: "Wrap up the workday (3 PM)" },
  { id: "Night", desc: "Review before bed (10 PM)" },
];

function AlertPreferencesContent() {
  const router = useRouter();
  const [categories, setCategories] = useState<string[]>([]);
  const [experienceLevels, setExperienceLevels] = useState<string[]>([]);
  const [workModel, setWorkModel] = useState<string[]>([]);
  const [frequency, setFrequency] = useState<string>("");
  const [isUnsubscribed, setIsUnsubscribed] = useState(false);
  const [isFetching, setIsFetching] = useState(true);
  const [isLoading, setIsLoading] = useState(false);

  const toggleCategory = (cat: string) => {
    if (isFetching || isLoading) return;
    setCategories((prev) =>
      prev.includes(cat) ? prev.filter((c) => c !== cat) : [...prev, cat]
    );
  };

  const toggleExperienceLevel = (level: string) => {
    if (isFetching || isLoading) return;
    setExperienceLevels((prev) =>
      prev.includes(level) ? prev.filter((l) => l !== level) : [...prev, level]
    );
  };

  const toggleWorkModel = (model: string) => {
    if (isFetching || isLoading) return;
    setWorkModel((prev) =>
      prev.includes(model) ? prev.filter((m) => m !== model) : [...prev, model]
    );
  };

  useEffect(() => {
    const loadPreferences = async () => {
      const userInfo = getUserInfo();
      if (!userInfo?.userId) {
        toast.error("Please login to configure your preferences.");
        router.push("/login");
        return;
      }

      try {
        const res = await fetchWithAuth(`/users/${userInfo.userId}/preferences`);
        const data = await res.json();
        if (res.ok && data.status === 1 && data.data) {
          const pref = data.data;
          setCategories(Array.isArray(pref.categories) ? pref.categories : []);
          setExperienceLevels(
            Array.isArray(pref.experienceLevels)
              ? pref.experienceLevels.filter((level: string) => level !== "Not Specified")
              : []
          );
          setWorkModel(Array.isArray(pref.workModel) ? pref.workModel : []);
          setFrequency(pref.alertTiming || "");
          setIsUnsubscribed(pref.unsubscribe_at != null);
        } else {
          toast.error(getApiErrorMessage(data, "Failed to load preferences."));
        }
      } catch (err) {
        logger.error({ err }, "Failed to load preferences");
        toast.error("Failed to load preferences.");
      } finally {
        setIsFetching(false);
      }
    };
    loadPreferences();
  }, [router]);

  const handleSave = async () => {
    if (isFetching) return;

    const userInfo = getUserInfo();
    if (!userInfo?.userId) {
      toast.error("You must be logged in to save preferences.");
      return;
    }

    if (categories.length === 0) {
      toast.error("Please select at least one job category.");
      return;
    }
    if (experienceLevels.length === 0) {
      toast.error("Please select at least one experience level.");
      return;
    }
    if (workModel.length === 0) {
      toast.error("Please select at least one work model.");
      return;
    }
    if (!frequency) {
      toast.error("Please select a delivery frequency.");
      return;
    }

    setIsLoading(true);
    try {
      const res = await fetchWithAuth(`/users/${userInfo.userId}/preferences`, {
        method: "POST",
        body: JSON.stringify({
          categories,
          experienceLevels,
          workModel,
          alertTiming: frequency,
        }),
      });
      const data = await res.json();

      if (res.ok && data.status === 1) {
        toast.success("Preferences saved successfully!");
        setIsSubscribed(true);
        const params = new URLSearchParams();
        if (categories.length) params.set("categories", categories.join(","));
        if (experienceLevels.length) params.set("experience", experienceLevels.join(","));
        if (workModel.length) params.set("model", workModel.join(","));
        if (frequency) params.set("frequency", frequency);
        router.push("/all-set?" + params.toString());
      } else {
        toast.error(getApiErrorMessage(data, "Failed to save preferences."));
      }
    } catch {
      toast.error("An error occurred while saving.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-background flex flex-col items-center py-16 px-6">
      <div className="w-full max-w-[896px] flex flex-col gap-8">

        {/* Breadcrumbs & Header */}
        <div className="flex flex-col gap-4">
          <div className="flex items-center justify-between gap-4 flex-wrap">
            <div className="flex items-center gap-2 text-[11px] font-mono font-bold tracking-widest uppercase">
              <span className="text-gray-500 font-normal">JOBS</span>
              <span className="text-gray-400">/</span>
              <span className="text-primary">ALERT PREFERENCES</span>
            </div>

            {isFetching && (
              <div className="inline-flex items-center gap-2 text-xs font-mono text-gray-500">
                <Loader2 className="size-3.5 animate-spin text-primary" />
                <span>Loading saved preferences...</span>
              </div>
            )}
          </div>
          <div className="flex flex-col gap-3">
            <h1 className="text-4xl font-bold tracking-tight text-foreground">Customize your alerts</h1>
            <p className="text-lg text-gray-500 max-w-2xl">
              Configure your high-performance alert stream. We only notify you when a role matches your technical precision and delivery requirements.
            </p>
          </div>
        </div>

        {/* Preferences Card */}
        <div className="card w-full flex flex-col border-[#e2e8f0] p-0 overflow-hidden shadow-sm">

          <div className="flex flex-col gap-10 p-8 md:p-10">

            {!isFetching && isUnsubscribed && (
              <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
                Job alerts are currently turned off for your account. Save your preferences below to subscribe and start receiving alerts.
              </div>
            )}

            {/* Section 1: Job Categories */}
            <div className="flex flex-col gap-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-3">
                  <span className="text-xl">💼</span>
                  <h2 className="text-xl font-bold text-foreground">Job Categories</h2>
                </div>
                <button
                  type="button"
                  disabled={isFetching || isLoading}
                  onClick={() =>
                    setCategories(
                      categories.length === ALL_CATEGORIES.length
                        ? []
                        : ALL_CATEGORIES.map((cat) => cat.id)
                    )
                  }
                  className="text-xs font-mono font-semibold text-primary hover:underline underline-offset-4 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed disabled:no-underline"
                >
                  {categories.length === ALL_CATEGORIES.length ? "Clear all" : "Select all"}
                </button>
              </div>

              <div className="flex flex-wrap gap-3">
                {ALL_CATEGORIES.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    disabled={isFetching || isLoading}
                    onClick={() => toggleCategory(cat.id)}
                    aria-busy={isFetching}
                    className={`px-4 py-2 rounded-full text-sm font-medium transition-colors border ${
                      isFetching
                        ? "bg-white border-gray-200 cursor-wait"
                        : categories.includes(cat.id)
                        ? "bg-primary/10 border-primary text-primary cursor-pointer"
                        : "bg-white border-gray-300 text-gray-600 hover:border-gray-400 cursor-pointer"
                    }`}
                  >
                    {isFetching ? (
                      <span
                        className={`inline-block h-4 ${cat.skeletonWidth} rounded bg-gray-200 animate-pulse align-middle`}
                      />
                    ) : (
                      cat.label
                    )}
                  </button>
                ))}
              </div>
            </div>

            {/* Section 2: Experience Level */}
            <div className="flex flex-col gap-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-3">
                  <span className="text-xl">🎯</span>
                  <h2 className="text-xl font-bold text-foreground">Experience Level</h2>
                </div>
                <button
                  type="button"
                  disabled={isFetching || isLoading}
                  onClick={() =>
                    setExperienceLevels(
                      experienceLevels.length === ALL_EXPERIENCE_LEVELS.length
                        ? []
                        : ALL_EXPERIENCE_LEVELS.map((level) => level.id)
                    )
                  }
                  className="text-xs font-mono font-semibold text-primary hover:underline underline-offset-4 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed disabled:no-underline"
                >
                  {experienceLevels.length === ALL_EXPERIENCE_LEVELS.length
                    ? "Clear all"
                    : "Select all"}
                </button>
              </div>

              <div className="flex flex-wrap gap-3">
                {ALL_EXPERIENCE_LEVELS.map((level) => {
                  const isSelected = experienceLevels.includes(level.id);
                  return (
                    <button
                      key={level.id}
                      type="button"
                      disabled={isFetching || isLoading}
                      onClick={() => toggleExperienceLevel(level.id)}
                      aria-busy={isFetching}
                      className={`px-4 py-2 rounded-full text-sm font-medium transition-colors border inline-flex items-center gap-1.5 ${
                        isFetching
                          ? "bg-white border-gray-200 cursor-wait"
                          : isSelected
                          ? "bg-primary/10 border-primary text-primary cursor-pointer"
                          : "bg-white border-gray-300 text-gray-600 hover:border-gray-400 cursor-pointer"
                      }`}
                    >
                      {isFetching ? (
                        <span
                          className={`inline-block h-4 ${level.skeletonWidth} rounded bg-gray-200 animate-pulse align-middle`}
                        />
                      ) : (
                        <>
                          <span>{level.label}</span>
                          <span
                            className={`text-xs ${
                              isSelected ? "text-primary/80" : "text-gray-400"
                            }`}
                          >
                            ({level.hint})
                          </span>
                        </>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-10">

              {/* Section 3: Work Model */}
              <div className="flex flex-col gap-6">
                <div className="flex items-center gap-3">
                  <span className="text-xl">🏢</span>
                  <h2 className="text-xl font-bold text-foreground">Work Model</h2>
                </div>

                <div className="flex flex-col gap-3">
                  {WORK_MODELS.map((model) => (
                    <button
                      key={model.id}
                      type="button"
                      disabled={isFetching || isLoading}
                      onClick={() => toggleWorkModel(model.id)}
                      aria-busy={isFetching}
                      className={`flex items-center justify-between p-4 rounded-lg border transition-colors text-left ${
                        isFetching
                          ? "bg-white border-gray-200 cursor-wait"
                          : workModel.includes(model.id)
                          ? "bg-primary/5 border-primary cursor-pointer"
                          : "bg-white border-gray-200 hover:border-gray-300 cursor-pointer"
                      }`}
                    >
                      <div className="flex items-center gap-4">
                        <div className="size-10 bg-gray-100 border border-gray-200 rounded-lg flex items-center justify-center text-lg">
                          {isFetching ? (
                            <span className="size-5 rounded bg-gray-200 animate-pulse" />
                          ) : (
                            model.icon
                          )}
                        </div>
                        <div className="flex flex-col gap-1">
                          {isFetching ? (
                            <>
                              <span className="h-4 w-20 rounded bg-gray-200 animate-pulse" />
                              <span className="h-3 w-36 rounded bg-gray-100 animate-pulse" />
                            </>
                          ) : (
                            <>
                              <span className="font-bold text-foreground text-sm">{model.id}</span>
                              <span className="text-xs text-gray-500">{model.desc}</span>
                            </>
                          )}
                        </div>
                      </div>
                      <div
                        className={`size-5 rounded flex items-center justify-center shrink-0 ${
                          !isFetching && workModel.includes(model.id)
                            ? "bg-primary text-white"
                            : "border border-gray-300 bg-white"
                        }`}
                      >
                        {!isFetching && workModel.includes(model.id) && (
                          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M5 13l4 4L19 7" />
                          </svg>
                        )}
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Section 4: Delivery Frequency */}
              <div className="flex flex-col gap-6">
                <div className="flex items-center gap-3">
                  <span className="text-xl">⚡</span>
                  <h2 className="text-xl font-bold text-foreground">Frequency</h2>
                </div>

                <div className="flex flex-col gap-3">
                  {FREQUENCIES.map((freq) => (
                    <button
                      key={freq.id}
                      type="button"
                      disabled={isFetching || isLoading}
                      onClick={() => {
                        if (!isFetching && !isLoading) setFrequency(freq.id);
                      }}
                      aria-busy={isFetching}
                      className={`flex items-center gap-4 p-4 rounded-lg border transition-colors text-left ${
                        isFetching
                          ? "bg-white border-gray-200 cursor-wait"
                          : frequency === freq.id
                          ? "bg-primary/5 border-primary cursor-pointer"
                          : "bg-white border-gray-200 hover:border-gray-300 cursor-pointer"
                      }`}
                    >
                      <div className="flex items-center justify-center size-4 rounded-full border-2 border-gray-300 shrink-0">
                        {!isFetching && frequency === freq.id && (
                          <div className="size-2 rounded-full bg-primary" />
                        )}
                      </div>
                      <div className="flex flex-col gap-1">
                        {isFetching ? (
                          <>
                            <span className="h-4 w-20 rounded bg-gray-200 animate-pulse" />
                            <span className="h-3 w-44 rounded bg-gray-100 animate-pulse" />
                          </>
                        ) : (
                          <>
                            <span className="font-bold text-foreground text-sm">{freq.id}</span>
                            <span className="text-xs text-gray-500">{freq.desc}</span>
                          </>
                        )}
                      </div>
                    </button>
                  ))}
                </div>

              </div>
            </div>

          </div>

          {/* Action Footer */}
          <div className="bg-gray-50 border-t border-gray-200 p-6 flex flex-col sm:flex-row items-center justify-between gap-6">
            <div className="flex items-center gap-3 text-gray-500 font-mono text-[11px] uppercase tracking-wide">
              <span>✏️</span>
              <span>You can edit preferences or unsubscribe anytime from your profile</span>
            </div>

            <div className="flex items-center gap-3 w-full sm:w-auto">
              <Link href="/" className="flex-1 sm:flex-none text-center px-8 py-3 rounded-lg border border-gray-300 font-bold text-gray-600 hover:bg-gray-100 transition-colors text-sm">
                Cancel
              </Link>
              <button
                type="button"
                onClick={handleSave}
                disabled={isLoading || isFetching}
                className="flex-1 sm:flex-none btn-primary px-8 py-3 text-sm shadow-md shadow-primary/20 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
              >
                {isFetching ? "Loading..." : isLoading ? "Saving..." : "Save Preferences"}
              </button>
            </div>
          </div>

        </div>

      </div>
    </div>
  );
}

export default function AlertPreferencesPage() {
  return (
    <div className="w-full">
      <Suspense fallback={<div className="min-h-screen flex flex-col py-16 items-center">Loading...</div>}>
        <AlertPreferencesContent />
      </Suspense>
    </div>
  );
}
