"use client";

import { useState } from "react";
import toast from "react-hot-toast";
import { CheckCircle2, ChevronLeft, ChevronRight, Loader2, XCircle } from "lucide-react";
import GateSeriesShell from "@/components/gate-series/GateSeriesShell";

export default function GateSeriesHubClient() {
  return (
    <GateSeriesShell>
      {(initialFeed) => <DailyPracticeView initialFeed={initialFeed} />}
    </GateSeriesShell>
  );
}

function DailyPracticeView({ initialFeed }) {
  const [feed, setFeed] = useState(initialFeed);
  const [selectedPaper, setSelectedPaper] = useState(initialFeed.selectedPaper);
  const [activeIndex, setActiveIndex] = useState(0);
  const [selectedOptions, setSelectedOptions] = useState({});
  const [submittingId, setSubmittingId] = useState(null);
  const [switchingPaper, setSwitchingPaper] = useState(false);

  const handlePaperChange = async (nextPaper) => {
    setSelectedPaper(nextPaper);
    setSwitchingPaper(true);
    setActiveIndex(0);
    try {
      const res = await fetch(`/api/gate-series/feed?paper=${encodeURIComponent(nextPaper)}`);
      const data = await res.json();
      if (res.ok) setFeed(data);
    } finally {
      setSwitchingPaper(false);
    }
  };

  const questions = feed.dailyQuestions || [];
  const currentQ = questions[activeIndex];

  const handleSubmit = async (dailySetId) => {
    const opt = selectedOptions[dailySetId];
    if (opt === undefined) {
      toast.error("Select an option first.");
      return;
    }

    setSubmittingId(dailySetId);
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
      if (data.streakBonusAwarded > 0) parts.push(`+${data.streakBonusAwarded} streak`);
      const suffix = parts.length ? ` (${parts.join(" • ")})` : "";

      if (data.isCorrect) toast.success(`Correct!${suffix}`);
      else toast.error(`Incorrect.${suffix}`);

      setFeed((prev) => ({
        ...prev,
        scorecard: { ...prev.scorecard, ...data.scorecard },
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
      }));
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSubmittingId(null);
    }
  };

  return (
    <div className="w-full min-h-[100dvh] pt-28 md:pt-24 pb-16 px-4 sm:px-6 max-w-4xl mx-auto space-y-6">
      {/* Header + Paper Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-[11px] font-mono uppercase tracking-widest text-teal-400">
            Daily Practice • {feed.today}
          </p>
          <h1 className="text-2xl font-bold text-white mt-0.5">
            Today&apos;s 10 Questions
          </h1>
        </div>

        <select
          value={selectedPaper}
          disabled={switchingPaper}
          onChange={(e) => handlePaperChange(e.target.value)}
          className="w-full sm:w-auto bg-black/60 border border-white/15 rounded-xl px-3.5 py-2 text-xs font-mono text-teal-300 focus:outline-none"
        >
          {(feed.papers || []).map((p) => (
            <option key={p.code} value={p.code}>
              {p.label} {p.code === feed.preferredPaper ? "(Preferred)" : ""}
            </option>
          ))}
        </select>
      </div>

      {/* Question Stepper Pills */}
      {questions.length > 0 && (
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 [&::-webkit-scrollbar]:hidden">
          {questions.map((q, idx) => {
            const sub = q.submission;
            const isActive = idx === activeIndex;
            let pillStyle = "bg-white/[0.03] border-white/10 text-white/60";
            if (isActive) pillStyle = "bg-teal-400 border-teal-400 text-black font-bold";
            else if (sub?.isCorrect) pillStyle = "bg-emerald-500/15 border-emerald-500/35 text-emerald-300";
            else if (sub) pillStyle = "bg-red-500/15 border-red-500/35 text-red-300";

            return (
              <button
                key={q.dailySetId}
                type="button"
                onClick={() => setActiveIndex(idx)}
                className={`shrink-0 px-3 py-1.5 rounded-lg border text-xs font-mono transition ${pillStyle}`}
              >
                Q{idx + 1}
              </button>
            );
          })}
        </div>
      )}

      {/* Active Question Card */}
      {switchingPaper ? (
        <div className="bg-white/[0.03] border border-white/10 rounded-2xl p-10 text-center text-sm text-white/50">
          <Loader2 className="w-5 h-5 animate-spin mx-auto mb-2 text-teal-400" />
          Loading {selectedPaper} questions...
        </div>
      ) : !currentQ ? (
        <div className="bg-white/[0.03] border border-white/10 rounded-2xl p-10 text-center text-sm text-white/50">
          Today&apos;s questions have not been published yet.
        </div>
      ) : (
        <div className="bg-white/[0.03] border border-white/10 rounded-2xl p-5 sm:p-7 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono">
              <span
                className={`px-2 py-0.5 rounded border ${
                  currentQ.scope === "GENERAL"
                    ? "bg-indigo-500/15 text-indigo-300 border-indigo-500/30"
                    : "bg-teal-500/15 text-teal-300 border-teal-500/30"
                }`}
              >
                {currentQ.scope}
              </span>
              <span className="text-white/60">{currentQ.subject}</span>
              {currentQ.category ? (
                <span className="px-2 py-0.5 rounded bg-white/10 text-white/80">
                  {currentQ.category}
                </span>
              ) : null}
            </div>

            {currentQ.submission && (
              <div className="flex items-center gap-2 text-xs font-mono">
                {currentQ.submission.isCorrect ? (
                  <span className="text-emerald-400 flex items-center gap-1">
                    <CheckCircle2 className="w-4 h-4" />+{currentQ.submission.pointsAwarded} pts
                  </span>
                ) : (
                  <span className="text-red-400 flex items-center gap-1">
                    <XCircle className="w-4 h-4" />0 pts
                  </span>
                )}
                {currentQ.submission.streakBonusAwarded > 0 && (
                  <span className="text-emerald-300">
                    +{currentQ.submission.streakBonusAwarded} streak
                  </span>
                )}
              </div>
            )}
          </div>

          <p className="text-sm sm:text-base text-white leading-relaxed break-words">
            {currentQ.question}
          </p>

          {currentQ.imageUrl ? (
            <div className="rounded-xl border border-white/10 bg-white p-3 flex justify-center">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={currentQ.imageUrl}
                alt="Question figure"
                className="max-h-72 sm:max-h-96 w-auto max-w-full object-contain rounded"
              />
            </div>
          ) : null}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {(currentQ.options || []).map((opt, optIdx) => {
              const sub = currentQ.submission;
              const chosen = sub ? sub.selectedOption : selectedOptions[currentQ.dailySetId];
              const isSelected = chosen === optIdx;
              const isCorrectOpt = sub && sub.correctOption === optIdx;
              const isWrongSelected = sub && isSelected && !sub.isCorrect;

              let cls = "bg-black/40 border-white/10 text-white/85 hover:border-white/25";
              if (isCorrectOpt) cls = "bg-emerald-500/15 border-emerald-400/50 text-emerald-200";
              else if (isWrongSelected) cls = "bg-red-500/15 border-red-400/50 text-red-200";
              else if (isSelected) cls = "bg-teal-500/15 border-teal-400/50 text-teal-200";

              return (
                <button
                  key={optIdx}
                  type="button"
                  disabled={Boolean(sub)}
                  onClick={() =>
                    setSelectedOptions((prev) => ({
                      ...prev,
                      [currentQ.dailySetId]: optIdx,
                    }))
                  }
                  className={`text-left px-4 py-3 min-h-[44px] rounded-xl border text-xs sm:text-sm transition flex items-start gap-2.5 w-full min-w-0 ${cls}`}
                >
                  <span className="font-mono font-bold opacity-70 shrink-0">
                    {String.fromCharCode(65 + optIdx)}.
                  </span>
                  <div className="min-w-0 flex-1 space-y-2">
                    <span className="block break-words">{opt}</span>
                    {currentQ.optionImages?.[optIdx] ? (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img
                        src={currentQ.optionImages[optIdx]}
                        alt={`Option ${String.fromCharCode(65 + optIdx)}`}
                        className="max-h-28 w-auto max-w-full object-contain rounded bg-white p-1"
                      />
                    ) : null}
                  </div>
                </button>
              );
            })}
          </div>

          {currentQ.submission?.solution && (
            <div className="p-4 rounded-xl bg-black/40 border border-white/10 text-xs text-white/75 leading-relaxed break-words">
              <span className="font-mono uppercase text-teal-300 font-semibold block mb-1">
                Solution
              </span>
              {currentQ.submission.solution}
            </div>
          )}

          {/* Footer Navigation + Submit */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-2 border-t border-white/10">
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={activeIndex === 0}
                onClick={() => setActiveIndex((i) => Math.max(0, i - 1))}
                className="flex-1 sm:flex-none px-3.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-xs text-white/75 flex items-center justify-center gap-1 disabled:opacity-30"
              >
                <ChevronLeft className="w-4 h-4" />
                Prev
              </button>
              <button
                type="button"
                disabled={activeIndex >= questions.length - 1}
                onClick={() => setActiveIndex((i) => Math.min(questions.length - 1, i + 1))}
                className="flex-1 sm:flex-none px-3.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-xs text-white/75 flex items-center justify-center gap-1 disabled:opacity-30"
              >
                Next
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            {!currentQ.submission && (
              <button
                type="button"
                disabled={
                  selectedOptions[currentQ.dailySetId] === undefined ||
                  submittingId === currentQ.dailySetId
                }
                onClick={() => handleSubmit(currentQ.dailySetId)}
                className="w-full sm:w-auto px-6 py-2.5 rounded-xl bg-teal-400 hover:bg-teal-300 text-black font-bold text-xs flex items-center justify-center gap-2 transition disabled:opacity-40"
              >
                {submittingId === currentQ.dailySetId && (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                )}
                Submit Answer
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
