"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Clock, Loader2, LogOut, User } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { IS_GATE_SERIES_LIVE } from "@/lib/gate-series/constants";
import GateSeriesNav from "@/components/gate-series/GateSeriesNav";

export default function GateProfilePage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [feed, setFeed] = useState(null);
  const [loggingOut, setLoggingOut] = useState(false);

  useEffect(() => {
    let active = true;
    fetch("/api/gate-series/feed")
      .then((r) => r.json())
      .then((data) => {
        if (active) setFeed(data);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      const supabase = createClient();
      await supabase.auth.signOut();
    } finally {
      router.push("/gate-series/register");
      router.refresh();
    }
  };

  return (
    <>
      <GateSeriesNav />
      <div className="w-full min-h-[100dvh] pt-28 md:pt-24 pb-16 px-4 flex items-center justify-center">
        {loading ? (
          <div className="flex items-center text-white/50 text-sm">
            <Loader2 className="w-5 h-5 animate-spin text-teal-400 mr-2" />
            Loading profile...
          </div>
        ) : !feed?.authenticated || !feed?.registered ? (
          <div className="max-w-md w-full bg-white/[0.03] border border-white/10 rounded-2xl p-7 text-center space-y-4">
            <h1 className="text-xl font-bold text-white">Not Signed In</h1>
            <p className="text-sm text-white/60">
              Sign in with Google and register to view your GATE Series profile.
            </p>
            <Link
              href="/gate-series/register"
              className="inline-flex items-center justify-center gap-2 w-full py-3 px-4 rounded-xl bg-teal-400 hover:bg-teal-300 text-black font-bold text-sm transition"
            >
              Register
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        ) : (
          <div className="max-w-md w-full bg-white/[0.03] border border-white/10 rounded-2xl p-6 sm:p-7 space-y-5">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-xl bg-teal-500/15 border border-teal-500/30 flex items-center justify-center text-teal-300">
                  <User className="w-5 h-5" />
                </div>
                <div>
                  <h1 className="text-lg font-bold text-white">Profile</h1>
                  <p className="text-xs font-mono text-white/50">{feed.participant.email}</p>
                </div>
              </div>

              {!IS_GATE_SERIES_LIVE && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-500/10 border border-amber-400/25 text-amber-300 text-[10px] font-mono uppercase">
                  <Clock className="w-3 h-3" />
                  Coming Soon
                </span>
              )}
            </div>

            <div className="bg-black/40 border border-white/10 rounded-xl p-4 space-y-2.5 text-xs">
              <ProfileRow label="Name" value={feed.participant.name} />
              <ProfileRow label="Roll No" value={feed.participant.rollNo} mono />
              <ProfileRow label="College" value={feed.participant.college} />
              <ProfileRow label="Preferred Paper" value={feed.preferredPaper} mono highlight />
            </div>

            <button
              type="button"
              onClick={handleLogout}
              disabled={loggingOut}
              className="w-full py-2.5 px-4 rounded-xl bg-red-500/10 hover:bg-red-500/20 border border-red-500/25 text-red-300 text-xs font-semibold flex items-center justify-center gap-2 transition disabled:opacity-50"
            >
              {loggingOut ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <LogOut className="w-4 h-4" />
              )}
              Logout
            </button>
          </div>
        )}
      </div>
    </>
  );
}

function ProfileRow({ label, value, mono = false, highlight = false }) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-0.5 sm:gap-2 border-b border-white/5 pb-2 last:border-b-0 last:pb-0">
      <span className="font-mono uppercase text-white/40 shrink-0">{label}</span>
      <span
        className={`break-words ${
          highlight
            ? "font-mono text-teal-300 font-semibold"
            : mono
              ? "font-mono text-white/85"
              : "text-white font-medium"
        }`}
      >
        {value}
      </span>
    </div>
  );
}
