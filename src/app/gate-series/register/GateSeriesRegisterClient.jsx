"use client";

import { useState } from "react";
import Link from "next/link";
import toast from "react-hot-toast";
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Loader2,
  LogOut,
  Mail,
  User,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";

const GATE_PAPERS = [
  "CS — Computer Science & IT",
  "DA — Data Science & AI",
  "MA — Mathematics",
  "EC — Electronics & Communication",
  "EE — Electrical Engineering",
  "ME — Mechanical Engineering",
  "CE — Civil Engineering",
  "IN — Instrumentation Engineering",
  "ST — Statistics",
  "Other",
];

export default function GateSeriesRegisterClient({
  initialUser = null,
  initialRegistration = null,
}) {
  const [user, setUser] = useState(initialUser);
  const [registration, setRegistration] = useState(initialRegistration);

  const [isSigningIn, setIsSigningIn] = useState(false);
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");

  const [name, setName] = useState(initialUser?.fullName || "");
  const [rollNo, setRollNo] = useState("");
  const [college, setCollege] = useState("");
  const [selectedPaper, setSelectedPaper] = useState("");
  const [customPaper, setCustomPaper] = useState("");

  const effectivePaper =
    selectedPaper === "Other" ? customPaper.trim() : selectedPaper.trim();

  const handleGoogleSignIn = async () => {
    setIsSigningIn(true);
    setError("");
    try {
      const supabase = createClient();
      const redirectTo = `${window.location.origin}/auth/callback?next=/gate-series/register`;
      const { error: oauthError } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo,
          queryParams: {
            access_type: "offline",
            prompt: "select_account",
          },
        },
      });

      if (oauthError) {
        setError("Could not start Google Sign-In. Please try again.");
        toast.error("Google Sign-In failed.");
        setIsSigningIn(false);
      }
    } catch {
      setError("Unexpected error while connecting to Google.");
      setIsSigningIn(false);
    }
  };

  const handleSwitchAccount = async () => {
    setIsSigningOut(true);
    setError("");
    try {
      const supabase = createClient();
      await supabase.auth.signOut();
      setUser(null);
      setRegistration(null);
      setName("");
      setRollNo("");
      setCollege("");
      setSelectedPaper("");
      setCustomPaper("");
    } catch {
      toast.error("Failed to sign out.");
    } finally {
      setIsSigningOut(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (name.trim().length < 2) {
      setError("Please enter your full name.");
      return;
    }
    if (rollNo.trim().length < 3) {
      setError("Please enter a valid roll number.");
      return;
    }
    if (college.trim().length < 2) {
      setError("Please enter your college or institute name.");
      return;
    }
    if (!effectivePaper) {
      setError("Please select your preferred GATE paper.");
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await fetch("/api/gate-series/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          rollNo: rollNo.trim().toUpperCase(),
          college: college.trim(),
          preferredPaper: effectivePaper,
        }),
      });
      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || "Failed to complete registration.");
      }

      setRegistration(data.registration);
      toast.success("Registered for GATE Series.");
    } catch (err) {
      setError(err.message || "Something went wrong.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const isFormValid =
    name.trim().length >= 2 &&
    rollNo.trim().length >= 3 &&
    college.trim().length >= 2 &&
    effectivePaper.length > 0;

  return (
    <div className="w-full min-h-[100dvh] pt-28 sm:pt-32 pb-16 px-4 relative overflow-hidden flex items-center justify-center">
      <div className="absolute inset-0 pointer-events-none z-0">
        <div className="absolute top-20 left-1/3 w-[380px] h-[380px] bg-teal-500/8 blur-[120px] rounded-full" />
        <div className="absolute bottom-16 right-1/3 w-[340px] h-[340px] bg-emerald-500/8 blur-[120px] rounded-full" />
      </div>

      <div className="max-w-md w-full relative z-10">
        <div className="mb-6 rounded-2xl overflow-hidden border border-white/10 bg-black/40 shadow-2xl">
          <img
            src="/assets/events/gate-series-banner.jpg"
            alt="RMC GATE Series — 50 days of daily GATE preparation"
            className="w-full h-auto object-cover"
          />
        </div>

        <div className="text-center mb-6">
          <p className="text-[11px] font-mono uppercase tracking-[0.22em] text-teal-400 mb-2">
            RMC • GATE Series
          </p>
          <h1 className="text-3xl font-bold tracking-tight text-white">
            GATE Series Registration
          </h1>
          <p className="text-white/50 text-xs font-mono mt-1.5">
            Ramanujan Maths Club, CBIT
          </p>
        </div>

        <div className="bg-white/[0.03] border border-white/10 rounded-2xl p-6 sm:p-7 backdrop-blur-xl shadow-2xl">
          {error && (
            <div className="bg-red-500/10 border border-red-500/30 text-red-300 px-3.5 py-2.5 rounded-xl mb-5 text-xs">
              {error}
            </div>
          )}

          {registration ? (
            <div className="space-y-5 text-center">
              <div className="w-12 h-12 rounded-xl bg-emerald-500/15 border border-emerald-400/30 flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-6 h-6 text-emerald-400" />
              </div>

              <div>
                <h2 className="text-xl font-bold text-white">
                  You&apos;re Registered
                </h2>
                <p className="text-white/65 text-sm mt-1.5 leading-relaxed">
                  The GATE Series will start soon. Updates will be sent to{" "}
                  <span className="text-teal-300 font-mono">
                    {registration.email}
                  </span>
                  .
                </p>
              </div>

              <div className="text-left bg-black/40 border border-white/10 rounded-xl p-4 space-y-2.5">
                <DetailRow label="Name" value={registration.name} />
                <DetailRow label="Email" value={registration.email} mono />
                <DetailRow label="Roll No" value={registration.roll_no} mono />
                <DetailRow label="College" value={registration.college} />
                <DetailRow
                  label="GATE Paper"
                  value={registration.preferred_paper}
                  highlight
                />
              </div>

              <div className="flex items-center gap-3 pt-1">
                <Link
                  href="/events"
                  className="flex-1 py-2.5 px-4 rounded-xl bg-teal-400 hover:bg-teal-300 text-black font-semibold text-sm flex items-center justify-center gap-2 transition-colors"
                >
                  Events
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <button
                  type="button"
                  onClick={handleSwitchAccount}
                  disabled={isSigningOut}
                  className="py-2.5 px-3.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-white/70 hover:text-white text-xs font-medium flex items-center justify-center gap-1.5 transition-colors disabled:opacity-50"
                >
                  {isSigningOut ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <LogOut className="w-3.5 h-3.5" />
                  )}
                  Switch
                </button>
              </div>
            </div>
          ) : !user ? (
            <div className="space-y-5 text-center py-2">
              <p className="text-sm text-white/70">
                Sign in with your Google account to continue.
              </p>

              <button
                type="button"
                onClick={handleGoogleSignIn}
                disabled={isSigningIn}
                className="w-full flex items-center justify-center gap-3 bg-white hover:bg-gray-100 text-gray-900 font-semibold py-3 px-4 rounded-xl shadow-md transition-colors disabled:opacity-70 cursor-pointer"
              >
                {isSigningIn ? (
                  <Loader2 className="w-5 h-5 animate-spin text-gray-600" />
                ) : (
                  <svg className="w-5 h-5" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                      fill="#4285F4"
                    />
                    <path
                      d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                      fill="#34A853"
                    />
                    <path
                      d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                      fill="#FBBC05"
                    />
                    <path
                      d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                      fill="#EA4335"
                    />
                  </svg>
                )}
                <span>
                  {isSigningIn ? "Redirecting..." : "Continue with Google"}
                </span>
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl bg-white/[0.04] border border-white/10">
                <div className="flex items-center gap-2 min-w-0">
                  <Mail className="w-4 h-4 text-teal-400 shrink-0" />
                  <span className="text-xs font-mono text-white/85 truncate">
                    {user.email}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleSwitchAccount}
                  disabled={isSigningOut || isSubmitting}
                  className="shrink-0 text-[11px] font-medium text-white/55 hover:text-white px-2 py-1 rounded-lg hover:bg-white/10 transition"
                >
                  Switch
                </button>
              </div>

              <div>
                <label className="block text-white/65 text-xs font-semibold mb-1.5 uppercase tracking-wider">
                  Full Name
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-white/30 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    required
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Enter your name"
                    className="w-full bg-black/50 border border-white/10 rounded-xl pl-10 pr-4 py-2.5 text-sm text-white placeholder-white/30 focus:border-teal-400/60 outline-none transition-colors"
                  />
                </div>
              </div>

              <div>
                <label className="block text-white/65 text-xs font-semibold mb-1.5 uppercase tracking-wider">
                  Roll Number
                </label>
                <input
                  required
                  type="text"
                  value={rollNo}
                  onChange={(e) => setRollNo(e.target.value)}
                  placeholder="Enter your roll number"
                  className="w-full bg-black/50 border border-white/10 rounded-xl px-4 py-2.5 text-sm font-mono text-white placeholder-white/30 focus:border-teal-400/60 outline-none transition-colors uppercase"
                />
              </div>

              <div>
                <label className="block text-white/65 text-xs font-semibold mb-1.5 uppercase tracking-wider">
                  College / Institute
                </label>
                <input
                  required
                  type="text"
                  value={college}
                  onChange={(e) => setCollege(e.target.value)}
                  placeholder="Enter your college name"
                  className="w-full bg-black/50 border border-white/10 rounded-xl px-4 py-2.5 text-sm text-white placeholder-white/30 focus:border-teal-400/60 outline-none transition-colors"
                />
              </div>

              <div>
                <label className="block text-white/65 text-xs font-semibold mb-1.5 uppercase tracking-wider">
                  Preferred GATE Paper
                </label>
                <div className="relative">
                  <BookOpen className="w-4 h-4 text-white/30 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <select
                    required
                    value={selectedPaper}
                    onChange={(e) => setSelectedPaper(e.target.value)}
                    className="w-full bg-black/50 border border-white/10 rounded-xl pl-10 pr-4 py-2.5 text-sm text-white focus:border-teal-400/60 outline-none transition-colors appearance-none cursor-pointer"
                  >
                    <option value="" disabled className="bg-[#020617] text-white/40">
                      Select GATE paper
                    </option>
                    {GATE_PAPERS.map((paper) => (
                      <option key={paper} value={paper} className="bg-[#020617] text-white">
                        {paper}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {selectedPaper === "Other" && (
                <div>
                  <label className="block text-white/65 text-xs font-semibold mb-1.5 uppercase tracking-wider">
                    Specify Paper
                  </label>
                  <input
                    required
                    type="text"
                    value={customPaper}
                    onChange={(e) => setCustomPaper(e.target.value)}
                    placeholder="e.g. XH — Humanities & Social Sciences"
                    className="w-full bg-black/50 border border-white/10 rounded-xl px-4 py-2.5 text-sm text-white placeholder-white/30 focus:border-teal-400/60 outline-none transition-colors"
                  />
                </div>
              )}

              <button
                type="submit"
                disabled={!isFormValid || isSubmitting}
                className="w-full mt-2 py-3 px-4 rounded-xl bg-teal-400 hover:bg-teal-300 text-black font-bold text-sm flex items-center justify-center gap-2 transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Registering...
                  </>
                ) : (
                  <>
                    Register
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

function DetailRow({ label, value, mono = false, highlight = false }) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-0.5 sm:gap-3 border-b border-white/5 pb-2 last:border-b-0 last:pb-0 min-w-0">
      <span className="text-[11px] font-mono uppercase tracking-wider text-white/40 shrink-0">
        {label}
      </span>
      <span
        className={`text-xs sm:text-sm sm:text-right break-words min-w-0 ${
          highlight
            ? "text-teal-300 font-semibold"
            : mono
              ? "text-white/90 font-mono"
              : "text-white font-medium"
        }`}
      >
        {value}
      </span>
    </div>
  );
}
