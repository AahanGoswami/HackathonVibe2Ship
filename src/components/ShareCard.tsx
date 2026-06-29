import { useEffect, useState } from "react";
import { X, Download, Share2 } from "lucide-react";
import type { Issue } from "../types";
import { generateCivicCard, type CivicCardResult } from "../lib/civicCard";
import { toast } from "../lib/bus";
import { Spinner } from "./ui";

/**
 * Modal that renders a shareable "civic card" image for an issue and lets the
 * user download it or push it through the native share sheet (with the image
 * file attached when the platform supports it).
 */
export function ShareCard({ issue, onClose }: { issue: Issue; onClose: () => void }) {
  const [card, setCard] = useState<CivicCardResult | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    let alive = true;
    let made: CivicCardResult | null = null;
    generateCivicCard(issue)
      .then((res) => {
        if (!alive) {
          URL.revokeObjectURL(res.url);
          return;
        }
        made = res;
        setCard(res);
      })
      .catch(() => {
        if (alive) setError(true);
      });
    return () => {
      alive = false;
      if (made) URL.revokeObjectURL(made.url);
    };
  }, [issue]);

  function download() {
    if (!card) return;
    const a = document.createElement("a");
    a.href = card.url;
    a.download = `civiclens-${issue.id}.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    toast({ title: "Card saved to your device", kind: "success" });
  }

  async function shareImage() {
    if (!card) return;
    const file = new File([card.blob], `civiclens-${issue.id}.png`, { type: "image/png" });
    const nav = navigator as Navigator & {
      canShare?: (data: ShareData) => boolean;
      share?: (data: ShareData) => Promise<void>;
    };
    try {
      if (nav.share && nav.canShare?.({ files: [file] })) {
        await nav.share({ files: [file], title: "CivicLens", text: issue.title });
      } else {
        download();
      }
    } catch {
      /* user dismissed the share sheet */
    }
  }

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
      <button
        aria-label="Close"
        onClick={onClose}
        className="absolute inset-0 bg-slate-900/50 backdrop-blur-sm"
      />
      <div className="animate-pop relative z-10 w-full max-w-sm overflow-hidden rounded-3xl bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
          <p className="text-sm font-extrabold text-slate-900">Share civic card</p>
          <button
            onClick={onClose}
            aria-label="Close"
            className="rounded-full p-1.5 text-slate-400 transition hover:bg-slate-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex aspect-square items-center justify-center bg-slate-50">
          {error ? (
            <p className="px-6 text-center text-sm text-slate-500">
              Couldn't generate the card on this device.
            </p>
          ) : card ? (
            <img
              src={card.url}
              alt="Generated civic card"
              className="animate-fade-in-up h-full w-full object-contain"
            />
          ) : (
            <div className="flex flex-col items-center gap-2 text-slate-400">
              <Spinner className="h-6 w-6" />
              <span className="text-xs font-medium">Designing your card…</span>
            </div>
          )}
        </div>

        <div className="grid grid-cols-2 gap-2 p-3">
          <button
            onClick={download}
            disabled={!card}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-slate-100 py-2.5 text-sm font-semibold text-slate-700 transition active:scale-95 disabled:opacity-50"
          >
            <Download className="h-4 w-4" /> Save
          </button>
          <button
            onClick={() => void shareImage()}
            disabled={!card}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 py-2.5 text-sm font-semibold text-white transition active:scale-95 disabled:opacity-50"
          >
            <Share2 className="h-4 w-4" /> Share
          </button>
        </div>
      </div>
    </div>
  );
}
