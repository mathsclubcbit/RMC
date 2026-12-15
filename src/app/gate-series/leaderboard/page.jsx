"use client";

import { useEffect, useState } from "react";
import { Trophy } from "lucide-react";
import GateSeriesShell from "@/components/gate-series/GateSeriesShell";

export default function GateLeaderboardPage() {
  return (
    <GateSeriesShell>
      {(feed) => <LeaderboardView preferredPaper={feed.preferredPaper} />}
    </GateSeriesShell>
  );
}

function LeaderboardView({ preferredPaper }) {
  const [filter, setFilter] = useState("ALL");
  const [rows, setRows] = useState([]);

  useEffect(() => {
    let active = true;
    fetch(`/api/gate-series/leaderboard?paper=${filter}`)
      .then((res) => res.json().then((data) => ({ ok: res.ok, data })))
      .then(({ ok, data }) => {
        if (active && ok) setRows(data.leaderboard || []);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [filter]);

  return (
    <div className="w-full min-h-[100dvh] pt-28 md:pt-24 pb-16 px-4 sm:px-6 max-w-5xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <p className="text-[11px] font-mono uppercase tracking-widest text-teal-400">
            Standings
          </p>
          <h1 className="text-2xl font-bold text-white mt-0.5 flex items-center gap-2">
            <Trophy className="w-5 h-5 text-teal-400" />
            Leaderboard
          </h1>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => setFilter("ALL")}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold border transition ${
              filter === "ALL"
                ? "bg-teal-400 text-black border-teal-400"
                : "bg-white/5 text-white/70 border-white/10"
            }`}
          >
            All Papers
          </button>
          <button
            onClick={() => setFilter(preferredPaper)}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-mono border transition ${
              filter === preferredPaper
                ? "bg-teal-400 text-black border-teal-400 font-bold"
                : "bg-white/5 text-white/70 border-white/10"
            }`}
          >
            {preferredPaper} Only
          </button>
        </div>
      </div>

      {/* Mobile Cards */}
      <div className="md:hidden space-y-2.5">
        {rows.length === 0 ? (
          <p className="py-10 text-center text-xs text-white/40">No scores recorded yet.</p>
        ) : (
          rows.map((r) => (
            <div
              key={r.email}
              className="p-4 rounded-xl bg-white/[0.03] border border-white/10 space-y-1.5 text-xs"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-white truncate">
                  <span className="font-mono text-teal-300 mr-2">#{r.rank}</span>
                  {r.name}
                </span>
                <span className="font-mono font-bold text-white shrink-0">{r.totalScore} pts</span>
              </div>
              <div className="flex flex-wrap gap-x-3 gap-y-1 font-mono text-[11px] text-white/60">
                <span>{r.preferredPaper}</span>
                <span className="text-amber-300">{r.currentStreak}d</span>
                <span>Daily: {r.dailyBaseScore}</span>
                <span className="text-emerald-300">+{r.streakBonusScore}</span>
                <span>Mocks: {r.mockScore}</span>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Desktop Table */}
      <div className="hidden md:block bg-white/[0.03] border border-white/10 rounded-2xl p-6 overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="text-white/45 font-mono uppercase border-b border-white/10">
            <tr>
              <th className="py-2 pr-3">Rank</th>
              <th className="py-2 pr-3">Participant</th>
              <th className="py-2 pr-3">Paper</th>
              <th className="py-2 pr-3">Streak</th>
              <th className="py-2 pr-3">Daily</th>
              <th className="py-2 pr-3">Streak Bonus</th>
              <th className="py-2 pr-3">Mocks</th>
              <th className="py-2">Total</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {rows.length === 0 ? (
              <tr>
                <td colSpan={8} className="py-8 text-center text-white/40">
                  No scores recorded yet.
                </td>
              </tr>
            ) : (
              rows.map((r) => (
                <tr key={r.email}>
                  <td className="py-2.5 pr-3 font-mono text-teal-300">#{r.rank}</td>
                  <td className="py-2.5 pr-3 text-white font-medium">{r.name}</td>
                  <td className="py-2.5 pr-3 font-mono text-white/65">{r.preferredPaper}</td>
                  <td className="py-2.5 pr-3 font-mono text-amber-300">{r.currentStreak}d</td>
                  <td className="py-2.5 pr-3 font-mono text-white/80">{r.dailyBaseScore}</td>
                  <td className="py-2.5 pr-3 font-mono text-emerald-300">+{r.streakBonusScore}</td>
                  <td className="py-2.5 pr-3 font-mono text-white/80">{r.mockScore}</td>
                  <td className="py-2.5 font-mono font-bold text-white">{r.totalScore}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
