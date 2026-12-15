"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import toast from "react-hot-toast";
import {
  ArrowRight,
  Award,
  CheckCircle2,
  Clock,
  Flame,
  Loader2,
  Swords,
  Trophy,
  X,
  XCircle,
} from "lucide-react";

export default function GateSeriesHubClient() {
  const [loading, setLoading] = useState(true);
  const [feed, setFeed] = useState(null);
  const [selectedPaper, setSelectedPaper] = useState("");
  const [submittingDailyId, setSubmittingDailyId] = useState(null);
  const [selectedOptions, setSelectedOptions] = useState({});
  const [leaderboard, setLeaderboard] = useState([]);

  // Mock Test Modal State
  const [activeMock, setActiveMock] = useState(null);
  const [mockLoading, setMockLoading] = useState(false);
  const [mockAnswers, setMockAnswers] = useState({});
  const [submittingMock, setSubmittingMock] = useState(false);

  const loadFeed = useCallback(async (paperOverride) => {
    setLoading(true);
    try {
      const url = paperOverride
        ? `/api/gate-series/feed?paper=${encodeURIComponent(paperOverride)}`
        : "/api/gate-series/feed";
      const res = await fetch(url);
      const data = await res.json();
      if (res.ok) {
        setFeed(data);
        if (!paperOverride && data.selectedPaper) {
          setSelectedPaper(data.selectedPaper);
        }
      }
    } finally {
      setLoading(false);
    }
  }, []);

  const loadLeaderboard = useCallback(async (paperFilter = "ALL") => {
    try {
      const res = await fetch(`/api/gate-series/leaderboard?paper=${paperFilter}`);
      const data = await res.json();
      if (res.ok) setLeaderboard(data.leaderboard || []);
    } catch (err) {
      console.error(err);
    }
  }, []);

  useEffect(() => {
    loadFeed();
    loadLeaderboard("ALL");
  }, [loadFeed, loadLeaderboard]);

  const handlePaperChange = (nextPaper) => {
    setSelectedPaper(nextPaper);
    loadFeed(nextPaper);
  };

  const handleSubmitDaily = async (dailySetId) => {
    const opt = selectedOptions[dailySetId];
    if (opt === undefined) {
      toast.error("Select an option first.");
      return;
    }

    setSubmittingDailyId(dailySetId);
    try {
      const res = await fetch("/api/gate-series/daily/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ dailySetId, selectedOption: opt }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Submission failed");

      const parts = [];
      if (data.pointsAwarded > 0) parts.push(`+${data.pointsAwarded} base`);
      if (data.streakBonusAwarded > 0) parts.push(`+${data.streakBonusAwarded} streak bonus`);
      const bonusText = parts.length > 0 ? ` (${parts.join(" • ")})` : "";

      if (data.isCorrect) {
        toast.success(`Correct!${bonusText}`);
      } else {
        toast.error(`Incorrect.${bonusText}`);
      }

      setFeed((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          scorecard: {
            ...prev.scorecard,
            ...data.scorecard,
          },
          dailyQuestions: prev.dailyQuestions.map((q) =>
            q.dailySetId === dailySetId
              ? {
                  ...q,
                  submission: {
                    selectedOption: opt,
                    isCorrect: data.isCorrect,
                    pointsAwarded: data.pointsAwarded,
                    streakBonusAwarded: data.streakBonusAwarded,
                    correctOption: data.correctOption,
                    solution: data.solution,
                  },
                }
              : q
          ),
        };
      });
      loadLeaderboard("ALL");
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSubmittingDailyId(null);
    }
  };

  const openMockModal = async (mockId) => {
    setMockLoading(true);
    setMockAnswers({});
    try {
      const res = await fetch(
        `/api/gate-series/mocks/${mockId}?paper=${encodeURIComponent(selectedPaper)}`
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to load mock test");
      setActiveMock(data);
      if (data.attempt?.answers) {
        setMockAnswers(data.attempt.answers);
      }
    } catch (err) {
      toast.error(err.message);
    } finally {
      setMockLoading(false);
    }
  };

  const handleSubmitMock = async () => {
    if (!activeMock) return;
    setSubmittingMock(true);
    try {
      const res = await fetch(
        `/api/gate-series/mocks/${activeMock.mock.id}/submit`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            paperCode: activeMock.paperCode,
            answers: mockAnswers,
          }),
        }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to submit mock");

      toast.success(`Mock submitted! Score: ${data.attempt.score}`);
      setActiveMock((prev) => ({
        ...prev,
        attempt: { ...data.attempt, answers: mockAnswers },
        questions: prev.questions.map((q) => ({
          ...q,
          ...(data.review[q.questionId] || {}),
        })),
      }));
      loadFeed(selectedPaper);
      loadLeaderboard("ALL");
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSubmittingMock(false);
    }
  };

  if (loading && !feed) {
    return (
      <div className="min-h-[100dvh] pt-28 flex items-center justify-center text-white/60 text-sm">
        <Loader2 className="w-6 h-6 animate-spin text-teal-400 mr-2" />
        Loading GATE Series...
      </div>
    );
  }

  if (!feed?.authenticated || !feed?.registered) {
    return (
      <div className="min-h-[100dvh] pt-28 pb-16 px-4 flex items-center justify-center">
        <div className="max-w-md w-full bg-white/[0.03] border border-white/10 rounded-2xl p-8 text-center space-y-5">
          <p className="text-[11px] font-mono uppercase tracking-[0.2em] text-teal-400">
            RMC • GATE Series • Coming Soon (16 Dec)
          </p>
          <h1 className="text-2xl font-bold text-white">Registration Required</h1>
          <p className="text-sm text-white/60">
            Sign in with Google and select your preferred GATE paper to access daily questions, mock tests, and the scorecard.
          </p>
          <Link
            href="/gate-series/register"
            className="inline-flex items-center justify-center gap-2 w-full py-3 px-4 rounded-xl bg-teal-400 hover:bg-teal-300 text-black font-bold text-sm transition"
          >
            Go to Registration
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </div>
    );
  }

  const sc = feed.scorecard;

  return (
    <div className="w-full min-h-[100dvh] pt-28 sm:pt-32 pb-16 px-4 sm:px-6 max-w-6xl mx-auto space-y-6 sm:space-y-8 overflow-x-hidden">
      {/* Top Bar + Paper Selector */}
      <div className="rounded-2xl overflow-hidden border border-white/10 bg-black/40">
        <img
          src="/assets/events/gate-series-banner.jpg"
          alt="RMC GATE Series Banner"
          className="w-full max-h-56 sm:max-h-64 object-cover object-center"
        />
      </div>

      {/* Coming Soon Banner */}
      <div className="rounded-2xl border border-amber-400/30 bg-amber-500/10 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start sm:items-center gap-3">
          <div className="p-2 rounded-xl bg-amber-400/20 text-amber-300 shrink-0">
            <Clock className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs font-mono uppercase tracking-wider text-amber-300 font-bold">
              Coming Soon • Starts 16 Dec
            </p>
            <p className="text-xs sm:text-sm text-white/85 mt-0.5">
              You&apos;re registered! The GATE Series will go live soon — you will receive an email notification at{" "}
              <span className="font-mono text-teal-300">{feed.participant.email}</span> when the series starts.
            </p>
          </div>
        </div>
      </div>

      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="min-w-0">
          <p className="text-[11px] font-mono uppercase tracking-[0.2em] text-teal-400">
            RMC • GATE Series ({feed.today})
          </p>
          <h1 className="text-xl sm:text-3xl font-bold text-white mt-0.5 break-words">
            Welcome, {feed.participant.name}
          </h1>
          <p className="text-xs font-mono text-white/45 mt-0.5 break-words">
            {feed.participant.rollNo} • {feed.participant.college}
          </p>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-3 bg-white/[0.03] border border-white/10 rounded-2xl px-3.5 py-2.5 w-full md:w-auto min-w-0">
          <span className="text-[11px] font-mono uppercase tracking-wider text-white/50 shrink-0">
            GATE Paper:
          </span>
          <select
            value={selectedPaper}
            onChange={(e) => handlePaperChange(e.target.value)}
            className="w-full md:w-auto max-w-full min-w-0 bg-black/60 border border-teal-500/30 rounded-xl px-3 py-2 text-xs font-mono text-teal-300 focus:outline-none truncate"
          >
            {(feed.papers || []).map((p) => (
              <option key={p.code} value={p.code}>
                {p.label} {p.code === feed.preferredPaper ? "(Preferred)" : ""}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Scorecard & Transparent Score Breakdown */}
      <div className="bg-white/[0.03] border border-teal-500/25 rounded-2xl p-4 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start sm:items-center gap-3 min-w-0">
            <div className="p-2.5 rounded-xl bg-teal-500/15 text-teal-300 shrink-0">
              <Award className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-bold text-white">Your Scorecard</h2>
              <p className="text-[11px] sm:text-xs text-white/55 leading-relaxed break-words">
                Total = Daily Base (+10/correct) + Streak Bonus (+5 × streak/day) + Mock Tests (+2 / -0.67)
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="px-3 py-1.5 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-300 text-xs font-mono flex items-center gap-1.5">
              <Flame className="w-4 h-4 shrink-0" />
              <span>{sc.currentStreak}d Streak (Best: {sc.maxStreak}d)</span>
            </div>
            <div className="px-3 py-1.5 rounded-xl bg-teal-500/15 border border-teal-500/30 text-teal-300 text-xs font-mono">
              Rank: {sc.rank ? `#${sc.rank}` : "Unranked"}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3 pt-1">
          <ScoreBox label="Daily Base" value={`+${sc.dailyBaseScore}`} sub="+10 per correct" />
          <ScoreBox
            label="Streak Bonus"
            value={`+${sc.streakBonusScore}`}
            sub="+5 × streak/day"
            accent="emerald"
          />
          <ScoreBox label="Mock Score" value={sc.mockScore} sub="+2 / -0.67 per Q" />
          <ScoreBox label="Total Score" value={sc.totalScore} sub="Leaderboard points" accent="teal" />
        </div>
      </div>

      {/* Today's 10 Daily Questions (5 General + 5 Paper-Specific) */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold text-white">
              Today&apos;s 10 Questions ({selectedPaper})
            </h2>
            <p className="text-xs text-white/50">
              5 General (shared) + 5 {selectedPaper}-specific questions
            </p>
          </div>
          <span className="text-xs font-mono text-white/50">
            {feed.dailyQuestions.filter((q) => q.submission).length}/{feed.dailyQuestions.length} answered
          </span>
        </div>

        {feed.dailyQuestions.length === 0 ? (
          <div className="bg-white/[0.03] border border-white/10 rounded-2xl p-8 text-center text-sm text-white/50">
            Today&apos;s questions have not been published yet. Check back soon.
          </div>
        ) : (
          <div className="space-y-4">
            {feed.dailyQuestions.map((q, idx) => {
              const sub = q.submission;
              const chosen = sub ? sub.selectedOption : selectedOptions[q.dailySetId];

              return (
                <div
                  key={q.dailySetId}
                  className="bg-white/[0.03] border border-white/10 rounded-2xl p-4 sm:p-6 space-y-4 min-w-0"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono">
                      <span className="px-2 py-0.5 rounded bg-white/10 text-white/80">
                        Q{idx + 1}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded border ${
                          q.scope === "GENERAL"
                            ? "bg-indigo-500/15 text-indigo-300 border-indigo-500/30"
                            : "bg-teal-500/15 text-teal-300 border-teal-500/30"
                        }`}
                      >
                        {q.scope}
                      </span>
                      <span className="text-white/60">{q.subject}</span>
                      {q.category ? (
                        <span className="px-2 py-0.5 rounded bg-white/10 text-white/80">
                          {q.category}
                        </span>
                      ) : null}
                    </div>

                    {sub && (
                      <div className="flex items-center gap-2 text-xs font-mono">
                        {sub.isCorrect ? (
                          <span className="text-emerald-400 flex items-center gap-1">
                            <CheckCircle2 className="w-4 h-4" />
                            +{sub.pointsAwarded} pts
                          </span>
                        ) : (
                          <span className="text-red-400 flex items-center gap-1">
                            <XCircle className="w-4 h-4" />0 pts
                          </span>
                        )}
                        {sub.streakBonusAwarded > 0 && (
                          <span className="px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                            +{sub.streakBonusAwarded} streak bonus
                          </span>
                        )}
                      </div>
                    )}
                  </div>

                  <p className="text-sm sm:text-base text-white leading-relaxed break-words">
                    {q.question}
                  </p>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {(q.options || []).map((opt, optIdx) => {
                      const isSelected = chosen === optIdx;
                      const isCorrectOpt = sub && sub.correctOption === optIdx;
                      const isWrongSelected = sub && isSelected && !sub.isCorrect;

                      let style = "bg-black/40 border-white/10 text-white/85 hover:border-white/25";
                      if (isCorrectOpt) {
                        style = "bg-emerald-500/15 border-emerald-400/50 text-emerald-200";
                      } else if (isWrongSelected) {
                        style = "bg-red-500/15 border-red-400/50 text-red-200";
                      } else if (isSelected) {
                        style = "bg-teal-500/15 border-teal-400/50 text-teal-200";
                      }

                      return (
                        <button
                          key={optIdx}
                          type="button"
                          disabled={Boolean(sub)}
                          onClick={() =>
                            setSelectedOptions((prev) => ({
                              ...prev,
                              [q.dailySetId]: optIdx,
                            }))
                          }
                          className={`text-left px-3.5 py-3 min-h-[44px] rounded-xl border text-xs sm:text-sm transition flex items-start gap-2.5 w-full min-w-0 ${style}`}
                        >
                          <span className="font-mono font-bold opacity-70 shrink-0">
                            {String.fromCharCode(65 + optIdx)}.
                          </span>
                          <span className="min-w-0 break-words">{opt}</span>
                        </button>
                      );
                    })}
                  </div>

                  {!sub ? (
                    <div className="flex justify-end">
                      <button
                        type="button"
                        disabled={chosen === undefined || submittingDailyId === q.dailySetId}
                        onClick={() => handleSubmitDaily(q.dailySetId)}
                        className="w-full sm:w-auto px-5 py-2.5 sm:py-2 rounded-xl bg-teal-400 hover:bg-teal-300 text-black font-bold text-xs flex items-center justify-center gap-1.5 transition disabled:opacity-40"
                      >
                        {submittingDailyId === q.dailySetId && (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        )}
                        Submit Answer
                      </button>
                    </div>
                  ) : (
                    q.submission.solution && (
                      <div className="p-3.5 rounded-xl bg-black/40 border border-white/10 text-xs text-white/75 leading-relaxed">
                        <span className="font-mono uppercase text-teal-300 font-semibold block mb-1">
                          Solution
                        </span>
                        {q.submission.solution}
                      </div>
                    )
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* 3 Mock Tests (Always Visible) */}
      <section className="space-y-4">
        <div>
          <h2 className="text-lg font-bold text-white flex items-center gap-2">
            <Swords className="w-5 h-5 text-teal-400" />
            Mock Tests ({selectedPaper})
          </h2>
          <p className="text-xs text-white/50">
            +2 for correct • -0.67 for wrong • 1 attempt per paper
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {feed.mockTests.map((mock) => (
            <div
              key={mock.id}
              className="bg-white/[0.03] border border-white/10 rounded-2xl p-5 flex flex-col justify-between space-y-4"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs font-mono">
                  <span className="text-teal-300">MOCK #{mock.mockNumber}</span>
                  <span className="text-white/45 flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5" />
                    {mock.durationMinutes}m
                  </span>
                </div>
                <h3 className="text-base font-bold text-white">{mock.title}</h3>
                <p className="text-xs text-white/55">{mock.description}</p>
                <p className="text-[11px] font-mono text-white/50">
                  {mock.questionCount} questions assigned for {selectedPaper}
                </p>
              </div>

              {mock.attempt ? (
                <div className="space-y-2.5">
                  <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-xs font-mono text-emerald-300 flex justify-between">
                    <span>Score: {mock.attempt.score}</span>
                    <span>
                      {mock.attempt.correctCount}✓ / {mock.attempt.wrongCount}✗
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => openMockModal(mock.id)}
                    className="w-full py-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-white text-xs font-semibold transition"
                  >
                    Review Solutions
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={mock.questionCount === 0 || mockLoading}
                  onClick={() => openMockModal(mock.id)}
                  className="w-full py-2.5 rounded-xl bg-teal-400 hover:bg-teal-300 text-black font-bold text-xs transition disabled:opacity-40"
                >
                  {mock.questionCount === 0 ? "Questions Coming Soon" : "Start Mock Test"}
                </button>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* Leaderboard */}
      <section className="bg-white/[0.03] border border-white/10 rounded-2xl p-4 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="text-base font-bold text-white flex items-center gap-2">
            <Trophy className="w-4 h-4 text-teal-400" />
            Leaderboard
          </h2>
          <div className="flex gap-2">
            <button
              onClick={() => loadLeaderboard("ALL")}
              className="flex-1 sm:flex-none px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-xs text-white/75 border border-white/10"
            >
              All Papers
            </button>
            <button
              onClick={() => loadLeaderboard(selectedPaper)}
              className="flex-1 sm:flex-none px-3 py-1.5 rounded-lg bg-teal-500/15 hover:bg-teal-500/25 text-xs text-teal-300 border border-teal-500/30 font-mono"
            >
              {selectedPaper} Only
            </button>
          </div>
        </div>

        {/* Mobile Cards */}
        <div className="md:hidden space-y-2.5">
          {leaderboard.length === 0 ? (
            <p className="py-6 text-center text-xs text-white/40">No scores recorded yet.</p>
          ) : (
            leaderboard.map((row) => (
              <div
                key={row.email}
                className="p-3.5 rounded-xl bg-black/40 border border-white/10 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="font-mono text-xs font-bold text-teal-300 shrink-0">
                      #{row.rank}
                    </span>
                    <span className="text-sm font-semibold text-white truncate">
                      {row.name}
                    </span>
                  </div>
                  <span className="font-mono text-sm font-bold text-white shrink-0">
                    {row.totalScore} pts
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-mono text-white/60">
                  <span>{row.preferredPaper}</span>
                  <span className="text-amber-300">{row.currentStreak}d streak</span>
                  <span>Daily: {row.dailyBaseScore}</span>
                  <span className="text-emerald-300">Bonus: +{row.streakBonusScore}</span>
                  <span>Mocks: {row.mockScore}</span>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Desktop Table */}
        <div className="hidden md:block overflow-x-auto">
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
              {leaderboard.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-6 text-center text-white/40">
                    No scores recorded yet.
                  </td>
                </tr>
              ) : (
                leaderboard.map((row) => (
                  <tr key={row.email}>
                    <td className="py-2.5 pr-3 font-mono text-teal-300">#{row.rank}</td>
                    <td className="py-2.5 pr-3 text-white font-medium">{row.name}</td>
                    <td className="py-2.5 pr-3 font-mono text-white/65">{row.preferredPaper}</td>
                    <td className="py-2.5 pr-3 font-mono text-amber-300">{row.currentStreak}d</td>
                    <td className="py-2.5 pr-3 font-mono text-white/80">{row.dailyBaseScore}</td>
                    <td className="py-2.5 pr-3 font-mono text-emerald-300">+{row.streakBonusScore}</td>
                    <td className="py-2.5 pr-3 font-mono text-white/80">{row.mockScore}</td>
                    <td className="py-2.5 font-mono font-bold text-white">{row.totalScore}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Mock Test Modal */}
      {activeMock && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4">
          <div className="bg-[#060b18] border border-white/15 rounded-2xl max-w-3xl w-full max-h-[92dvh] flex flex-col overflow-hidden">
            <div className="px-4 sm:px-6 py-3.5 sm:py-4 border-b border-white/10 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <h3 className="text-sm sm:text-base font-bold text-white truncate">
                  {activeMock.mock.title} ({activeMock.paperCode})
                </h3>
                {activeMock.attempt && (
                  <p className="text-[11px] sm:text-xs font-mono text-emerald-300 mt-0.5 break-words">
                    Score: {activeMock.attempt.score} • {activeMock.attempt.correctCount}✓ •{" "}
                    {activeMock.attempt.wrongCount}✗ • {activeMock.attempt.unattemptedCount} Unattempted
                  </p>
                )}
              </div>
              <button
                onClick={() => setActiveMock(null)}
                className="p-2 text-white/50 hover:text-white shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 sm:p-6 overflow-y-auto space-y-4 sm:space-y-5 flex-1">
              {activeMock.questions.map((q, idx) => {
                const chosen = mockAnswers[q.questionId];
                const reviewed = Boolean(activeMock.attempt);
                return (
                  <div
                    key={q.questionId}
                    className="p-3.5 sm:p-4 rounded-xl bg-white/[0.03] border border-white/10 space-y-3 min-w-0"
                  >
                    <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono">
                      <span className="text-teal-300">Q{idx + 1}</span>
                      <span className="text-white/55">{q.subject}</span>
                      {q.category ? (
                        <span className="px-1.5 py-0.5 rounded bg-white/10 text-white/80">
                          {q.category}
                        </span>
                      ) : null}
                    </div>
                    <p className="text-xs sm:text-sm text-white break-words">{q.question}</p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {(q.options || []).map((opt, optIdx) => {
                        const isSel = chosen === optIdx;
                        const isCorr = reviewed && q.correctOption === optIdx;
                        const isWrong = reviewed && isSel && q.correctOption !== optIdx;
                        let cls = "bg-black/40 border-white/10 text-white/80";
                        if (isCorr) cls = "bg-emerald-500/15 border-emerald-400/50 text-emerald-200";
                        else if (isWrong) cls = "bg-red-500/15 border-red-400/50 text-red-200";
                        else if (isSel) cls = "bg-teal-500/15 border-teal-400/50 text-teal-200";

                        return (
                          <button
                            key={optIdx}
                            type="button"
                            disabled={reviewed}
                            onClick={() =>
                              setMockAnswers((prev) => ({
                                ...prev,
                                [q.questionId]: optIdx,
                              }))
                            }
                            className={`text-left px-3 py-2.5 min-h-[42px] rounded-lg border text-xs flex items-start gap-1.5 w-full min-w-0 ${cls}`}
                          >
                            <span className="font-mono font-bold shrink-0">
                              {String.fromCharCode(65 + optIdx)}.
                            </span>
                            <span className="min-w-0 break-words">{opt}</span>
                          </button>
                        );
                      })}
                    </div>
                    {reviewed && q.solution && (
                      <p className="text-xs text-white/70 bg-black/40 p-3 rounded-lg border border-white/10 break-words">
                        <strong className="text-teal-300 font-mono">Solution: </strong>
                        {q.solution}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>

            {!activeMock.attempt && (
              <div className="px-4 sm:px-6 py-3.5 sm:py-4 border-t border-white/10 flex flex-col-reverse sm:flex-row justify-end gap-2 sm:gap-3">
                <button
                  onClick={() => setActiveMock(null)}
                  className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-white/5 text-xs text-white/70"
                >
                  Cancel
                </button>
                <button
                  onClick={handleSubmitMock}
                  disabled={submittingMock}
                  className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-teal-400 hover:bg-teal-300 text-black font-bold text-xs flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  {submittingMock && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  Submit Mock Test
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function ScoreBox({ label, value, sub, accent = "neutral" }) {
  const styles = {
    neutral: "bg-black/40 border-white/10 text-white",
    emerald: "bg-emerald-500/10 border-emerald-500/25 text-emerald-300",
    teal: "bg-teal-500/15 border-teal-500/35 text-teal-300",
  };
  return (
    <div className={`p-3.5 rounded-xl border ${styles[accent]}`}>
      <p className="text-[10px] font-mono uppercase tracking-wider text-white/50">{label}</p>
      <p className="text-xl font-bold mt-1">{value}</p>
      <p className="text-[10px] text-white/45 mt-0.5">{sub}</p>
    </div>
  );
}
