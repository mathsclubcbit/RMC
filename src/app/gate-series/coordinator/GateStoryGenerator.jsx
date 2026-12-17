"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import toast from "react-hot-toast";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  Loader2,
  RefreshCw,
  Share2,
} from "lucide-react";
import { getTodayIST } from "@/lib/gate-series/constants";

const W = 1080;
const H = 1920;

function wrapLines(ctx, text, maxWidth) {
  if (!text) return [];
  const paragraphs = String(text).split(/\r?\n/);
  const lines = [];
  for (const para of paragraphs) {
    const words = para.trim().split(/\s+/);
    let current = "";
    for (const word of words) {
      if (!word) continue;
      const test = current ? `${current} ${word}` : word;
      if (ctx.measureText(test).width > maxWidth && current) {
        lines.push(current);
        current = word;
      } else {
        current = test;
      }
    }
    if (current) lines.push(current);
  }
  return lines;
}

function drawCornerBrackets(ctx, x, y, w, h, len = 56, thickness = 5) {
  ctx.strokeStyle = "#E5B22A";
  ctx.lineWidth = thickness;
  ctx.lineCap = "square";

  // Top-left
  ctx.beginPath();
  ctx.moveTo(x, y + len);
  ctx.lineTo(x, y);
  ctx.lineTo(x + len, y);
  ctx.stroke();

  // Top-right
  ctx.beginPath();
  ctx.moveTo(x + w - len, y);
  ctx.lineTo(x + w, y);
  ctx.lineTo(x + w, y + len);
  ctx.stroke();

  // Bottom-left
  ctx.beginPath();
  ctx.moveTo(x, y + h - len);
  ctx.lineTo(x, y + h);
  ctx.lineTo(x + len, y + h);
  ctx.stroke();

  // Bottom-right
  ctx.beginPath();
  ctx.moveTo(x + w - len, y + h);
  ctx.lineTo(x + w, y + h);
  ctx.lineTo(x + w, y + h - len);
  ctx.stroke();
}

