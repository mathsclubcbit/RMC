"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  Eye,
  Loader2,
  Mail,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  Search,
  Send,
  Sparkles,
  Users,
  Zap,
} from "lucide-react";

export default function CertificateMailerPanel({ defaultCertSheetId }) {
  const [loading, setLoading] = useState(true);
  const [overview, setOverview] = useState(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [provider, setProvider] = useState("brevo");
  const [eventKey, setEventKey] = useState("equiz-certificate");
  const [templateOverride, setTemplateOverride] = useState("");
  const [batchSize, setBatchSize] = useState(50);
  const [testEmail, setTestEmail] = useState("mathsclub.cbit@gmail.com");
  const [showPreview, setShowPreview] = useState(false);

  const [isInitializing, setIsInitializing] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [isAutoRunning, setIsAutoRunning] = useState(false);
  const stopAutoRef = useRef(false);

  const [batchLogs, setBatchLogs] = useState([]);
  const [lastSummary, setLastSummary] = useState(null);
  const [statusFilter, setStatusFilter] = useState("ALL"); // "ALL" | "0" | "-1" | "1"
  const [searchQuery, setSearchQuery] = useState("");
  const [sendingCertId, setSendingCertId] = useState(null);

  const fetchOverview = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams({
        eventKey,
        ...(templateOverride ? { templateOverride } : {}),
        ...(defaultCertSheetId ? { spreadsheetId: defaultCertSheetId } : {}),
      });
      const res = await fetch(`/api/certificates/mail/status?${params.toString()}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to load certificate mail overview.");
      setOverview(data);

      // Default to first configured provider if current one isn't configured
      if (data.providers?.length) {
        setProvider((prevProvider) => {
          const current = data.providers.find((p) => p.id === prevProvider);
          if (current && !current.configured) {
            const configured = data.providers.find((p) => p.configured);
            return configured ? configured.id : prevProvider;
          }
          return prevProvider;
        });
      }
    } catch (err) {
      setError(err.message || "Failed to load mail overview.");
    } finally {
      setLoading(false);
    }
  }, [eventKey, templateOverride, defaultCertSheetId]);

  useEffect(() => {
    fetchOverview();
  }, [fetchOverview]);

  const activeStats = (() => {
    if (!overview?.events?.length) {
      return {
        total: 0,
        active: 0,
        pending: 0,
        sent: 0,
        failed: 0,
        sending: 0,
        uninitialized: 0,
        missingEmail: 0,
        missingCertificateUrl: 0,
      };
    }
    if (eventKey === "ALL") {
      return overview.events.reduce(
        (acc, ev) => ({
          total: acc.total + ev.total,
          active: acc.active + ev.active,
          pending: acc.pending + ev.pending,
          sent: acc.sent + ev.sent,
          failed: acc.failed + ev.failed,
          sending: acc.sending + ev.sending,
          uninitialized: acc.uninitialized + ev.uninitialized,
          missingEmail: acc.missingEmail + ev.missingEmail,
          missingCertificateUrl: acc.missingCertificateUrl + ev.missingCertificateUrl,
        }),
        {
          total: 0,
          active: 0,
          pending: 0,
          sent: 0,
          failed: 0,
          sending: 0,
          uninitialized: 0,
          missingEmail: 0,
          missingCertificateUrl: 0,
        }
      );
    }
    return (
      overview.events.find(
        (e) =>
          e.key.toLowerCase() === eventKey.toLowerCase() ||
          e.templateName.toLowerCase() === eventKey.toLowerCase() ||
          e.eventName.toLowerCase() === eventKey.toLowerCase()
      ) || {
        total: 0,
        active: 0,
        pending: 0,
        sent: 0,
        failed: 0,
        sending: 0,
        uninitialized: 0,
        missingEmail: 0,
        missingCertificateUrl: 0,
      }
    );
  })();

  const selectedProviderInfo = overview?.providers?.find((p) => p.id === provider);

  const handleInitialize = async () => {
    setIsInitializing(true);
    setError("");
    setNotice("");
    try {
      const res = await fetch("/api/certificates/mail/initialize", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          eventKey,
          spreadsheetId: defaultCertSheetId,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to initialize mail_status.");
      setNotice(
        `Initialized mail_status = 0 for ${data.initializedCount} row(s) (${data.totalMatchingRows} total matching rows).`
      );
      await fetchOverview();
    } catch (err) {
      setError(err.message);
    } finally {
      setIsInitializing(false);
    }
  };

  const runBatch = async ({ includeFailed = false, dryRun = false, testOnly = false } = {}) => {
    setError("");
    setNotice("");
    const res = await fetch("/api/certificates/mail/send-batch", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        provider,
        eventKey,
        templateOverride: templateOverride || undefined,
        batchSize: Math.min(Math.max(Number(batchSize) || 50, 1), 50),
        includeFailed,
        dryRun,
        testEmail: testOnly ? testEmail.trim() : undefined,
        spreadsheetId: defaultCertSheetId,
      }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Batch send failed.");

    setLastSummary(data);
    if (data.outcomes?.length) {
      setBatchLogs((prev) => [...data.outcomes, ...prev].slice(0, 250));
    }
    return data;
  };

  const handleSingleAction = async (opts) => {
    setIsSending(true);
    try {
      const data = await runBatch(opts);
      if (opts.testOnly) {
        setNotice(
          data.sentCount > 0
            ? `Test email sent to ${testEmail} via ${data.provider.toUpperCase()}.`
            : `Test email failed: ${data.outcomes?.[0]?.error || "Unknown error"}`
        );
      } else if (opts.dryRun) {
        setNotice(`Dry run: ${data.attempted} recipient(s) queued for next batch.`);
      } else {
        setNotice(
          `Batch complete (${data.provider.toUpperCase()}): ${data.sentCount} sent, ${data.failedCount} failed, ${data.remainingPending} remaining.`
        );
        await fetchOverview();
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setIsSending(false);
    }
  };

  const handleAutoSendAll = async () => {
    stopAutoRef.current = false;
    setIsAutoRunning(true);
    setIsSending(true);
    setError("");
    setNotice("Starting automated 50-mail batch loop...");

    let totalSent = 0;
    let totalFailed = 0;
    let batchNumber = 0;

    try {
      while (!stopAutoRef.current) {
        batchNumber += 1;
        const data = await runBatch({ includeFailed: false, dryRun: false });
        totalSent += data.sentCount;
        totalFailed += data.failedCount;

        setNotice(
          `Auto-run batch #${batchNumber}: ${totalSent} sent, ${totalFailed} failed, ${data.remainingPending} pending.`
        );

        if (data.quotaExceeded) {
          setError(
            `Stopped auto-run: ${provider.toUpperCase()} daily/rate quota reached. Remaining rows were kept at mail_status = 0.`
          );
          break;
        }
        if (data.attempted === 0 || data.remainingPending === 0) {
          break;
        }

        // Small pause between 50-mail batches
        await new Promise((r) => setTimeout(r, 1000));
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setIsAutoRunning(false);
      setIsSending(false);
      await fetchOverview();
    }
  };

  const handleSendOne = async (participant) => {
    setSendingCertId(participant.certificateId);
    setError("");
    setNotice("");
    try {
      const res = await fetch("/api/certificates/mail/send-one", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          provider,
          certificateId: participant.certificateId,
          templateOverride: templateOverride || undefined,
          spreadsheetId: defaultCertSheetId,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to send mail.");

      const outcome = data.outcome;
      if (outcome) {
        setBatchLogs((prev) => [outcome, ...prev].slice(0, 250));
      }
      if (outcome?.status === "sent") {
        setNotice(
          `Sent certificate mail to ${participant.participantName} (${participant.email}) via ${provider.toUpperCase()}.`
        );
      } else {
        setError(
          `Failed for ${participant.email}: ${outcome?.error || "Unknown error"}`
        );
      }
      await fetchOverview();
    } catch (err) {
      setError(err.message);
    } finally {
      setSendingCertId(null);
    }
  };

  const filteredParticipants = (overview?.participants || []).filter((p) => {
    if (statusFilter !== "ALL") {
      if (statusFilter === "BLANK" && p.mailStatus !== "") return false;
      if (statusFilter !== "BLANK" && p.mailStatus !== statusFilter) return false;
    }
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      p.participantName.toLowerCase().includes(q) ||
      p.email.toLowerCase().includes(q) ||
      p.certificateId.toLowerCase().includes(q) ||
      p.eventName.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      {/* Top Controls: Service Switcher + Event Selector */}
      <div className="bg-white/[0.03] border border-white/10 rounded-3xl p-6 md:p-8 backdrop-blur-xl space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold flex items-center gap-2">
              <Mail className="w-6 h-6 text-teal-400" />
              Automated Certificate Mailer (50 / Batch)
            </h2>
            <p className="text-xs text-white/50 mt-1">
              Reads Participant Name, Email, Event Name, and Certificate Drive Link from the Certificates sheet and tracks <code className="text-teal-300">mail_status</code> (<code className="text-white/80">0</code> pending, <code className="text-emerald-300">1</code> sent, <code className="text-red-300">-1</code> failed).
            </p>
          </div>
          <button
            onClick={fetchOverview}
            disabled={loading || isSending}
            className="self-start px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold flex items-center gap-2 transition disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
            Refresh Sheet Status
          </button>
        </div>

        {/* Provider Selector */}
        <div>
          <label className="block text-xs font-mono uppercase tracking-wider text-white/50 mb-2">
            1. Choose Mail Delivery Service
          </label>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {(overview?.providers || [
              { id: "brevo", name: "Brevo (Transactional REST API)", configured: false, dailyLimit: 300, note: "Free tier: up to 300 emails/day via HTTPS REST API." },
              { id: "resend", name: "Resend", configured: false, dailyLimit: 100, note: "Free tier: 100 emails/day (3,000/month), uses Batch API." },
            ]).map((p) => {
              const selected = provider === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  disabled={isSending}
                  onClick={() => setProvider(p.id)}
                  className={`text-left p-4 rounded-2xl border transition-all ${
                    selected
                      ? "border-teal-400 bg-teal-500/10 shadow-[0_0_24px_rgba(45,212,191,0.12)]"
                      : "border-white/10 bg-black/30 hover:border-white/25"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-sm text-white">{p.name}</span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-mono uppercase ${
                        p.configured
                          ? "bg-emerald-500/15 text-emerald-300 border border-emerald-500/30"
                          : "bg-amber-500/15 text-amber-300 border border-amber-500/30"
                      }`}
                    >
                      {p.configured ? "Ready" : "Key Missing"}
                    </span>
                  </div>
                  <p className="text-xs text-white/50 mt-1.5">{p.note}</p>
                  {p.senderEmail && (
                    <p className="text-[11px] font-mono text-teal-300/80 mt-1">
                      From: {p.senderEmail}
                    </p>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Event, Template & Batch Size */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-mono uppercase tracking-wider text-white/50 mb-1.5">
              2. Event / Certificate Group
            </label>
            <select
              value={eventKey}
              disabled={isSending}
              onChange={(e) => setEventKey(e.target.value)}
              className="w-full bg-black/60 border border-white/15 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-teal-400"
            >
              <option value="equiz-certificate">E-Quiz (equiz-certificate)</option>
              {(overview?.events || [])
                .filter((ev) => ev.key !== "equiz-certificate")
                .map((ev) => (
                  <option key={ev.key} value={ev.key}>
                    {ev.eventName} ({ev.key})
                  </option>
                ))}
              <option value="ALL">All Events in Sheet</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-mono uppercase tracking-wider text-white/50 mb-1.5">
              3. Mail Template (Modular)
            </label>
            <select
              value={templateOverride}
              disabled={isSending}
              onChange={(e) => setTemplateOverride(e.target.value)}
              className="w-full bg-black/60 border border-white/15 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-teal-400"
            >
              <option value="">Auto-match by Event Template</option>
              {(overview?.templates || []).map((t) => (
                <option key={t.key} value={t.key}>
                  {t.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-mono uppercase tracking-wider text-white/50 mb-1.5">
              4. Batch Size (Max 50)
            </label>
            <input
              type="number"
              min={1}
              max={50}
              disabled={isSending}
              value={batchSize}
              onChange={(e) => setBatchSize(Math.min(50, Math.max(1, Number(e.target.value) || 50)))}
              className="w-full bg-black/60 border border-white/15 rounded-xl px-3.5 py-2.5 text-sm font-mono text-white focus:outline-none focus:border-teal-400"
            />
          </div>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        <StatCard label="Total Rows" value={activeStats.total} tone="neutral" />
        <StatCard label="Pending (0)" value={activeStats.pending} tone="teal" />
        <StatCard label="Sent (1)" value={activeStats.sent} tone="emerald" />
        <StatCard label="Failed (-1)" value={activeStats.failed} tone="red" />
        <StatCard label="Blank mail_status" value={activeStats.uninitialized} tone="amber" />
      </div>

      {/* Initialization & Data Warnings */}
      {(activeStats.uninitialized > 0 ||
        activeStats.missingEmail > 0 ||
        activeStats.missingCertificateUrl > 0) && (
        <div className="p-4 rounded-2xl border border-amber-500/30 bg-amber-500/10 text-amber-200 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="font-semibold text-white flex items-center gap-1.5">
              <AlertCircle className="w-4 h-4 text-amber-400" />
              Sheet Pre-flight Notes
            </p>
            {activeStats.uninitialized > 0 && (
              <p>
                {activeStats.uninitialized} row(s) have an empty <code>mail_status</code> cell. Initialize them to <code>0</code> before sending.
              </p>
            )}
            {activeStats.missingEmail > 0 && (
              <p>{activeStats.missingEmail} row(s) are missing a valid email address and will be skipped.</p>
            )}
            {activeStats.missingCertificateUrl > 0 && (
              <p>{activeStats.missingCertificateUrl} row(s) are missing a Certificate Drive Link and will be skipped.</p>
            )}
          </div>
          {activeStats.uninitialized > 0 && (
            <button
              onClick={handleInitialize}
              disabled={isInitializing || isSending}
              className="shrink-0 px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-black font-bold text-xs flex items-center gap-1.5 transition disabled:opacity-50"
            >
              {isInitializing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
              Initialize mail_status = 0
            </button>
          )}
        </div>
      )}

      {/* Feedback Alerts */}
      {error && (
        <div className="p-4 rounded-2xl bg-red-500/10 border border-red-500/30 text-red-300 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}
      {notice && (
        <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {/* Test + Preview + Bulk Actions */}
      <div className="bg-white/[0.03] border border-white/10 rounded-3xl p-6 space-y-5">
        <div className="flex flex-col md:flex-row gap-3 md:items-center justify-between border-b border-white/10 pb-5">
          <div className="flex-1 flex flex-col sm:flex-row gap-2">
            <input
              type="email"
              value={testEmail}
              onChange={(e) => setTestEmail(e.target.value)}
              placeholder="Test recipient email..."
              className="flex-1 bg-black/50 border border-white/15 rounded-xl px-4 py-2 text-xs font-mono text-white focus:outline-none focus:border-teal-400"
            />
            <button
              onClick={() => handleSingleAction({ testOnly: true })}
              disabled={isSending || !selectedProviderInfo?.configured}
              className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-semibold flex items-center justify-center gap-1.5 transition disabled:opacity-50"
            >
              <Send className="w-3.5 h-3.5" />
              Send Test Email
            </button>
          </div>
          <button
            type="button"
            onClick={() => setShowPreview((v) => !v)}
            className="px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold flex items-center justify-center gap-1.5 transition"
          >
            <Eye className="w-3.5 h-3.5 text-teal-400" />
            {showPreview ? "Hide Email Preview" : "Preview Rendered Email"}
          </button>
        </div>

        {/* Bulk Dispatch Buttons */}
        <div className="flex flex-wrap items-center gap-3">
          <button
            onClick={() => handleSingleAction({ dryRun: true })}
            disabled={isSending || activeStats.pending === 0}
            className="px-4 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/15 text-xs font-semibold text-white/80 flex items-center gap-2 transition disabled:opacity-40"
          >
            Dry Run Next {batchSize}
          </button>

          <button
            onClick={() => handleSingleAction({ includeFailed: false, dryRun: false })}
            disabled={isSending || activeStats.pending === 0 || !selectedProviderInfo?.configured}
            className="px-5 py-2.5 rounded-xl bg-teal-500 hover:bg-teal-400 text-black text-xs font-bold flex items-center gap-2 transition disabled:opacity-40"
          >
            {isSending && !isAutoRunning ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Send className="w-4 h-4" />
            )}
            Send Next {Math.min(batchSize, activeStats.pending || batchSize)} Mails
          </button>

          {!isAutoRunning ? (
            <button
              onClick={handleAutoSendAll}
              disabled={isSending || activeStats.pending === 0 || !selectedProviderInfo?.configured}
              className="px-5 py-2.5 rounded-xl bg-indigo-500 hover:bg-indigo-400 text-white text-xs font-bold flex items-center gap-2 transition disabled:opacity-40"
            >
              <Play className="w-4 h-4" />
              Auto-Send All Pending ({batchSize}/batch)
            </button>
          ) : (
            <button
              onClick={() => {
                stopAutoRef.current = true;
              }}
              className="px-5 py-2.5 rounded-xl bg-red-500 hover:bg-red-400 text-white text-xs font-bold flex items-center gap-2 transition"
            >
              <Pause className="w-4 h-4" />
              Stop After Current Batch
            </button>
          )}

          {activeStats.failed > 0 && (
            <button
              onClick={() => handleSingleAction({ includeFailed: true, dryRun: false })}
              disabled={isSending || !selectedProviderInfo?.configured}
              className="px-4 py-2.5 rounded-xl bg-red-500/20 hover:bg-red-500/30 border border-red-500/30 text-red-200 text-xs font-semibold flex items-center gap-2 transition disabled:opacity-40"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Retry Failed (-1)
            </button>
          )}

          <button
            onClick={handleInitialize}
            disabled={isInitializing || isSending}
            className="ml-auto px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-white/60 hover:text-white text-xs flex items-center gap-1.5 transition"
          >
            <Zap className="w-3.5 h-3.5" />
            Sync/Init Column M
          </button>
        </div>

        {/* Email Preview */}
        {showPreview && overview?.samplePreview && (
          <div className="rounded-2xl border border-white/10 overflow-hidden bg-black">
            <div className="px-4 py-2.5 bg-white/5 border-b border-white/10 text-xs flex flex-wrap items-center justify-between gap-2">
              <span>
                <strong className="text-white/60">Subject:</strong>{" "}
                <span className="text-teal-300">{overview.samplePreview.subject}</span>
              </span>
              <span className="font-mono text-white/40">
                Sample: {overview.samplePreview.participantName} ({overview.samplePreview.certificateId})
              </span>
            </div>
            <iframe
              title="Certificate Email Preview"
              srcDoc={overview.samplePreview.html}
              className="w-full h-[520px] bg-black"
            />
          </div>
        )}
      </div>

      {/* Participant List with Individual Send (0 or -1) */}
      <div className="bg-white/[0.03] border border-white/10 rounded-3xl p-6 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <Users className="w-4 h-4 text-teal-400" />
              Participants List ({filteredParticipants.length})
            </h3>
            <p className="text-xs text-white/50 mt-0.5">
              Rows with <code className="text-teal-300">mail_status = 0</code> or <code className="text-red-300">-1</code> show an individual Send button for testing or targeted retries.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {[
              { id: "ALL", label: "All" },
              { id: "0", label: `Pending (0)` },
              { id: "-1", label: `Failed (-1)` },
              { id: "1", label: `Sent (1)` },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition ${
                  statusFilter === tab.id
                    ? "bg-teal-500 text-black"
                    : "bg-white/5 text-white/70 hover:text-white border border-white/10"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="relative">
          <Search className="w-4 h-4 text-white/40 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by participant name, email, certificate ID, or event..."
            className="w-full bg-black/50 border border-white/15 rounded-xl pl-10 pr-4 py-2 text-xs text-white placeholder:text-white/30 focus:outline-none focus:border-teal-400"
          />
        </div>

        <div className="overflow-x-auto max-h-96 overflow-y-auto border border-white/10 rounded-xl">
          <table className="w-full text-left text-xs">
            <thead className="bg-white/5 text-white/50 font-mono uppercase sticky top-0 z-10">
              <tr>
                <th className="px-3 py-2.5">Row</th>
                <th className="px-3 py-2.5">Participant</th>
                <th className="px-3 py-2.5">Email</th>
                <th className="px-3 py-2.5">Event</th>
                <th className="px-3 py-2.5">Drive Link</th>
                <th className="px-3 py-2.5">mail_status</th>
                <th className="px-3 py-2.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {filteredParticipants.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-white/40">
                    {loading ? "Loading participants..." : "No matching participants found."}
                  </td>
                </tr>
              ) : (
                filteredParticipants.map((p) => {
                  const canSendIndividually =
                    p.sendable && (p.mailStatus === "0" || p.mailStatus === "-1");
                  const isRowSending = sendingCertId === p.certificateId;

                  return (
                    <tr key={p.certificateId} className="hover:bg-white/[0.02]">
                      <td className="px-3 py-2.5 font-mono text-white/40">{p.rowNumber}</td>
                      <td className="px-3 py-2.5">
                        <div className="text-white font-medium">{p.participantName}</div>
                        <div className="text-[10px] font-mono text-white/40">{p.certificateId}</div>
                      </td>
                      <td className="px-3 py-2.5 font-mono text-white/70">
                        {p.email || <span className="text-red-400">Missing</span>}
                      </td>
                      <td className="px-3 py-2.5 text-white/70">{p.eventName}</td>
                      <td className="px-3 py-2.5">
                        {p.certificateUrl ? (
                          <a
                            href={p.certificateUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-teal-400 hover:underline font-mono"
                          >
                            Open <ExternalLink className="w-3 h-3" />
                          </a>
                        ) : (
                          <span className="text-red-400">Missing</span>
                        )}
                      </td>
                      <td className="px-3 py-2.5 font-mono">
                        <MailStatusBadge value={p.mailStatus} />
                      </td>
                      <td className="px-3 py-2.5 text-right">
                        {canSendIndividually ? (
                          <button
                            type="button"
                            onClick={() => handleSendOne(p)}
                            disabled={
                              isSending ||
                              Boolean(sendingCertId) ||
                              !selectedProviderInfo?.configured
                            }
                            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition disabled:opacity-40 ${
                              p.mailStatus === "-1"
                                ? "bg-red-500/20 hover:bg-red-500/30 text-red-200 border border-red-500/30"
                                : "bg-teal-500 hover:bg-teal-400 text-black"
                            }`}
                          >
                            {isRowSending ? (
                              <Loader2 className="w-3 h-3 animate-spin" />
                            ) : (
                              <Send className="w-3 h-3" />
                            )}
                            {p.mailStatus === "-1" ? "Retry" : "Send"}
                          </button>
                        ) : p.mailStatus === "1" ? (
                          <span className="text-emerald-400 font-semibold">Sent</span>
                        ) : p.mailStatus === "" ? (
                          <span className="text-amber-300/80 text-[11px]">Init to 0 first</span>
                        ) : (
                          <span className="text-white/40 text-[11px]">
                            {p.invalidReason || p.mailStatus}
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Batch Logs */}
      {(lastSummary || batchLogs.length > 0) && (
        <div className="bg-white/[0.03] border border-white/10 rounded-3xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-white">Recent Batch Dispatch Log</h3>
            {lastSummary && (
              <span className="text-xs font-mono text-white/50">
                Last run: {lastSummary.provider.toUpperCase()} • {lastSummary.sentCount} sent / {lastSummary.failedCount} failed / {lastSummary.revertedCount} reverted
              </span>
            )}
          </div>
          <div className="overflow-x-auto max-h-80 overflow-y-auto border border-white/10 rounded-xl">
            <table className="w-full text-left text-xs">
              <thead className="bg-white/5 text-white/50 font-mono uppercase sticky top-0">
                <tr>
                  <th className="px-3 py-2">Row</th>
                  <th className="px-3 py-2">Name</th>
                  <th className="px-3 py-2">Email</th>
                  <th className="px-3 py-2">Event</th>
                  <th className="px-3 py-2">mail_status</th>
                  <th className="px-3 py-2">Result</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {batchLogs.map((item, idx) => (
                  <tr key={`${item.certificateId}-${idx}`} className="hover:bg-white/[0.02]">
                    <td className="px-3 py-2 font-mono text-white/40">{item.rowNumber}</td>
                    <td className="px-3 py-2 text-white font-medium">{item.participantName}</td>
                    <td className="px-3 py-2 font-mono text-white/70">{item.email}</td>
                    <td className="px-3 py-2 text-white/70">{item.eventName}</td>
                    <td className="px-3 py-2 font-mono">{item.mailStatus}</td>
                    <td className="px-3 py-2">
                      {item.status === "sent" ? (
                        <span className="text-emerald-400 font-semibold">Sent</span>
                      ) : item.status === "skipped" ? (
                        <span className="text-white/50">Dry Run</span>
                      ) : item.status === "reverted" ? (
                        <span className="text-amber-300">{item.error || "Quota Reverted"}</span>
                      ) : (
                        <span className="text-red-400">{item.error || "Failed"}</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

function MailStatusBadge({ value }) {
  if (value === "1") {
    return (
      <span className="px-2 py-0.5 rounded-full text-[10px] bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
        1 (Sent)
      </span>
    );
  }
  if (value === "-1") {
    return (
      <span className="px-2 py-0.5 rounded-full text-[10px] bg-red-500/15 text-red-300 border border-red-500/30">
        -1 (Failed)
      </span>
    );
  }
  if (value === "0") {
    return (
      <span className="px-2 py-0.5 rounded-full text-[10px] bg-teal-500/15 text-teal-300 border border-teal-500/30">
        0 (Pending)
      </span>
    );
  }
  if (value === "SENDING") {
    return (
      <span className="px-2 py-0.5 rounded-full text-[10px] bg-indigo-500/15 text-indigo-300 border border-indigo-500/30">
        SENDING
      </span>
    );
  }
  return (
    <span className="px-2 py-0.5 rounded-full text-[10px] bg-amber-500/15 text-amber-300 border border-amber-500/30">
      Blank
    </span>
  );
}

function StatCard({ label, value, tone }) {
  const colors = {
    neutral: "border-white/10 bg-white/[0.03] text-white",
    teal: "border-teal-500/30 bg-teal-500/10 text-teal-300",
    emerald: "border-emerald-500/30 bg-emerald-500/10 text-emerald-300",
    red: "border-red-500/30 bg-red-500/10 text-red-300",
    amber: "border-amber-500/30 bg-amber-500/10 text-amber-300",
  };
  return (
    <div className={`p-4 rounded-2xl border ${colors[tone] || colors.neutral}`}>
      <p className="text-[11px] font-mono uppercase tracking-wider text-white/50">{label}</p>
      <p className="text-2xl font-extrabold mt-1">{value}</p>
    </div>
  );
}
