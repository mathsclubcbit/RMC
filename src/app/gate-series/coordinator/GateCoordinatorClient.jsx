"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import {
  BarChart3,
  CalendarDays,
  Check,
  Database,
  FileJson,
  ImageIcon,
  LayoutDashboard,
  Loader2,
  LogOut,
  Plus,
  RefreshCw,
  Search,
  Share2,
  Sparkles,
  Swords,
  Trash2,
  Trophy,
} from "lucide-react";
import { GATE_PAPERS, GATE_TRACKS, getTodayIST } from "@/lib/gate-series/constants";
import GateStoryGenerator from "./GateStoryGenerator";

const TABS = [
  { id: "stats", label: "Overview & Stats", icon: BarChart3 },
  { id: "bank", label: "Question Bank", icon: Database },
  { id: "daily", label: "Daily 5+5 Publisher", icon: CalendarDays },
  { id: "story", label: "Daily Story Card", icon: Share2 },
  { id: "mocks", label: "3 Mock Tests", icon: Swords },
  { id: "leaderboard", label: "Leaderboard", icon: Trophy },
];

export default function GateCoordinatorClient() {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState("stats");
  const [storyDate, setStoryDate] = useState(getTodayIST());
  const [stats, setStats] = useState(null);
  const [loadingStats, setLoadingStats] = useState(true);

  const loadStats = useCallback(async () => {
    setLoadingStats(true);
    try {
      const res = await fetch("/api/gate-series/coordinator/stats");
      if (res.status === 401) {
        router.push("/gate-series/coordinator/login");
        return;
      }
      const data = await res.json();
      if (res.ok) setStats(data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingStats(false);
    }
  }, [router]);

  useEffect(() => {
    loadStats();
  }, [loadStats]);

  const handleLogout = async () => {
    await fetch("/api/gate-series/coordinator/logout", { method: "POST" });
    router.push("/gate-series/coordinator/login");
  };

  return (
    <div className="w-full min-h-[100dvh] pt-8 sm:pt-12 pb-16 px-4 sm:px-6 max-w-6xl mx-auto space-y-6 overflow-x-hidden">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="min-w-0">
          <p className="text-[11px] font-mono uppercase tracking-[0.2em] text-teal-400">
            RMC • GATE Series Console • Coming Soon (16 Dec)
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold text-white mt-0.5">
            Coordinator Dashboard
          </h1>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={loadStats}
            className="flex-1 sm:flex-none justify-center px-3.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-white/80 flex items-center gap-1.5 transition"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loadingStats ? "animate-spin" : ""}`} />
            Refresh
          </button>
          <button
            onClick={handleLogout}
            className="flex-1 sm:flex-none justify-center px-3.5 py-2 rounded-xl bg-red-500/10 hover:bg-red-500/20 border border-red-500/20 text-xs font-semibold text-red-300 flex items-center gap-1.5 transition"
          >
            <LogOut className="w-3.5 h-3.5" />
            Logout
          </button>
        </div>
      </div>

      {/* Tab Bar (horizontal scroll on mobile, wrapped on desktop) */}
      <div className="flex overflow-x-auto sm:flex-wrap gap-1.5 p-1.5 bg-white/[0.03] border border-white/10 rounded-2xl [&::-webkit-scrollbar]:hidden">
        {TABS.map((t) => {
          const Icon = t.icon;
          const active = activeTab === t.id;
          return (
            <button
              key={t.id}
              onClick={() => setActiveTab(t.id)}
              className={`shrink-0 whitespace-nowrap px-3.5 sm:px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 transition ${
                active
                  ? "bg-teal-400 text-black"
                  : "text-white/65 hover:text-white hover:bg-white/5"
              }`}
            >
              <Icon className="w-4 h-4" />
              {t.label}
            </button>
          );
        })}
      </div>

      {activeTab === "stats" && <OverviewTab stats={stats} loading={loadingStats} />}
      {activeTab === "bank" && <QuestionBankTab onChanged={loadStats} />}
      {activeTab === "daily" && (
        <DailyPublisherTab
          onChanged={loadStats}
          onOpenStory={(d) => {
            setStoryDate(d);
            setActiveTab("story");
          }}
        />
      )}
      {activeTab === "story" && <GateStoryGenerator initialDate={storyDate} />}
      {activeTab === "mocks" && <MocksManagerTab />}
      {activeTab === "leaderboard" && <LeaderboardTab leaderboard={stats?.leaderboard || []} />}
    </div>
  );
}

function OverviewTab({ stats, loading }) {
  if (loading && !stats) {
    return (
      <div className="p-12 text-center text-white/50 text-sm">
        <Loader2 className="w-6 h-6 animate-spin mx-auto mb-2 text-teal-400" />
        Loading stats...
      </div>
    );
  }
  if (!stats) return null;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <KpiCard label="Registered" value={stats.totalRegistrations} />
        <KpiCard label="Question Bank" value={stats.totalQuestions} />
        <KpiCard
          label="Today's Submissions"
          value={`${stats.todaySubmissionsCount} (${stats.todayCorrectCount} correct)`}
        />
        <KpiCard label="Mock Attempts" value={stats.totalMockAttempts} />
      </div>

      {/* Paper & Track Readiness */}
      <div className="bg-white/[0.03] border border-white/10 rounded-2xl p-6 space-y-4">
        <h2 className="text-sm font-bold text-white flex items-center gap-2">
          <LayoutDashboard className="w-4 h-4 text-teal-400" />
          Shared Question Tracks (5+5 Daily) & Paper Registrations
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="p-3.5 rounded-xl bg-indigo-500/10 border border-indigo-500/25">
            <p className="text-[11px] font-mono text-indigo-300">GENERAL • Aptitude (5/day)</p>
            <p className="text-xl font-bold text-white mt-1">
              {stats.bankCounts?.GENERAL || 0} Qs
            </p>
            <p className="text-[11px] text-white/50">Shared across all papers</p>
          </div>
          {GATE_TRACKS.map((t) => {
            const count = stats.bankCounts?.[t.code] || 0;
            return (
              <div
                key={t.code}
                className={`p-3.5 rounded-xl border ${
                  count < 5
                    ? "bg-amber-500/5 border-amber-500/25"
                    : "bg-teal-500/10 border-teal-500/25"
                }`}
              >
                <p className="text-[11px] font-mono text-teal-300">{t.code} (5/day)</p>
                <p className="text-xl font-bold text-white mt-1">{count} Qs</p>
                <p className="text-[11px] text-white/50 truncate">{t.label}</p>
              </div>
            );
          })}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2.5 pt-2 border-t border-white/5">
          {GATE_PAPERS.map((p) => {
            const regCount = stats.paperRegistrations?.[p.code] || 0;
            return (
              <div
                key={p.code}
                className="p-3 rounded-xl bg-white/[0.02] border border-white/10 flex items-center justify-between"
              >
                <span className="text-xs font-mono font-bold text-white">{p.code}</span>
                <span className="text-[11px] font-mono text-white/60">{regCount} reg</span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Recent Registrations */}
      <div className="bg-white/[0.03] border border-white/10 rounded-2xl p-4 sm:p-6 space-y-3">
        <h2 className="text-sm font-bold text-white">Recent Registrations</h2>
        {/* Mobile Cards */}
        <div className="md:hidden space-y-2">
          {(stats.recentRegistrations || []).map((r) => (
            <div key={r.email} className="p-3 rounded-xl bg-black/40 border border-white/10 space-y-1 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-white truncate">{r.name}</span>
                <span className="font-mono text-teal-300 shrink-0">{r.preferred_paper}</span>
              </div>
              <p className="font-mono text-white/60 truncate">{r.email}</p>
              <p className="text-white/55 break-words">{r.roll_no} • {r.college}</p>
            </div>
          ))}
        </div>
        {/* Desktop Table */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="text-white/45 font-mono uppercase border-b border-white/10">
              <tr>
                <th className="py-2 pr-3">Name</th>
                <th className="py-2 pr-3">Email</th>
                <th className="py-2 pr-3">Roll No</th>
                <th className="py-2 pr-3">College</th>
                <th className="py-2">Paper</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {(stats.recentRegistrations || []).map((r) => (
                <tr key={r.email}>
                  <td className="py-2 pr-3 text-white font-medium">{r.name}</td>
                  <td className="py-2 pr-3 font-mono text-white/70">{r.email}</td>
                  <td className="py-2 pr-3 font-mono text-white/70">{r.roll_no}</td>
                  <td className="py-2 pr-3 text-white/70">{r.college}</td>
                  <td className="py-2 text-teal-300 font-mono">{r.preferred_paper}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function QuestionBankTab({ onChanged }) {
  const [questions, setQuestions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filterPaper, setFilterPaper] = useState("ALL");
  const [search, setSearch] = useState("");

  // Manual entry
  const [form, setForm] = useState({
    paper_code: "GENERAL",
    subject: "",
    category: "",
    question: "",
    image_url: "",
    opt0: "",
    opt1: "",
    opt2: "",
    opt3: "",
    correct_option: 0,
    solution: "",
  });
  const [submitting, setSubmitting] = useState(false);
  const [uploadingImg, setUploadingImg] = useState(false);

  // JSON upload
  const [defaultJsonScope, setDefaultJsonScope] = useState("GENERAL");
  const [uploadingJson, setUploadingJson] = useState(false);

  const fetchBank = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (filterPaper !== "ALL") params.set("paper", filterPaper);
      if (search.trim()) params.set("search", search.trim());
      const res = await fetch(`/api/gate-series/coordinator/questions?${params.toString()}`);
      const data = await res.json();
      if (res.ok) setQuestions(data.questions || []);
    } finally {
      setLoading(false);
    }
  }, [filterPaper, search]);

  useEffect(() => {
    fetchBank();
  }, [fetchBank]);

  const handleManualAdd = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch("/api/gate-series/coordinator/questions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          paper_code: form.paper_code,
          subject: form.subject,
          category: form.category || undefined,
          question: form.question,
          image_url: form.image_url || undefined,
          options: [form.opt0, form.opt1, form.opt2, form.opt3],
          correct_option: Number(form.correct_option),
          solution: form.solution,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to add question");
      toast.success("Question added to bank");
      setForm((prev) => ({
        ...prev,
        category: "",
        question: "",
        image_url: "",
        opt0: "",
        opt1: "",
        opt2: "",
        opt3: "",
        solution: "",
      }));
      fetchBank();
      onChanged?.();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleJsonUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingJson(true);
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const questionsList = Array.isArray(parsed) ? parsed : parsed.questions;
      if (!Array.isArray(questionsList) || questionsList.length === 0) {
        throw new Error("JSON must be an array of questions or { questions: [...] }");
      }

      const res = await fetch("/api/gate-series/coordinator/questions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          defaultPaperCode: defaultJsonScope,
          questions: questionsList,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Bulk upload failed");
      toast.success(`Imported ${data.insertedCount} questions`);
      fetchBank();
      onChanged?.();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setUploadingJson(false);
      e.target.value = "";
    }
  };

  const handleDelete = async (id) => {
    try {
      const res = await fetch(`/api/gate-series/coordinator/questions?id=${id}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Failed to delete");
      toast.success("Deleted");
      fetchBank();
      onChanged?.();
    } catch (err) {
      toast.error(err.message);
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Manual Add Form */}
        <form
          onSubmit={handleManualAdd}
          className="lg:col-span-7 min-w-0 bg-white/[0.03] border border-white/10 rounded-2xl p-4 sm:p-6 space-y-4"
        >
          <h2 className="text-sm font-bold text-white flex items-center gap-2">
            <Plus className="w-4 h-4 text-teal-400" />
            Add Question Manually
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <select
              value={form.paper_code}
              onChange={(e) => setForm({ ...form, paper_code: e.target.value })}
              className="bg-black/50 border border-white/10 rounded-xl px-3 py-2 text-xs text-white"
            >
              <option value="GENERAL">GENERAL (Aptitude - All)</option>
              {GATE_TRACKS.map((t) => (
                <option key={t.code} value={t.code}>
                  {t.code} ({t.papers.join(", ")})
                </option>
              ))}
              {GATE_PAPERS.map((p) => (
                <option key={p.code} value={p.code}>
                  {p.code}
                </option>
              ))}
            </select>
            <input
              required
              value={form.subject}
              onChange={(e) => setForm({ ...form, subject: e.target.value })}
              placeholder="Subject (e.g. Linear Algebra)"
              className="bg-black/50 border border-white/10 rounded-xl px-3 py-2 text-xs text-white"
            />
            <input
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value })}
              placeholder="Category (optional)"
              className="bg-black/50 border border-white/10 rounded-xl px-3 py-2 text-xs text-white"
            />
          </div>

          <textarea
            required
            rows={3}
            value={form.question}
            onChange={(e) => setForm({ ...form, question: e.target.value })}
            placeholder="Question text..."
            className="w-full bg-black/50 border border-white/10 rounded-xl px-3.5 py-2.5 text-sm text-white"
          />

          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-white/80 cursor-pointer transition">
                {uploadingImg ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <ImageIcon className="w-3.5 h-3.5 text-teal-300" />
                )}
                <span>{uploadingImg ? "Uploading..." : "Attach Question Image (optional)"}</span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml"
                  className="hidden"
                  disabled={uploadingImg}
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    setUploadingImg(true);
                    try {
                      const fd = new FormData();
                      fd.append("file", file);
                      const res = await fetch("/api/gate-series/coordinator/upload-image", {
                        method: "POST",
                        body: fd,
                      });
                      const data = await res.json();
                      if (!res.ok) throw new Error(data.error || "Image upload failed");
                      setForm((prev) => ({ ...prev, image_url: data.url }));
                      toast.success("Image attached");
                    } catch (err) {
                      toast.error(err.message);
                    } finally {
                      setUploadingImg(false);
                      e.target.value = "";
                    }
                  }}
                />
              </label>
              <input
                value={form.image_url}
                onChange={(e) => setForm({ ...form, image_url: e.target.value })}
                placeholder="Or paste image URL (https://...)"
                className="flex-1 min-w-[200px] bg-black/50 border border-white/10 rounded-xl px-3 py-1.5 text-xs text-white"
              />
              {form.image_url ? (
                <button
                  type="button"
                  onClick={() => setForm((prev) => ({ ...prev, image_url: "" }))}
                  className="text-xs text-red-400 hover:text-red-300 px-2"
                >
                  Clear
                </button>
              ) : null}
            </div>
            {form.image_url ? (
              <div className="rounded-xl border border-white/10 bg-white p-2 flex justify-center max-w-xs">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={form.image_url}
                  alt="Preview"
                  className="max-h-32 w-auto object-contain rounded"
                />
              </div>
            ) : null}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {["opt0", "opt1", "opt2", "opt3"].map((k, idx) => (
              <input
                key={k}
                required
                value={form[k]}
                onChange={(e) => setForm({ ...form, [k]: e.target.value })}
                placeholder={`Option ${String.fromCharCode(65 + idx)}`}
                className="bg-black/50 border border-white/10 rounded-xl px-3 py-2 text-xs text-white"
              />
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <select
              value={form.correct_option}
              onChange={(e) => setForm({ ...form, correct_option: Number(e.target.value) })}
              className="bg-black/50 border border-white/10 rounded-xl px-3 py-2 text-xs text-white"
            >
              <option value={0}>Correct: Option A</option>
              <option value={1}>Correct: Option B</option>
              <option value={2}>Correct: Option C</option>
              <option value={3}>Correct: Option D</option>
            </select>
            <input
              value={form.solution}
              onChange={(e) => setForm({ ...form, solution: e.target.value })}
              placeholder="Solution / Explanation"
              className="sm:col-span-2 bg-black/50 border border-white/10 rounded-xl px-3 py-2 text-xs text-white"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="px-5 py-2.5 rounded-xl bg-teal-400 hover:bg-teal-300 text-black font-bold text-xs flex items-center gap-2 transition disabled:opacity-50"
          >
            {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            Save Question
          </button>
        </form>

        {/* JSON Upload */}
        <div className="lg:col-span-5 min-w-0 bg-white/[0.03] border border-white/10 rounded-2xl p-4 sm:p-6 space-y-4">
          <h2 className="text-sm font-bold text-white flex items-center gap-2">
            <FileJson className="w-4 h-4 text-teal-400" />
            Bulk Dump via JSON File
          </h2>
          <div>
            <label className="block text-[11px] font-mono text-white/50 mb-1">
              Default paper_code (if omitted in JSON items)
            </label>
            <select
              value={defaultJsonScope}
              onChange={(e) => setDefaultJsonScope(e.target.value)}
              className="w-full bg-black/50 border border-white/10 rounded-xl px-3 py-2 text-xs text-white"
            >
              <option value="GENERAL">GENERAL (Aptitude)</option>
              {GATE_TRACKS.map((t) => (
                <option key={t.code} value={t.code}>
                  {t.code} ({t.papers.join(", ")})
                </option>
              ))}
              {GATE_PAPERS.map((p) => (
                <option key={p.code} value={p.code}>
                  {p.code}
                </option>
              ))}
            </select>
          </div>

          <label className="cursor-pointer block border border-dashed border-white/20 hover:border-teal-400/60 rounded-xl p-5 text-center bg-black/30 transition">
            {uploadingJson ? (
              <Loader2 className="w-6 h-6 animate-spin mx-auto text-teal-400" />
            ) : (
              <FileJson className="w-6 h-6 mx-auto text-teal-400 mb-2" />
            )}
            <span className="text-xs text-white/80 font-semibold block">
              {uploadingJson ? "Importing JSON..." : "Choose .json file"}
            </span>
            <input type="file" accept=".json" onChange={handleJsonUpload} className="hidden" />
          </label>

          <pre className="text-[10px] font-mono text-white/55 bg-black/50 border border-white/10 rounded-xl p-3 overflow-x-auto">
{`[
  {
    "paper_code": "GENERAL",
    "subject": "Aptitude",
    "category": "Optional",
    "question": "...",
    "options": ["A", "B", "C", "D"],
    "correct_option": 0,
    "solution": "..."
  }
]`}
          </pre>
        </div>
      </div>

      {/* Bank Browser */}
      <div className="bg-white/[0.03] border border-white/10 rounded-2xl p-6 space-y-4">
        <div className="flex flex-col sm:flex-row gap-3 justify-between">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-white/35 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search question, subject, or category..."
              className="w-full bg-black/50 border border-white/10 rounded-xl pl-9 pr-4 py-2 text-xs text-white"
            />
          </div>
          <select
            value={filterPaper}
            onChange={(e) => setFilterPaper(e.target.value)}
            className="bg-black/50 border border-white/10 rounded-xl px-3 py-2 text-xs text-white"
          >
            <option value="ALL">All Papers ({questions.length})</option>
            <option value="GENERAL">GENERAL</option>
            {GATE_TRACKS.map((t) => (
              <option key={t.code} value={t.code}>
                {t.code}
              </option>
            ))}
            {GATE_PAPERS.map((p) => (
              <option key={p.code} value={p.code}>
                {p.code}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-2.5 max-h-96 overflow-y-auto pr-1">
          {loading ? (
            <p className="text-xs text-white/40 py-6 text-center">Loading...</p>
          ) : questions.length === 0 ? (
            <p className="text-xs text-white/40 py-6 text-center">No questions found.</p>
          ) : (
            questions.map((q) => (
              <div
                key={q.id}
                className="p-3.5 rounded-xl bg-black/40 border border-white/10 flex items-start justify-between gap-3"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-[10px] font-mono">
                    <span className="px-2 py-0.5 rounded bg-teal-500/15 text-teal-300 border border-teal-500/25">
                      {q.paper_code}
                    </span>
                    <span className="text-white/60">{q.subject}</span>
                    {q.category ? (
                      <span className="px-2 py-0.5 rounded bg-white/10 text-white/80">
                        {q.category}
                      </span>
                    ) : null}
                    {(q.image_url || (Array.isArray(q.option_images) && q.option_images.some(Boolean))) ? (
                      <span className="px-2 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/25">
                        IMG
                      </span>
                    ) : null}
                  </div>
                  <p className="text-xs text-white/90 line-clamp-2">{q.question}</p>
                </div>
                <button
                  onClick={() => handleDelete(q.id)}
                  className="p-1.5 text-white/40 hover:text-red-400 transition shrink-0"
                  title="Delete question"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

function DailyPublisherTab({ onChanged, onOpenStory }) {
  const [date, setDate] = useState(getTodayIST());
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [publishing, setPublishing] = useState(false);
  const [report, setReport] = useState(null);

  // Manual search & selection state
  const [manualScope, setManualScope] = useState("GENERAL");
  const [manualSearch, setManualSearch] = useState("");
  const [bankResults, setBankResults] = useState([]);
  const [loadingBank, setLoadingBank] = useState(false);
  const [selectedIds, setSelectedIds] = useState([]);
  const [savingManual, setSavingManual] = useState(false);

  const loadDaily = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/gate-series/coordinator/daily?date=${date}`);
      const data = await res.json();
      if (res.ok) setItems(data.items || []);
    } finally {
      setLoading(false);
    }
  }, [date]);

  useEffect(() => {
    loadDaily();
  }, [loadDaily]);

  // Sync manual selection with currently published slots for (date, manualScope)
  useEffect(() => {
    const existing = items
      .filter((i) => i.paper_code === manualScope && i.question?.id)
      .sort((a, b) => a.slot_order - b.slot_order)
      .map((i) => i.question.id);
    setSelectedIds(existing);
  }, [items, manualScope]);

  const loadBankForManual = useCallback(async () => {
    setLoadingBank(true);
    try {
      const params = new URLSearchParams();
      params.set("paper", manualScope);
      if (manualSearch.trim()) params.set("search", manualSearch.trim());
      const res = await fetch(`/api/gate-series/coordinator/questions?${params.toString()}`);
      const data = await res.json();
      if (res.ok) setBankResults(data.questions || []);
    } finally {
      setLoadingBank(false);
    }
  }, [manualScope, manualSearch]);

  useEffect(() => {
    loadBankForManual();
  }, [loadBankForManual]);

  const toggleManualId = (qid) => {
    setSelectedIds((prev) => {
      if (prev.includes(qid)) return prev.filter((id) => id !== qid);
      if (prev.length >= 5) {
        toast.error("Maximum 5 questions per scope for a daily set.");
        return prev;
      }
      return [...prev, qid];
    });
  };

  const handleSaveManual = async () => {
    if (selectedIds.length === 0) {
      toast.error("Select at least 1 question first.");
      return;
    }
    setSavingManual(true);
    try {
      const res = await fetch("/api/gate-series/coordinator/daily", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "manual",
          date,
          scope: manualScope,
          questionIds: selectedIds,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to save manual daily questions");
      toast.success(`Published ${data.manual.count} ${manualScope} questions for ${date}`);
      loadDaily();
      onChanged?.();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSavingManual(false);
    }
  };

  const handleOneClickPublish = async () => {
    setPublishing(true);
    setReport(null);
    try {
      const res = await fetch("/api/gate-series/coordinator/daily", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ date, replaceExisting: true }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to publish daily set");
      setReport(data.report);
      toast.success(`Published ${data.report.totalInserted} daily slots for ${date}`);
      loadDaily();
      onChanged?.();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setPublishing(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white/[0.03] border border-white/10 rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-bold text-white">
            1-Click Daily 5+5 Fetcher & Publisher
          </h2>
          <p className="text-xs text-white/55 mt-1">
            Auto-picks 5 unused GENERAL questions + 5 unused questions per GATE paper (10 per participant).
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 w-full sm:w-auto">
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="w-full sm:w-auto bg-black/50 border border-white/15 rounded-xl px-3 py-2 text-xs font-mono text-white"
          />
          <button
            onClick={handleOneClickPublish}
            disabled={publishing}
            className="w-full sm:w-auto justify-center px-5 py-2.5 rounded-xl bg-teal-400 hover:bg-teal-300 text-black font-bold text-xs flex items-center gap-2 transition disabled:opacity-50"
          >
            {publishing ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Sparkles className="w-4 h-4" />
            )}
            1-Click Publish Daily 10
          </button>
        </div>
      </div>

      {report && (
        <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/25 text-xs space-y-2">
          <p className="font-bold text-emerald-300">
            Published for {report.date}: GENERAL ({report.generalCount}/5), CS_DA ({report.trackCounts?.CS_DA ?? 0}/5), EC_EE_ME ({report.trackCounts?.EC_EE_ME ?? 0}/5) • Total slots: {report.totalInserted}
          </p>
          {report.warnings?.length > 0 && (
            <ul className="text-amber-300 list-disc pl-4 space-y-0.5">
              {report.warnings.map((w, i) => (
                <li key={i}>{w}</li>
              ))}
            </ul>
          )}
        </div>
      )}

      {/* Manual Search & Selection */}
      <div className="bg-white/[0.03] border border-white/10 rounded-2xl p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-white">
              Manual Selection (Search & Assign up to 5 per Scope)
            </h3>
            <p className="text-xs text-white/55 mt-0.5">
              Search and hand-pick Aptitude (GENERAL) or paper/track questions for {date}. Replaces only the selected scope.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={manualScope}
              onChange={(e) => setManualScope(e.target.value)}
              className="bg-black/50 border border-white/15 rounded-xl px-3 py-2 text-xs text-white"
            >
              <option value="GENERAL">GENERAL (Aptitude)</option>
              {GATE_TRACKS.map((t) => (
                <option key={t.code} value={t.code}>
                  {t.code} — {t.label}
                </option>
              ))}
              {GATE_PAPERS.map((p) => (
                <option key={p.code} value={p.code}>
                  {p.label}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={handleSaveManual}
              disabled={savingManual || selectedIds.length === 0}
              className="px-4 py-2 rounded-xl bg-teal-400 hover:bg-teal-300 text-black font-bold text-xs flex items-center gap-2 transition disabled:opacity-50"
            >
              {savingManual && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              Publish {manualScope} ({selectedIds.length}/5)
            </button>
          </div>
        </div>

        <div className="relative">
          <Search className="w-4 h-4 text-white/35 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={manualSearch}
            onChange={(e) => setManualSearch(e.target.value)}
            placeholder={`Search ${manualScope} questions by text, subject, or category...`}
            className="w-full bg-black/50 border border-white/10 rounded-xl pl-9 pr-4 py-2 text-xs text-white"
          />
        </div>

        <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
          {loadingBank ? (
            <p className="text-xs text-white/40 py-4 text-center">Loading bank...</p>
          ) : bankResults.length === 0 ? (
            <p className="text-xs text-white/40 py-4 text-center">
              No {manualScope} questions match your search.
            </p>
          ) : (
            bankResults.map((q) => {
              const slotIndex = selectedIds.indexOf(q.id);
              const checked = slotIndex >= 0;
              return (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => toggleManualId(q.id)}
                  className={`w-full text-left p-3 rounded-xl border transition flex items-start gap-3 ${
                    checked
                      ? "bg-teal-500/10 border-teal-400/40"
                      : "bg-black/40 border-white/10 hover:border-white/20"
                  }`}
                >
                  <div
                    className={`w-5 h-5 rounded border flex items-center justify-center shrink-0 mt-0.5 text-[10px] font-mono ${
                      checked
                        ? "bg-teal-400 border-teal-400 text-black font-bold"
                        : "border-white/25 text-white/40"
                    }`}
                  >
                    {checked ? slotIndex + 1 : ""}
                  </div>
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-[10px] font-mono">
                      <span className="text-teal-300">{q.subject}</span>
                      {q.category ? (
                        <span className="px-1.5 py-0.5 rounded bg-white/10 text-white/80">
                          {q.category}
                        </span>
                      ) : null}
                      {q.image_url ? (
                        <span className="px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300">
                          IMG
                        </span>
                      ) : null}
                    </div>
                    <p className="text-xs text-white/90 line-clamp-2">{q.question}</p>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>

      <div className="bg-white/[0.03] border border-white/10 rounded-2xl p-6 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-white">
            Published Questions for {date} ({items.length} slots)
          </h3>
          {items.some((i) => i.paper_code === "GENERAL") && (
            <button
              type="button"
              onClick={() => onOpenStory?.(date)}
              className="px-3.5 py-1.5 rounded-xl bg-amber-400/15 hover:bg-amber-400/25 border border-amber-400/35 text-amber-300 text-xs font-semibold flex items-center gap-1.5 transition"
            >
              <Share2 className="w-3.5 h-3.5" />
              Open Aptitude Story Card
            </button>
          )}
        </div>
        {loading ? (
          <p className="text-xs text-white/40 py-4">Loading...</p>
        ) : items.length === 0 ? (
          <p className="text-xs text-white/40 py-4">
            No questions published for {date} yet. Click &ldquo;1-Click Publish Daily 10&rdquo; above.
          </p>
        ) : (
          <div className="space-y-2 max-h-96 overflow-y-auto">
            {items.map((item) => (
              <div
                key={item.id}
                className="p-3 rounded-xl bg-black/40 border border-white/10 text-xs flex items-start gap-3"
              >
                <span className="px-2 py-0.5 rounded bg-teal-500/15 text-teal-300 font-mono shrink-0">
                  {item.paper_code} #{item.slot_order}
                </span>
                <div className="min-w-0">
                  <span className="text-white/50 font-mono mr-2">
                    {item.question?.subject}
                  </span>
                  {item.question?.category ? (
                    <span className="px-1.5 py-0.5 rounded bg-white/10 text-white/80 font-mono text-[10px] mr-2">
                      {item.question.category}
                    </span>
                  ) : null}
                  <p className="text-white/90 mt-1">{item.question?.question}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function MocksManagerTab() {
  const [mocks, setMocks] = useState([]);
  const [selectedMockId, setSelectedMockId] = useState("");
  const [selectedPaper, setSelectedPaper] = useState("CS_DA");
  const [bankQuestions, setBankQuestions] = useState([]);
  const [assignedIds, setAssignedIds] = useState([]);
  const [saving, setSaving] = useState(false);

  const loadMocksAndBank = useCallback(async () => {
    const [mRes, qRes] = await Promise.all([
      fetch(`/api/gate-series/coordinator/mocks?paper=${selectedPaper}`),
      fetch(`/api/gate-series/coordinator/questions`),
    ]);
    const mData = await mRes.json();
    const qData = await qRes.json();
    if (mRes.ok) {
      setMocks(mData.mocks || []);
      const activeMock = selectedMockId || mData.mocks?.[0]?.id || "";
      if (!selectedMockId && activeMock) setSelectedMockId(activeMock);
      const currentAssigned = (mData.assignments || [])
        .filter((a) => a.mock_id === activeMock && a.paper_code === selectedPaper)
        .map((a) => a.question_id);
      setAssignedIds(currentAssigned);
    }
    if (qRes.ok) {
      setBankQuestions(qData.questions || []);
    }
  }, [selectedMockId, selectedPaper]);

  useEffect(() => {
    loadMocksAndBank();
  }, [loadMocksAndBank]);

  const toggleQuestion = (id) => {
    setAssignedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleSave = async () => {
    if (!selectedMockId) return;
    setSaving(true);
    try {
      const res = await fetch("/api/gate-series/coordinator/mocks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mockId: selectedMockId,
          paperCode: selectedPaper,
          questionIds: assignedIds,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to save");
      toast.success(`Assigned ${data.assignedCount} questions to ${selectedPaper}`);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  const relevantQuestions = bankQuestions.filter(
    (q) => q.paper_code === selectedPaper || q.paper_code === "GENERAL"
  );

  return (
    <div className="bg-white/[0.03] border border-white/10 rounded-2xl p-6 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 w-full sm:w-auto min-w-0">
          <select
            value={selectedMockId}
            onChange={(e) => setSelectedMockId(e.target.value)}
            className="w-full sm:w-auto bg-black/50 border border-white/15 rounded-xl px-3.5 py-2 text-xs text-white"
          >
            {mocks.map((m) => (
              <option key={m.id} value={m.id}>
                Mock {m.mock_number}: {m.title}
              </option>
            ))}
          </select>

          <select
            value={selectedPaper}
            onChange={(e) => setSelectedPaper(e.target.value)}
            className="w-full sm:w-auto max-w-full bg-black/50 border border-white/15 rounded-xl px-3.5 py-2 text-xs font-mono text-teal-300"
          >
            {GATE_TRACKS.map((t) => (
              <option key={t.code} value={t.code}>
                {t.code} ({t.papers.join(", ")})
              </option>
            ))}
            {GATE_PAPERS.map((p) => (
              <option key={p.code} value={p.code}>
                {p.label}
              </option>
            ))}
          </select>
        </div>

        <button
          onClick={handleSave}
          disabled={saving || !selectedMockId}
          className="w-full sm:w-auto justify-center px-5 py-2.5 rounded-xl bg-teal-400 hover:bg-teal-300 text-black font-bold text-xs flex items-center gap-2 transition disabled:opacity-50"
        >
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
          Save ({assignedIds.length} Selected)
        </button>
      </div>

      <div className="space-y-2 max-h-96 overflow-y-auto">
        {relevantQuestions.length === 0 ? (
          <p className="text-xs text-white/40 py-6 text-center">
            No {selectedPaper} or GENERAL questions in bank yet.
          </p>
        ) : (
          relevantQuestions.map((q) => {
            const checked = assignedIds.includes(q.id);
            return (
              <label
                key={q.id}
                className={`flex items-start gap-3 p-3 rounded-xl border cursor-pointer transition ${
                  checked
                    ? "bg-teal-500/10 border-teal-400/40"
                    : "bg-black/40 border-white/10 hover:border-white/25"
                }`}
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => toggleQuestion(q.id)}
                  className="mt-1 accent-teal-400"
                />
                <div className="text-xs min-w-0">
                  <div className="flex items-center gap-2 font-mono text-[10px] mb-0.5">
                    <span className="text-teal-300">{q.paper_code}</span>
                    <span className="text-white/50">{q.subject}</span>
                    {q.category ? (
                      <span className="px-1.5 py-0.5 rounded bg-white/10 text-white/80">
                        {q.category}
                      </span>
                    ) : null}
                  </div>
                  <p className="text-white/90">{q.question}</p>
                </div>
              </label>
            );
          })
        )}
      </div>
    </div>
  );
}

function LeaderboardTab({ leaderboard }) {
  return (
    <div className="bg-white/[0.03] border border-white/10 rounded-2xl p-4 sm:p-6 space-y-4">
      <h2 className="text-sm font-bold text-white">Participant Rankings & Score Breakdown</h2>
      {/* Mobile Cards */}
      <div className="md:hidden space-y-2">
        {leaderboard.length === 0 ? (
          <p className="py-6 text-center text-xs text-white/40">No submissions yet.</p>
        ) : (
          leaderboard.map((row) => (
            <div key={row.email} className="p-3 rounded-xl bg-black/40 border border-white/10 space-y-1.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-white truncate">
                  <span className="font-mono text-teal-300 mr-1.5">#{row.rank}</span>
                  {row.name}
                </span>
                <span className="font-mono font-bold text-white shrink-0">{row.totalScore} pts</span>
              </div>
              <div className="flex flex-wrap gap-x-3 gap-y-1 font-mono text-[11px] text-white/60">
                <span>{row.preferredPaper}</span>
                <span className="text-amber-300">{row.currentStreak}d</span>
                <span>Daily: {row.dailyBaseScore}</span>
                <span className="text-emerald-300">+{row.streakBonusScore}</span>
                <span>Mock: {row.mockScore}</span>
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
              <th className="py-2 pr-3">Name</th>
              <th className="py-2 pr-3">Paper</th>
              <th className="py-2 pr-3">Streak</th>
              <th className="py-2 pr-3">Daily Base</th>
              <th className="py-2 pr-3">Streak Bonus</th>
              <th className="py-2 pr-3">Mock</th>
              <th className="py-2">Total</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {leaderboard.length === 0 ? (
              <tr>
                <td colSpan={8} className="py-6 text-center text-white/40">
                  No submissions yet.
                </td>
              </tr>
            ) : (
              leaderboard.map((row) => (
                <tr key={row.email}>
                  <td className="py-2.5 pr-3 font-mono text-teal-300">#{row.rank}</td>
                  <td className="py-2.5 pr-3 text-white font-medium">{row.name}</td>
                  <td className="py-2.5 pr-3 font-mono text-white/70">{row.preferredPaper}</td>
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
    </div>
  );
}

function KpiCard({ label, value }) {
  return (
    <div className="p-4 rounded-2xl bg-white/[0.03] border border-white/10">
      <p className="text-[11px] font-mono uppercase tracking-wider text-white/45">{label}</p>
      <p className="text-xl sm:text-2xl font-bold text-white mt-1">{value}</p>
    </div>
  );
}
