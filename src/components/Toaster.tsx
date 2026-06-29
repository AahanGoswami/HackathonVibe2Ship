import { useEffect, useRef, useState } from "react";
import { Sparkles, Award, CheckCircle2, Info } from "lucide-react";
import { TOAST_EVENT, type ToastInput, type ToastKind } from "../lib/bus";
import { cn } from "../lib/format";
import { Confetti } from "./Confetti";

interface ToastItem extends ToastInput {
  id: number;
}

let seq = 0;

const TONE: Record<ToastKind, { bg: string; icon: typeof Sparkles }> = {
  points: { bg: "bg-emerald-100 text-emerald-600", icon: Sparkles },
  badge: { bg: "bg-amber-100 text-amber-600", icon: Award },
  success: { bg: "bg-emerald-100 text-emerald-600", icon: CheckCircle2 },
  info: { bg: "bg-slate-100 text-slate-600", icon: Info },
};

/**
 * Global notification surface. Listens on the window event bus and renders a
 * stack of celebratory toasts (points, badge unlocks, level-ups) plus a shared
 * confetti burst for milestone moments.
 */
export function Toaster() {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [celebrate, setCelebrate] = useState(false);
  const celebrateTimer = useRef<number | null>(null);

  useEffect(() => {
    const onToast = (e: Event) => {
      const detail = (e as CustomEvent<ToastInput>).detail;
      if (!detail?.title) return;
      const id = ++seq;
      setToasts((list) => [...list, { ...detail, id }].slice(-3));
      window.setTimeout(() => {
        setToasts((list) => list.filter((t) => t.id !== id));
      }, 3600);

      if (detail.celebrate) {
        setCelebrate(false);
        requestAnimationFrame(() => setCelebrate(true));
        if (celebrateTimer.current) window.clearTimeout(celebrateTimer.current);
        celebrateTimer.current = window.setTimeout(() => setCelebrate(false), 2600);
      }
    };

    window.addEventListener(TOAST_EVENT, onToast);
    return () => {
      window.removeEventListener(TOAST_EVENT, onToast);
      if (celebrateTimer.current) window.clearTimeout(celebrateTimer.current);
    };
  }, []);

  return (
    <>
      <div className="pointer-events-none absolute inset-x-0 top-3 z-[65] flex flex-col items-center gap-2 px-4">
        {toasts.map((t) => {
          const tone = TONE[t.kind ?? "info"];
          const Icon = tone.icon;
          return (
            <div
              key={t.id}
              className="animate-toast-in pointer-events-auto flex w-full max-w-sm items-center gap-3 rounded-2xl border border-white/70 bg-white/95 px-3.5 py-2.5 shadow-[0_16px_40px_-16px_rgba(2,44,34,0.45)] backdrop-blur"
            >
              <span className={cn("flex h-9 w-9 shrink-0 items-center justify-center rounded-full", tone.bg)}>
                <Icon className="h-[18px] w-[18px]" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-bold text-slate-900">{t.title}</p>
                {t.message && <p className="truncate text-xs text-slate-500">{t.message}</p>}
              </div>
            </div>
          );
        })}
      </div>
      <Confetti run={celebrate} />
    </>
  );
}
