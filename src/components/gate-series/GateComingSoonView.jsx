"use client";

import Link from "next/link";
import { ArrowRight, Clock } from "lucide-react";

export default function GateComingSoonView({
  participant = null,
  preferredPaper = "",
  registered = true,
}) {
  return (
    <div className="w-full min-h-[100dvh] pt-28 md:pt-24 pb-16 px-4 flex items-center justify-center">
      <div className="max-w-lg w-full">
        <div className="bg-white/[0.03] border border-white/10 rounded-2xl p-6 sm:p-7 text-center space-y-4">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/10 border border-amber-400/25 text-amber-300 text-[11px] font-mono uppercase tracking-wider">
            <Clock className="w-3.5 h-3.5" />
            Coming Soon • 16 Dec – 3 Feb
          </div>

          <h1 className="text-xl sm:text-2xl font-bold text-white">
            GATE Series Starts Soon
          </h1>

          <p className="text-sm text-white/65 leading-relaxed">
            {registered && participant?.email ? (
              <>
                You are registered. You will receive an email notification at{" "}
                <span className="font-mono text-teal-300">{participant.email}</span>{" "}
                when the series goes live.
              </>
            ) : (
              "Register to receive an email notification as soon as the series goes live."
            )}
          </p>

          {registered && participant && (
            <div className="text-left bg-black/40 border border-white/10 rounded-xl p-4 space-y-2 text-xs">
              <div className="flex justify-between gap-2">
                <span className="font-mono text-white/40 uppercase">Name</span>
                <span className="text-white font-medium text-right">{participant.name}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="font-mono text-white/40 uppercase">Roll No</span>
                <span className="font-mono text-white/85">{participant.rollNo}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="font-mono text-white/40 uppercase">Paper</span>
                <span className="font-mono text-teal-300">{preferredPaper}</span>
              </div>
            </div>
          )}

          {!registered && (
            <Link
              href="/gate-series/register"
              className="inline-flex items-center justify-center gap-2 w-full py-3 px-4 rounded-xl bg-teal-400 hover:bg-teal-300 text-black font-bold text-sm transition"
            >
              Register Now
              <ArrowRight className="w-4 h-4" />
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
