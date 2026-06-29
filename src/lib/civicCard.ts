import type { Issue } from "../types";
import { CATEGORIES, STATUSES, CITY_NAME } from "./constants";

export interface CivicCardResult {
  url: string;
  blob: Blob;
}

/** Rounded-rectangle path (manual, so we don't depend on ctx.roundRect support). */
function rr(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function wrap(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number,
): string[] {
  const words = text.trim().split(/\s+/);
  const all: string[] = [];
  let cur = "";
  for (const w of words) {
    const test = cur ? `${cur} ${w}` : w;
    if (ctx.measureText(test).width > maxWidth && cur) {
      all.push(cur);
      cur = w;
    } else {
      cur = test;
    }
  }
  if (cur) all.push(cur);
  if (all.length <= maxLines) return all;
  const lines = all.slice(0, maxLines);
  let last = lines[maxLines - 1];
  while (last.length && ctx.measureText(`${last}…`).width > maxWidth) last = last.slice(0, -1);
  lines[maxLines - 1] = `${last.trim()}…`;
  return lines;
}

function severityHex(s: number): string {
  if (s >= 80) return "#dc2626";
  if (s >= 60) return "#ea580c";
  if (s >= 40) return "#d97706";
  return "#059669";
}

const FONT = "Inter, system-ui, -apple-system, sans-serif";

/**
 * Render a polished, shareable 1080×1080 "civic card" PNG for an issue —
 * a Spotify-Wrapped-style social image generated entirely on a canvas.
 */
export function generateCivicCard(issue: Issue): Promise<CivicCardResult> {
  return new Promise((resolve, reject) => {
    const S = 1080;
    const canvas = document.createElement("canvas");
    canvas.width = S;
    canvas.height = S;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      reject(new Error("Canvas not supported"));
      return;
    }

    // Background gradient + soft glows
    const g = ctx.createLinearGradient(0, 0, S, S);
    g.addColorStop(0, "#059669");
    g.addColorStop(0.5, "#0d9488");
    g.addColorStop(1, "#0891b2");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, S, S);
    ctx.globalAlpha = 0.14;
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(S * 0.92, S * 0.07, 230, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(S * 0.05, S * 0.97, 190, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;

    // Wordmark
    ctx.beginPath();
    ctx.arc(96, 122, 16, 0, Math.PI * 2);
    ctx.fillStyle = "#a7f3d0";
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
    ctx.font = `800 52px ${FONT}`;
    ctx.fillText("CivicLens", 124, 140);
    ctx.font = `700 21px ${FONT}`;
    ctx.fillStyle = "rgba(255,255,255,0.82)";
    ctx.fillText("C I V I C   I N T E L L I G E N C E", 126, 176);

    // Status pill (top-right)
    const st = STATUSES[issue.status];
    ctx.font = `800 26px ${FONT}`;
    const stText = st.label.toUpperCase();
    const stW = ctx.measureText(stText).width + 56;
    rr(ctx, S - 72 - stW, 98, stW, 56, 28);
    ctx.fillStyle = "rgba(255,255,255,0.20)";
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(stText, S - 72 - stW / 2, 128);

    // White panel
    const px = 72;
    const py = 300;
    const pw = S - 144;
    const ph = 600;
    ctx.save();
    ctx.shadowColor = "rgba(2,44,34,0.35)";
    ctx.shadowBlur = 60;
    ctx.shadowOffsetY = 24;
    rr(ctx, px, py, pw, ph, 48);
    ctx.fillStyle = "#ffffff";
    ctx.fill();
    ctx.restore();

    const cx = px + 56;
    const innerW = pw - 112;
    let cy = py + 56;

    // Category pill
    const cat = CATEGORIES[issue.category] ?? CATEGORIES.other;
    ctx.font = `800 25px ${FONT}`;
    const catText = cat.label.toUpperCase();
    const catW = ctx.measureText(catText).width + 48;
    rr(ctx, cx, cy, catW, 50, 25);
    ctx.fillStyle = `${cat.hex}22`;
    ctx.fill();
    ctx.fillStyle = cat.hex;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(catText, cx + 24, cy + 26);
    cy += 50 + 48;

    // Title
    ctx.fillStyle = "#0f172a";
    ctx.font = `800 60px ${FONT}`;
    ctx.textBaseline = "alphabetic";
    for (const line of wrap(ctx, issue.title, innerW, 3)) {
      ctx.fillText(line, cx, cy + 52);
      cy += 76;
    }
    cy += 26;

    // Severity bar
    ctx.font = `700 24px ${FONT}`;
    ctx.fillStyle = "#64748b";
    ctx.fillText("SEVERITY", cx, cy);
    ctx.textAlign = "right";
    ctx.fillStyle = severityHex(issue.severity);
    ctx.font = `800 26px ${FONT}`;
    ctx.fillText(`${issue.severity}/100`, cx + innerW, cy);
    ctx.textAlign = "left";
    cy += 24;
    rr(ctx, cx, cy, innerW, 18, 9);
    ctx.fillStyle = "#eef2f6";
    ctx.fill();
    rr(ctx, cx, cy, Math.max(18, (innerW * issue.severity) / 100), 18, 9);
    ctx.fillStyle = severityHex(issue.severity);
    ctx.fill();
    cy += 18 + 52;

    // Location
    ctx.fillStyle = "#475569";
    ctx.font = `500 30px ${FONT}`;
    for (const line of wrap(ctx, `${issue.address} · ${issue.ward}`, innerW, 2)) {
      ctx.fillText(line, cx, cy);
      cy += 42;
    }

    // Divider + stats
    const dy = py + ph - 150;
    ctx.strokeStyle = "#e2e8f0";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx, dy);
    ctx.lineTo(cx + innerW, dy);
    ctx.stroke();

    const statY = dy + 64;
    const stat = (label: string, value: number, sx: number) => {
      ctx.textAlign = "left";
      ctx.fillStyle = "#0f172a";
      ctx.font = `800 40px ${FONT}`;
      ctx.fillText(String(value), sx, statY);
      ctx.fillStyle = "#94a3b8";
      ctx.font = `600 21px ${FONT}`;
      ctx.fillText(label, sx, statY + 34);
    };
    stat("UPVOTES", issue.upvotes, cx);
    stat("CONFIRMED", issue.confirmations, cx + innerW * 0.36);
    stat("COMMENTS", issue.comments.length, cx + innerW * 0.72);

    // Footer
    ctx.fillStyle = "rgba(255,255,255,0.92)";
    ctx.font = `700 30px ${FONT}`;
    ctx.textAlign = "center";
    ctx.fillText(`Spotted & reported via CivicLens · ${CITY_NAME}`, S / 2, py + ph + 88);
    ctx.textAlign = "left";

    canvas.toBlob((blob) => {
      if (!blob) {
        reject(new Error("Failed to render card"));
        return;
      }
      resolve({ url: URL.createObjectURL(blob), blob });
    }, "image/png");
  });
}
