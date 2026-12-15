"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Loader2 } from "lucide-react";
import { IS_GATE_SERIES_LIVE } from "@/lib/gate-series/constants";
import GateSeriesNav from "./GateSeriesNav";
import GateComingSoonView from "./GateComingSoonView";

export default function GateSeriesShell({ children }) {
  const [loading, setLoading] = useState(true);
  const [feed, setFeed] = useState(null);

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

  if (loading) {
    return (
      <>
        <GateSeriesNav />
        <div className="w-full min-h-[100dvh] pt-28 flex items-center justify-center text-white/50 text-sm">
          <Loader2 className="w-5 h-5 animate-spin text-teal-400 mr-2" />
          Loading...
        </div>
      </>
    );
  }

  if (!IS_GATE_SERIES_LIVE) {
    return (
      <>
        <GateSeriesNav />
        <GateComingSoonView
          registered={Boolean(feed?.registered)}
          participant={feed?.participant || null}
          preferredPaper={feed?.preferredPaper || ""}
        />
      </>
    );
  }

  if (!feed?.authenticated || !feed?.registered) {
    return (
      <>
        <GateSeriesNav />
        <div className="w-full min-h-[100dvh] pt-28 pb-16 px-4 flex items-center justify-center">
          <div className="max-w-md w-full bg-white/[0.03] border border-white/10 rounded-2xl p-7 text-center space-y-4">
            <h1 className="text-xl font-bold text-white">Registration Required</h1>
            <p className="text-sm text-white/60">
              Sign in with Google and complete registration to access the GATE Series.
            </p>
            <Link
              href="/gate-series/register"
              className="inline-flex items-center justify-center gap-2 w-full py-3 px-4 rounded-xl bg-teal-400 hover:bg-teal-300 text-black font-bold text-sm transition"
            >
              Register
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </>
    );
  }

  return (
    <>
      <GateSeriesNav />
      {children(feed)}
    </>
  );
}
