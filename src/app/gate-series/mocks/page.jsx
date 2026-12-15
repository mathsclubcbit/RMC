"use client";

import { useState } from "react";
import toast from "react-hot-toast";
import { Clock, Loader2, Swords, X } from "lucide-react";
import GateSeriesShell from "@/components/gate-series/GateSeriesShell";

export default function GateMocksPage() {
  return (
    <GateSeriesShell>
      {(initialFeed) => <MocksHubView initialFeed={initialFeed} />}
    </GateSeriesShell>
  );
}

function MocksHubView({ initialFeed }) {
  const [feed, setFeed] = useState(initialFeed);
  const [selectedPaper, setSelectedPaper] = useState(initialFeed.selectedPaper);
  const [activeMock, setActiveMock] = useState(null);
  const [mockLoading, setMockLoading] = useState(false);
  const [mockAnswers, setMockAnswers] = useState({});
  const [submittingMock, setSubmittingMock] = useState(false);

  const handlePaperChange = async (nextPaper) => {
    setSelectedPaper(nextPaper);
    const res = await fetch(`/api/gate-series/feed?paper=${encodeURIComponent(nextPaper)}`);
    const data = await res.json();
    if (res.ok) setFeed(data);
  };

  const openMock = async (mockId) => {
    setMockLoading(true);
    setMockAnswers({});
    try {
      const res = await fetch(
        `/api/gate-series/mocks/${mockId}?paper=${encodeURIComponent(selectedPaper)}`
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to load mock");
      setActiveMock(data);
      if (data.attempt?.answers) setMockAnswers(data.attempt.answers);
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

      toast.success(`Submitted! Score: ${data.attempt.score}`);
      setActiveMock((prev) => ({
        ...prev,
        attempt: { ...data.attempt, answers: mockAnswers },
        questions: prev.questions.map((q) => ({
          ...q,
          ...(data.review[q.questionId] || {}),
        })),
      }));
      handlePaperChange(selectedPaper);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSubmittingMock(false);
    }
  };

  return (
    <div className="w-full min-h-[100dvh] pt-28 md:pt-24 pb-16 px-4 sm:px-6 max-w-5xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-[11px] font-mono uppercase tracking-widest text-teal-400">
            Mock Assessments • +2 / -0.67
          </p>
          <h1 className="text-2xl font-bold text-white mt-0.5 flex items-center gap-2">
            <Swords className="w-5 h-5 text-teal-400" />
            3 Mock Tests
          </h1>
        </div>

        <select
          value={selectedPaper}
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

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {(feed.mockTests || []).map((mock) => (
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
              <h2 className="text-base font-bold text-white">{mock.title}</h2>
              <p className="text-xs text-white/55">{mock.description}</p>
              <p className="text-[11px] font-mono text-white/45">
                {mock.questionCount} questions ({selectedPaper})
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
                  onClick={() => openMock(mock.id)}
                  className="w-full py-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-white text-xs font-semibold transition"
                >
                  Review Solutions
                </button>
              </div>
            ) : (
              <button
                type="button"
                disabled={mock.questionCount === 0 || mockLoading}
                onClick={() => openMock(mock.id)}
                className="w-full py-2.5 rounded-xl bg-teal-400 hover:bg-teal-300 text-black font-bold text-xs transition disabled:opacity-40"
              >
                {mock.questionCount === 0 ? "Not Assigned Yet" : "Start Mock Test"}
              </button>
            )}
          </div>
        ))}
      </div>

      {activeMock && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4">
          <div className="bg-[#060b18] border border-white/15 rounded-2xl max-w-3xl w-full max-h-[92dvh] flex flex-col overflow-hidden">
            <div className="px-4 sm:px-6 py-3.5 border-b border-white/10 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <h3 className="text-sm sm:text-base font-bold text-white truncate">
                  {activeMock.mock.title} ({activeMock.paperCode})
                </h3>
                {activeMock.attempt && (
                  <p className="text-xs font-mono text-emerald-300">
                    Score: {activeMock.attempt.score} • {activeMock.attempt.correctCount}✓ •{" "}
                    {activeMock.attempt.wrongCount}✗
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

            <div className="p-4 sm:p-6 overflow-y-auto space-y-4 flex-1">
              {activeMock.questions.map((q, idx) => {
                const chosen = mockAnswers[q.questionId];
                const reviewed = Boolean(activeMock.attempt);
                return (
                  <div
                    key={q.questionId}
                    className="p-4 rounded-xl bg-white/[0.03] border border-white/10 space-y-3"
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
                    {q.imageUrl ? (
                      <div className="rounded-xl border border-white/10 bg-white p-2.5 flex justify-center">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={q.imageUrl}
                          alt="Question figure"
                          className="max-h-64 sm:max-h-80 w-auto max-w-full object-contain rounded"
                        />
                      </div>
                    ) : null}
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
                            className={`text-left px-3 py-2.5 rounded-lg border text-xs flex items-start gap-1.5 w-full min-w-0 ${cls}`}
                          >
                            <span className="font-mono font-bold shrink-0">
                              {String.fromCharCode(65 + optIdx)}.
                            </span>
                            <div className="min-w-0 flex-1 space-y-1.5">
                              <span className="block break-words">{opt}</span>
                              {q.optionImages?.[optIdx] ? (
                                /* eslint-disable-next-line @next/next/no-img-element */
                                <img
                                  src={q.optionImages[optIdx]}
                                  alt={`Option ${String.fromCharCode(65 + optIdx)}`}
                                  className="max-h-24 w-auto max-w-full object-contain rounded bg-white p-1"
                                />
                              ) : null}
                            </div>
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
              <div className="px-4 sm:px-6 py-3.5 border-t border-white/10 flex flex-col-reverse sm:flex-row justify-end gap-2">
                <button
                  onClick={() => setActiveMock(null)}
                  className="w-full sm:w-auto px-4 py-2 rounded-xl bg-white/5 text-xs text-white/70"
                >
                  Cancel
                </button>
                <button
                  onClick={handleSubmitMock}
                  disabled={submittingMock}
                  className="w-full sm:w-auto px-5 py-2 rounded-xl bg-teal-400 hover:bg-teal-300 text-black font-bold text-xs flex items-center justify-center gap-2 disabled:opacity-50"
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