export default function GateStoryGenerator({ initialDate }) {
  const [date, setDate] = useState(initialDate || getTodayIST());
  const [aptitudeItems, setAptitudeItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeIdx, setActiveIdx] = useState(0);
  const [downloading, setDownloading] = useState(false);
  const [copied, setCopied] = useState(false);

  const canvasRef = useRef(null);
  const logoRef = useRef(null);
  const qImgRef = useRef(null);

  const loadAptitude = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/gate-series/coordinator/daily?date=${date}`);
      const data = await res.json();
      if (res.ok) {
        const generalOnly = (data.items || [])
          .filter((item) => item.paper_code === "GENERAL" && item.question)
          .sort((a, b) => a.slot_order - b.slot_order);
        setAptitudeItems(generalOnly);
        setActiveIdx(0);
      }
    } finally {
      setLoading(false);
    }
  }, [date]);

  useEffect(() => {
    loadAptitude();
  }, [loadAptitude]);

  const currentItem = aptitudeItems[activeIdx] || null;
  const currentQ = currentItem?.question || null;

  const drawCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // 1. Deep black background + subtle warm radial glow
    ctx.fillStyle = "#060606";
    ctx.fillRect(0, 0, W, H);

    const glow = ctx.createRadialGradient(W * 0.5, H * 0.42, 60, W * 0.5, H * 0.42, 760);
    glow.addColorStop(0, "rgba(229, 178, 42, 0.07)");
    glow.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);

    // 2. Decorative side diamond outlines (matching template)
    ctx.save();
    ctx.strokeStyle = "rgba(229, 178, 42, 0.55)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-20, 740);
    ctx.lineTo(75, 675);
    ctx.lineTo(35, 840);
    ctx.lineTo(-20, 880);
    ctx.closePath();
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(W + 20, 1260);
    ctx.lineTo(990, 1340);
    ctx.lineTo(990, 1450);
    ctx.lineTo(W + 20, 1370);
    ctx.closePath();
    ctx.stroke();
    ctx.restore();

    // 3. Bottom diagonal gold beams (matching template)
    ctx.save();
    const beam1 = ctx.createLinearGradient(0, 1650, 460, H);
    beam1.addColorStop(0, "rgba(229, 178, 42, 0.05)");
    beam1.addColorStop(1, "rgba(229, 178, 42, 0.42)");
    ctx.fillStyle = beam1;
    ctx.beginPath();
    ctx.moveTo(0, 1660);
    ctx.lineTo(520, H);
    ctx.lineTo(340, H);
    ctx.lineTo(0, 1760);
    ctx.closePath();
    ctx.fill();

    const beam2 = ctx.createLinearGradient(580, H, W, 1600);
    beam2.addColorStop(0, "rgba(245, 184, 46, 0.95)");
    beam2.addColorStop(1, "rgba(212, 160, 23, 0.65)");
    ctx.fillStyle = beam2;
    ctx.beginPath();
    ctx.moveTo(560, H);
    ctx.lineTo(W, 1630);
    ctx.lineTo(W, 1740);
    ctx.lineTo(720, H);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // 4. Header: RMC Logo + RAMANUJAN MATH CLUB / PRESENTS
    if (logoRef.current) {
      ctx.drawImage(logoRef.current, 92, 96, 132, 132);
    }
    ctx.fillStyle = "#E8E8E8";
    ctx.textAlign = "left";
    ctx.font = "600 40px Georgia, 'Times New Roman', serif";
    ctx.fillText("RAMANUJAN MATH CLUB", 252, 154);

    ctx.fillStyle = "#D4D4D4";
    ctx.textAlign = "center";
    ctx.font = "600 28px Georgia, 'Times New Roman', serif";
    ctx.fillText("PRESENTS", 580, 212);

    // 5. Title: GATE SERIES
    ctx.fillStyle = "#FFFFFF";
    ctx.textAlign = "center";
    ctx.font = "700 108px Georgia, 'Times New Roman', serif";
    ctx.fillText("GATE SERIES", W / 2, 344);

    // 6. DAILY QUESTION + Gold Divider
    const cardX = 88;
    const cardW = W - cardX * 2;
    ctx.fillStyle = "#F5B82E";
    ctx.textAlign = "left";
    ctx.font = "800 38px 'Segoe UI', Arial, sans-serif";
    ctx.fillText("DAILY QUESTION", cardX, 456);

    ctx.strokeStyle = "#E5B22A";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(cardX, 488);
    ctx.lineTo(cardX + cardW, 488);
    ctx.stroke();

    // 7. Question Card + Corner Brackets
    const cardY = 538;
    const hasImage = Boolean(qImgRef.current);
    const cardH = hasImage ? 1020 : 720;

    ctx.fillStyle = "#161616";
    ctx.fillRect(cardX, cardY, cardW, cardH);
    drawCornerBrackets(ctx, cardX, cardY, cardW, cardH, 62, 5);

    // Question number label (Q. 01 .. Q. 05)
    const qNumStr = `Q. ${String((currentItem?.slot_order || activeIdx + 1)).padStart(2, "0")}`;
    ctx.fillStyle = "#F5B82E";
    ctx.textAlign = "left";
    ctx.font = "800 44px 'Segoe UI', Arial, sans-serif";
    ctx.fillText(qNumStr, cardX + 62, cardY + 106);

    // Question text ONLY (no options!)
    const qText = currentQ?.question || "No Daily Aptitude question published for this date.";
    const textMaxW = cardW - 124;
    const textAreaH = hasImage ? 380 : cardH - 190;

    let fontSize = 46;
    let lines = [];
    while (fontSize >= 26) {
      ctx.font = `700 ${fontSize}px Georgia, 'Times New Roman', serif`;
      lines = wrapLines(ctx, qText, textMaxW);
      const lineH = fontSize * 1.32;
      if (lines.length * lineH <= textAreaH) break;
      fontSize -= 2;
    }

    ctx.fillStyle = "#FFFFFF";
    ctx.font = `700 ${fontSize}px Georgia, 'Times New Roman', serif`;
    const lineH = fontSize * 1.32;
    let curY = cardY + 196;
    for (const line of lines) {
      if (curY > cardY + 146 + textAreaH) break;
      ctx.fillText(line, cardX + 62, curY);
      curY += lineH;
    }

    // Optional Question Figure inside card
    if (qImgRef.current) {
      const img = qImgRef.current;
      const boxX = cardX + 62;
      const boxY = Math.max(curY + 24, cardY + 460);
      const boxW = cardW - 124;
      const boxH = cardY + cardH - boxY - 44;
      if (boxH > 120) {
        ctx.fillStyle = "#FFFFFF";
        ctx.beginPath();
        ctx.roundRect(boxX, boxY, boxW, boxH, 16);
        ctx.fill();

        const pad = 18;
        const availW = boxW - pad * 2;
        const availH = boxH - pad * 2;
        const scale = Math.min(availW / img.width, availH / img.height, 1.5);
        const drawW = img.width * scale;
        const drawH = img.height * scale;
        const drawX = boxX + (boxW - drawW) / 2;
        const drawY = boxY + (boxH - drawH) / 2;
        ctx.drawImage(img, drawX, drawY, drawW, drawH);
      }
    }
  }, [activeIdx, currentItem, currentQ]);

  // Load RMC Logo once
  useEffect(() => {
    const img = new Image();
    img.src = "/full logo.png";
    img.onload = () => {
      logoRef.current = img;
      drawCanvas();
    };
    img.onerror = () => drawCanvas();
  }, [drawCanvas]);

  // Load Question Figure whenever active question changes
  useEffect(() => {
    if (!currentQ?.image_url) {
      qImgRef.current = null;
      drawCanvas();
      return;
    }
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.src = currentQ.image_url;
    img.onload = () => {
      qImgRef.current = img;
      drawCanvas();
    };
    img.onerror = () => {
      qImgRef.current = null;
      drawCanvas();
    };
  }, [currentQ?.image_url, drawCanvas]);

  useEffect(() => {
    drawCanvas();
  }, [drawCanvas]);

  const fileName = `RMC-GATE-Series-${date}-Aptitude-Q${String(
    currentItem?.slot_order || activeIdx + 1
  ).padStart(2, "0")}.png`;

  const handleDownload = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    setDownloading(true);
    try {
      const link = document.createElement("a");
      link.download = fileName;
      link.href = canvas.toDataURL("image/png");
      link.click();
      toast.success("Story card downloaded");
    } finally {
      setTimeout(() => setDownloading(false), 1200);
    }
  };

  const handleShareStory = async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.toBlob(async (blob) => {
      if (!blob) return;
      const file = new File([blob], fileName, { type: "image/png" });
      if (navigator.share && navigator.canShare?.({ files: [file] })) {
        try {
          await navigator.share({
            files: [file],
            title: "RMC GATE Series — Daily Question",
            text: `GATE Series Daily Aptitude Question (${date})`,
          });
          return;
        } catch (err) {
          if (err?.name === "AbortError") return;
        }
      }
      // Fallback for desktop browsers that don't support sharing image files
      handleDownload();
      toast("Native story share isn't supported on this browser — downloaded PNG instead.", {
        icon: "📲",
      });
    }, "image/png");
  };

  const handleCopy = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.toBlob(async (blob) => {
      if (!blob) return;
      try {
        await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
        setCopied(true);
        toast.success("Story image copied to clipboard");
        setTimeout(() => setCopied(false), 2000);
      } catch {
        toast.error("Clipboard copy not supported here — use Download PNG.");
      }
    }, "image/png");
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left Controls */}
      <div className="lg:col-span-6 bg-white/[0.03] border border-white/10 rounded-2xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-white">
              Daily Aptitude Story Card (9:16)
            </h2>
            <p className="text-xs text-white/55 mt-0.5">
              Fetches daily GENERAL (Aptitude) questions into the 1080×1920 story template (question only, no options).
            </p>
          </div>
          <div className="flex items-center gap-2">
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="bg-black/50 border border-white/15 rounded-xl px-3 py-2 text-xs font-mono text-white"
            />
            <button
              type="button"
              onClick={loadAptitude}
              className="p-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-white/75"
              title="Refresh daily aptitude questions"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
            </button>
          </div>
        </div>

        {loading ? (
          <div className="py-10 flex items-center justify-center gap-2 text-xs text-white/50">
            <Loader2 className="w-4 h-4 animate-spin" /> Loading daily aptitude questions...
          </div>
        ) : aptitudeItems.length === 0 ? (
          <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/25 text-xs text-amber-200">
            No GENERAL (Aptitude) questions published for <strong>{date}</strong> yet. Publish or manually assign them in the Daily Publisher tab first.
          </div>
        ) : (
          <>
            {/* Q.01..Q.05 Selector */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-mono uppercase tracking-wider text-white/50">
                  Select Aptitude Question ({aptitudeItems.length})
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={activeIdx === 0}
                    onClick={() => setActiveIdx((i) => Math.max(0, i - 1))}
                    className="p-1.5 rounded-lg bg-white/5 border border-white/10 disabled:opacity-30"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={activeIdx >= aptitudeItems.length - 1}
                    onClick={() => setActiveIdx((i) => Math.min(aptitudeItems.length - 1, i + 1))}
                    className="p-1.5 rounded-lg bg-white/5 border border-white/10 disabled:opacity-30"
                  >
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                {aptitudeItems.map((item, idx) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveIdx(idx)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-mono border transition ${
                      idx === activeIdx
                        ? "bg-amber-400 text-black border-amber-400 font-bold"
                        : "bg-black/40 border-white/10 text-white/75 hover:border-white/25"
                    }`}
                  >
                    Q.{String(item.slot_order || idx + 1).padStart(2, "0")}
                  </button>
                ))}
              </div>
            </div>

            {/* Active Question Preview Text */}
            <div className="p-4 rounded-xl bg-black/40 border border-white/10 space-y-1.5 text-xs">
              <div className="flex items-center gap-2 text-[10px] font-mono text-amber-300">
                <span>{currentQ?.subject}</span>
                {currentQ?.image_url ? (
                  <span className="px-1.5 py-0.5 rounded bg-amber-500/15 border border-amber-500/30">
                    HAS FIGURE
                  </span>
                ) : null}
              </div>
              <p className="text-white/90 leading-relaxed">{currentQ?.question}</p>
            </div>

            {/* Actions: Download & Share */}
            <div className="flex flex-wrap gap-2.5 pt-1">
              <button
                type="button"
                onClick={handleDownload}
                disabled={downloading}
                className="flex-1 min-w-[150px] px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-black font-bold text-xs flex items-center justify-center gap-2 transition"
              >
                <Download className="w-4 h-4" />
                {downloading ? "Downloading..." : "Download PNG"}
              </button>
              <button
                type="button"
                onClick={handleShareStory}
                className="flex-1 min-w-[150px] px-4 py-2.5 rounded-xl bg-teal-400 hover:bg-teal-300 text-black font-bold text-xs flex items-center justify-center gap-2 transition"
              >
                <Share2 className="w-4 h-4" />
                Share to Story
              </button>
              <button
                type="button"
                onClick={handleCopy}
                className="px-4 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/15 text-xs text-white flex items-center justify-center gap-2 transition"
              >
                {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                {copied ? "Copied" : "Copy"}
              </button>
            </div>
          </>
        )}
      </div>

      {/* Right Live 1080x1920 Preview */}
      <div className="lg:col-span-6 flex flex-col items-center">
        <div className="w-full max-w-[340px] rounded-2xl overflow-hidden border border-white/15 bg-black shadow-2xl">
          <canvas
            ref={canvasRef}
            width={W}
            height={H}
            className="w-full h-auto block"
          />
        </div>
        <p className="text-[11px] font-mono text-white/40 mt-2">
          1080 × 1920 Instagram Story Preview · Question Only
        </p>
      </div>
    </div>
  );
}
