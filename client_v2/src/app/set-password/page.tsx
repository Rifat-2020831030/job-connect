"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useState, useEffect, useRef, Suspense } from "react";
import { Eye, EyeOff, Info } from "lucide-react";
import { toast } from "sonner";
import { API_BASE_URL } from "@/lib/api";
import { setTokens, setUserInfo, setIsSubscribed } from "@/lib/auth";
import { getApiErrorMessage } from "@/lib/utils";

function SetPasswordContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const email = searchParams.get("email") || "";
  
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [skipJobAlerts, setSkipJobAlerts] = useState(false);
  const [showTooltip, setShowTooltip] = useState(false);
  const [loading, setLoading] = useState(false);
  const tooltipContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        tooltipContainerRef.current &&
        !tooltipContainerRef.current.contains(event.target as Node)
      ) {
        setShowTooltip(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setShowTooltip(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password.length < 8) {
      toast.error("Password must be at least 8 characters");
      return;
    }
    if (password !== confirmPassword) {
      toast.error("Passwords do not match");
      return;
    }

    setLoading(true);
    try {
      // 1. Set Password
      const res = await fetch(`${API_BASE_URL}/auth/set-password`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password, skipJobAlerts }),
      });
      const data = await res.json();

      if (res.ok && data.status === 1) {
        // Use tokens returned directly from set-password
        const { accessToken, refreshToken, userId, email: userEmail } = data.data;
        setTokens(accessToken, refreshToken);
        setUserInfo({ userId, email: userEmail });
        setIsSubscribed(!skipJobAlerts);
        
        toast.success("Account setup successful!");
        router.push(skipJobAlerts ? "/jobs" : "/preferences");
      } else {
        toast.error(getApiErrorMessage(data, "Failed to set password"));
      }
    } catch (err) {
      toast.error("An error occurred. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[80vh] flex items-center justify-center p-4">
      <div className="card w-full max-w-[512px] p-8 md:p-[65px] flex flex-col gap-10 items-center border-[#e2e8f0]">
        
        {/* Header */}
        <div className="flex flex-col items-center gap-6 text-center w-full">
          <div className="size-16 bg-[#ecfdf5] border border-[#d1fae5] rounded-xl flex items-center justify-center text-primary text-2xl">
            🔐
          </div>
          <div className="flex flex-col gap-2 w-full">
            <h1 className="text-3xl font-bold text-foreground tracking-tight">Set your password</h1>
            <p className="text-gray-500 max-w-[320px] mx-auto">
              Secure your account by choosing a strong password.
            </p>
          </div>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="w-full flex flex-col gap-6">
          <div className="flex flex-col gap-4">
            
            <div className="flex flex-col gap-2">
              <label className="text-sm font-semibold text-gray-700">Email Address</label>
              <input
                type="email"
                value={email}
                disabled
                className="w-full px-4 py-3 rounded-lg border border-gray-200 bg-gray-50 text-gray-500 cursor-not-allowed focus:outline-none"
              />
            </div>

            <div className="flex flex-col gap-2">
              <label className="text-sm font-semibold text-gray-700">Password</label>
              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="At least 8 characters"
                  className={`w-full px-4 py-3 rounded-lg border focus:outline-none focus:ring-1 bg-white text-foreground pr-10 ${
                    password && password.length < 8
                      ? "border-red-500 focus:border-red-500 focus:ring-red-500"
                      : "border-gray-300 focus:border-primary focus:ring-primary"
                  }`}
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 transition-colors cursor-pointer"
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
              {password && password.length < 8 && (
                <p className="text-red-500 text-xs mt-1">Password must be at least 8 characters.</p>
              )}
            </div>

            <div className="flex flex-col gap-2">
              <label className="text-sm font-semibold text-gray-700">Confirm Password</label>
              <div className="relative">
                <input
                  type={showConfirmPassword ? "text" : "password"}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter your password"
                  className={`w-full px-4 py-3 rounded-lg border focus:outline-none focus:ring-1 bg-white text-foreground pr-10 ${
                    confirmPassword && password !== confirmPassword 
                      ? "border-red-500 focus:border-red-500 focus:ring-red-500"
                      : "border-gray-300 focus:border-primary focus:ring-primary"
                  }`}
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 transition-colors cursor-pointer"
                >
                  {showConfirmPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
              {confirmPassword && password !== confirmPassword && (
                <p className="text-red-500 text-xs mt-1">Passwords do not match.</p>
              )}
            </div>

          </div>

          <div ref={tooltipContainerRef} className="relative flex items-center gap-2 pt-1">
            <label
              htmlFor="skip-job-alerts"
              className="flex items-center gap-2.5 cursor-pointer select-none text-sm text-gray-600"
            >
              <div className="relative flex items-center justify-center shrink-0">
                <input
                  id="skip-job-alerts"
                  type="checkbox"
                  checked={skipJobAlerts}
                  onChange={(e) => setSkipJobAlerts(e.target.checked)}
                  className="peer appearance-none size-4 rounded border border-gray-300 checked:bg-primary checked:border-primary transition-colors cursor-pointer"
                />
                <svg
                  className="absolute size-3 text-white opacity-0 peer-checked:opacity-100 pointer-events-none"
                  viewBox="0 0 14 14"
                  fill="none"
                  xmlns="http://www.w3.org/2000/svg"
                >
                  <path
                    d="M11.6666 3.5L5.24992 9.91667L2.33325 7"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </div>
              <span>Create account without subscribing to job alerts</span>
            </label>

            <div className="group relative inline-flex items-center shrink-0">
              <button
                type="button"
                aria-label="About skipping job alerts"
                aria-expanded={showTooltip}
                onClick={() => setShowTooltip((prev) => !prev)}
                className="peer text-gray-400 hover:text-primary focus-visible:text-primary focus:outline-none transition-colors cursor-pointer p-0.5 rounded"
              >
                <Info size={16} />
              </button>
              <div
                role="tooltip"
                className={`absolute bottom-full right-0 sm:left-1/2 sm:right-auto sm:-translate-x-1/2 mb-2 w-64 sm:w-72 p-3 bg-gray-900 text-white text-xs leading-relaxed rounded-lg shadow-xl transition-all z-20 pointer-events-none ${
                  showTooltip
                    ? "opacity-100 visible"
                    : "opacity-0 invisible group-hover:opacity-100 group-hover:visible peer-focus-visible:opacity-100 peer-focus-visible:visible"
                }`}
              >
                Check this box to create account without subscribing to job alerts. You can update job alerts anytime from the Preferences page of menu.
                <div className="hidden sm:block absolute top-full left-1/2 -translate-x-1/2 border-[5px] border-transparent border-t-gray-900" />
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-4 w-full mt-2">
            <button 
              type="submit" 
              disabled={loading || !password || password !== confirmPassword}
              className="w-full py-4 btn-primary text-base disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
            >
              {loading ? "Saving..." : "Save Password & Continue"}
            </button>
          </div>
        </form>

      </div>
    </div>
  );
}

export default function SetPasswordPage() {
  return (
    <div className="w-full">
      <Suspense fallback={<div className="min-h-[80vh] flex items-center justify-center">Loading...</div>}>
        <SetPasswordContent />
      </Suspense>
    </div>
  );
}
