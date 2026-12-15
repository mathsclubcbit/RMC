"use client";

import { Award, Flame } from "lucide-react";
import GateSeriesShell from "@/components/gate-series/GateSeriesShell";

export default function GateScorecardPage() {
  return (
    <GateSeriesShell>
      {(feed) => <ScorecardView feed={feed} />}
    </GateSeriesShell>
  );
}

function ScorecardView({ feed }) {
  const sc = feed.scorecard;
  const p = feed.participant;

  return (
    <div className="w-full min-h-[100dvh] pt-28 md:pt-24 pb-16 px-4 sm:px-6 max-w-4xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <p className="text-[11px] font-mono uppercase tracking-widest text-teal-400">
            Performance & Streak
          </p>
          <h1 className="text-2xl font-bold text-white mt-0.5 flex items-center gap-2">
            <Award className="w-5 h-5 text-teal-400" />
            My Scorecard
          </h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <span className="px-3 py-1.5 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-300 text-xs font-mono flex items-center gap-1.5">
            <Flame className="w-4 h-4" />
            {sc.currentStreak}d Streak (Best: {sc.maxStreak}d)
          </span>
          <span className="px-3 py-1.5 rounded-xl bg-teal-500/15 border border-teal-500/30 text-teal-300 text-xs font-mono">
            Rank: {sc.rank ? `#${sc.rank}` : "Unranked"}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <MetricCard label="Daily Base" value={`+${sc.dailyBaseScore}`} note="+10 per correct" />
        <MetricCard label="Streak Bonus" value={`+${sc.streakBonusScore}`} note="+5 × streak/day" accent="emerald" />
        <MetricCard label="Mock Score" value={sc.mockScore} note="+2 / -0.67 per Q" />
        <MetricCard label="Total Score" value={sc.totalScore} note="Overall points" accent="teal" />
      </div>

      <div className="bg-white/[0.03] border border-white/10 rounded-2xl p-5 sm:p-6 space-y-3 text-xs">
        <h2 className="text-sm font-bold text-white">Registered Profile</h2>
        <Row label="Name" value={p.name} />
        <Row label="Email" value={p.email} mono />
        <Row label="Roll No" value={p.rollNo} mono />
        <Row label="College" value={p.college} />
        <Row label="Preferred Paper" value={feed.preferredPaper} mono />
      </div>
    </div>
  );
}

function MetricCard({ label, value, note, accent = "neutral" }) {
  const styles = {
    neutral: "bg-white/[0.03] border-white/10 text-white",
    emerald: "bg-emerald-500/10 border-emerald-500/25 text-emerald-300",
    teal: "bg-teal-500/15 border-teal-500/35 text-teal-300",
  };
  return (
    <div className={`p-4 rounded-2xl border ${styles[accent]}`}>
      <p className="text-[10px] font-mono uppercase tracking-wider text-white/50">{label}</p>
      <p className="text-2xl font-bold mt-1">{value}</p>
      <p className="text-[11px] text-white/45 mt-0.5">{note}</p>
    </div>
  );
}

function Row({ label, value, mono = false }) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 border-b border-white/5 pb-2 last:border-b-0 last:pb-0">
      <span className="font-mono uppercase text-white/40">{label}</span>
      <span className={`${mono ? "font-mono text-white/85" : "text-white font-medium"} break-words`}>
        {value}
      </span>
    </div>
  );
}
