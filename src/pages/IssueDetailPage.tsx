import { useMemo, useState, type ReactNode } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  ThumbsUp,
  Users,
  MapPin,
  Building2,
  Wrench,
  Clock,
  FileText,
  Copy,
  Check,
  Send,
  Sparkles,
  PartyPopper,
  ChevronRight,
  Share2,
  ImageDown,
  Languages,
  Milestone,
  Megaphone,
} from "lucide-react";
import { useApp } from "../context/app-context";
import type { EscalationStep } from "../types";
import { CATEGORIES, STATUS_ORDER, STATUSES, slaForSeverity } from "../lib/constants";
import { cn, timeAgo } from "../lib/format";
import { StatusBadge } from "../components/StatusBadge";
import { SeverityMeter } from "../components/SeverityMeter";
import { CategoryTile } from "../components/CategoryIcon";
import { VerificationBar } from "../components/VerificationBar";
import { VideoPlayer } from "../components/VideoPlayer";
import { Confetti } from "../components/Confetti";
import { ShareCard } from "../components/ShareCard";
import { Avatar, Spinner } from "../components/ui";
import {
  draftComplaint,
  escalationPlan,
  generateImpactStory,
  translateComplaint,
} from "../services/gemini";

/** Regional Indian languages offered for one-tap complaint translation. */
const LANGS = [
  { code: "hi", label: "हिन्दी" },
  { code: "kn", label: "ಕನ್ನಡ" },
  { code: "ta", label: "தமிழ்" },
  { code: "te", label: "తెలుగు" },
  { code: "bn", label: "বাংলা" },
  { code: "mr", label: "मराठी" },
];

export function IssueDetailPage() {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const banner = location.state as { merged?: boolean; created?: boolean } | null;

  const { getIssue, upvote, confirmSighting, advanceStatus, addComment, setDraft, setImpactStory } =
    useApp();
  const issue = getIssue(id);

  const [drafting, setDrafting] = useState(false);
  const [storying, setStorying] = useState(false);
  const [copied, setCopied] = useState(false);
  const [comment, setComment] = useState("");
  const [celebrate, setCelebrate] = useState(false);
  const [shared, setShared] = useState(false);
  const [showCard, setShowCard] = useState(false);
  const [translateLang, setTranslateLang] = useState<string | null>(null);
  const [translated, setTranslated] = useState<string | null>(null);
  const [translating, setTranslating] = useState(false);
  const [transCopied, setTransCopied] = useState(false);
  const [steps, setSteps] = useState<EscalationStep[] | null>(null);
  const [escalating, setEscalating] = useState(false);

  const completed = useMemo(
    () => new Set(issue?.statusHistory.map((s) => s.status)),
    [issue],
  );

  if (!issue) {
    return (
      <div className="py-20 text-center">
        <p className="text-slate-500">Issue not found.</p>
        <button onClick={() => navigate("/")} className="mt-3 text-sm font-semibold text-emerald-600">
          Back to feed
        </button>
      </div>
    );
  }

  const meta = CATEGORIES[issue.category] ?? CATEGORIES.other;

  async function handleDraft() {
    if (!issue) return;
    setDrafting(true);
    try {
      const { complaint } = await draftComplaint(issue);
      setDraft(issue.id, complaint);
    } finally {
      setDrafting(false);
    }
  }

  async function handleImpact() {
    if (!issue) return;
    setStorying(true);
    try {
      const { story } = await generateImpactStory(issue);
      setImpactStory(issue.id, story);
    } finally {
      setStorying(false);
    }
  }

  function copyComplaint() {
    if (!issue?.draftComplaint) return;
    void navigator.clipboard?.writeText(issue.draftComplaint);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  /** Advance status, celebrating with confetti the moment it reaches Resolved. */
  function handleAdvance() {
    if (!issue) return;
    const willResolve = issue.status === "in_progress";
    advanceStatus(issue.id);
    if (willResolve) {
      setCelebrate(true);
      window.setTimeout(() => setCelebrate(false), 2600);
    }
  }

  async function share() {
    if (!issue) return;
    const text = `${issue.title} — ${issue.address}, ${issue.ward} · ${STATUSES[issue.status].label} on CivicLens`;
    const url = window.location.href;
    try {
      const nav = navigator as Navigator & { share?: (data: ShareData) => Promise<void> };
      if (nav.share) {
        await nav.share({ title: "CivicLens", text, url });
      } else {
        await navigator.clipboard?.writeText(`${text}\n${url}`);
        setShared(true);
        window.setTimeout(() => setShared(false), 1800);
      }
    } catch {
      /* user dismissed the native share sheet — nothing to do */
    }
  }

  async function translateTo(code: string) {
    if (!issue?.draftComplaint) return;
    setTranslateLang(code);
    setTranslated(null);
    setTranslating(true);
    try {
      const { text } = await translateComplaint(issue.draftComplaint, code);
      setTranslated(text);
    } finally {
      setTranslating(false);
    }
  }

  function copyTranslated() {
    if (!translated) return;
    void navigator.clipboard?.writeText(translated);
    setTransCopied(true);
    setTimeout(() => setTransCopied(false), 1800);
  }

  async function loadEscalation() {
    if (!issue) return;
    setEscalating(true);
    try {
      const { steps: plan } = await escalationPlan(issue);
      setSteps(plan);
    } finally {
      setEscalating(false);
    }
  }

  return (
    <div className="space-y-4">
      <Confetti run={celebrate} />
      {showCard && <ShareCard issue={issue} onClose={() => setShowCard(false)} />}

      <div className="flex items-center justify-between">
        <button
          onClick={() => navigate(-1)}
          className="inline-flex items-center gap-1 text-sm font-medium text-slate-500"
        >
          <ArrowLeft className="h-4 w-4" /> Back
        </button>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowCard(true)}
            className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 ring-1 ring-slate-200 transition active:scale-95"
          >
            <ImageDown className="h-3.5 w-3.5" /> Card
          </button>
          <button
            onClick={() => void share()}
            className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 ring-1 ring-slate-200 transition active:scale-95"
          >
            {shared ? (
              <Check className="h-3.5 w-3.5 text-emerald-600" />
            ) : (
              <Share2 className="h-3.5 w-3.5" />
            )}
            {shared ? "Copied" : "Share"}
          </button>
        </div>
      </div>

      {banner?.created && (
        <div className="animate-fade-in-up rounded-xl bg-emerald-50 p-3 text-sm font-medium text-emerald-800">
          ✅ Report submitted! Gemini routed it to <b>{issue.department}</b>.
        </div>
      )}
      {banner?.merged && (
        <div className="animate-fade-in-up rounded-xl bg-blue-50 p-3 text-sm font-medium text-blue-800">
          🙌 A matching report existed nearby — we added your confirmation instead of a duplicate.
        </div>
      )}

      {/* Hero */}
      {issue.mediaType === "video" && issue.mediaId ? (
        <VideoPlayer
          mediaId={issue.mediaId}
          poster={issue.photoUrl}
          className="h-52 w-full rounded-2xl bg-black object-contain"
        />
      ) : issue.photoUrl ? (
        <img src={issue.photoUrl} alt="" className="h-52 w-full rounded-2xl object-cover" />
      ) : (
        <div className="flex h-40 items-center justify-center rounded-2xl bg-slate-100">
          <CategoryTile category={issue.category} size="lg" />
        </div>
      )}

      <div>
        <div className="flex items-start justify-between gap-3">
          <h1 className="text-lg font-extrabold leading-tight text-slate-900">{issue.title}</h1>
          <StatusBadge status={issue.status} />
        </div>
        <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
          <span className={cn("font-semibold", meta.color)}>{meta.label}</span>
          <span>·</span>
          <MapPin className="h-3 w-3" /> <span>{issue.address}</span>
          <span>·</span>
          <span>{timeAgo(issue.createdAt)}</span>
        </div>
      </div>

      {/* Severity */}
      <div className="grid grid-cols-2 gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <SeverityMeter value={issue.severity} label="Severity" />
        <SeverityMeter value={issue.safetyRisk} label="Safety risk" />
        <p className="col-span-2 text-xs text-slate-500">
          Target resolution per severity: <b className="text-slate-700">{slaForSeverity(issue.severity)}</b>
        </p>
      </div>

      <p className="text-sm leading-relaxed text-slate-700">{issue.description}</p>

      {/* Meta */}
      <div className="space-y-2 rounded-2xl border border-slate-200 bg-white p-4 text-sm shadow-sm">
        <MetaRow icon={<Building2 className="h-4 w-4 text-slate-400" />} label="Department">
          {issue.department}
        </MetaRow>
        {issue.recommendedAction && (
          <MetaRow icon={<Wrench className="h-4 w-4 text-slate-400" />} label="Recommended">
            {issue.recommendedAction}
          </MetaRow>
        )}
        {issue.estimatedResolutionDays !== undefined && (
          <MetaRow icon={<Clock className="h-4 w-4 text-slate-400" />} label="Est. fix">
            {issue.estimatedResolutionDays} working day(s)
          </MetaRow>
        )}
      </div>

      {/* Community actions */}
      <div className="flex gap-2">
        <button
          onClick={() => upvote(issue.id)}
          className={cn(
            "flex flex-1 items-center justify-center gap-2 rounded-xl py-3 text-sm font-bold transition active:scale-[0.98]",
            issue.hasUpvoted
              ? "bg-emerald-600 text-white"
              : "bg-white text-slate-700 ring-1 ring-slate-200",
          )}
        >
          <ThumbsUp className="h-4 w-4" /> {issue.upvotes} Upvote
        </button>
        <button
          onClick={() => confirmSighting(issue.id)}
          className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-white py-3 text-sm font-bold text-slate-700 ring-1 ring-slate-200 transition active:scale-[0.98]"
        >
          <Users className="h-4 w-4" /> I see this too ({issue.confirmations})
        </button>
      </div>

      {/* Community verification progress */}
      <VerificationBar issue={issue} />

      {/* Tracking timeline */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-sm font-bold text-slate-800">Tracking</h2>
          {issue.status !== "resolved" && (
            <button
              onClick={handleAdvance}
              className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600"
            >
              Advance status (demo) <ChevronRight className="h-3 w-3" />
            </button>
          )}
        </div>
        <ol className="relative space-y-4 pl-6">
          <span className="absolute left-[7px] top-1 h-[calc(100%-1rem)] w-px bg-slate-200" />
          {STATUS_ORDER.map((s) => {
            const done = completed.has(s);
            const event = issue.statusHistory.find((e) => e.status === s);
            return (
              <li key={s} className="relative">
                <span
                  className={cn(
                    "absolute -left-6 top-0.5 h-3.5 w-3.5 rounded-full ring-2 ring-white",
                    done ? "" : "bg-slate-200",
                  )}
                  style={done ? { background: STATUSES[s].hex } : undefined}
                />
                <p className={cn("text-sm font-semibold", done ? "text-slate-800" : "text-slate-400")}>
                  {STATUSES[s].label}
                </p>
                {event && (
                  <p className="text-xs text-slate-500">
                    {event.note} · {timeAgo(event.at)}
                  </p>
                )}
              </li>
            );
          })}
        </ol>
      </div>

      {/* AI complaint draft */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="mb-2 flex items-center justify-between">
          <h2 className="flex items-center gap-1.5 text-sm font-bold text-slate-800">
            <FileText className="h-4 w-4 text-emerald-600" /> Official complaint draft
          </h2>
          {issue.draftComplaint && (
            <button onClick={copyComplaint} className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600">
              {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? "Copied" : "Copy"}
            </button>
          )}
        </div>
        {issue.draftComplaint ? (
          <>
            <pre className="max-h-64 overflow-y-auto whitespace-pre-wrap rounded-xl bg-slate-50 p-3 font-sans text-xs leading-relaxed text-slate-700">
              {issue.draftComplaint}
            </pre>

            <div className="mt-3 border-t border-slate-100 pt-3">
              <p className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold text-slate-500">
                <Languages className="h-3.5 w-3.5 text-emerald-600" /> Translate for a local-language
                office
              </p>
              <div className="flex flex-wrap gap-1.5">
                {LANGS.map((l) => (
                  <button
                    key={l.code}
                    onClick={() => void translateTo(l.code)}
                    className={cn(
                      "rounded-full px-3 py-1 text-xs font-semibold transition active:scale-95",
                      translateLang === l.code
                        ? "bg-emerald-600 text-white"
                        : "bg-slate-100 text-slate-600 hover:bg-slate-200",
                    )}
                  >
                    {l.label}
                  </button>
                ))}
              </div>
              {translating && (
                <div className="mt-2 flex items-center gap-2 text-xs text-slate-500">
                  <Spinner className="h-3.5 w-3.5 text-emerald-600" /> Translating…
                </div>
              )}
              {translated && !translating && (
                <div className="mt-2">
                  <div className="mb-1 flex items-center justify-between">
                    <span className="text-[11px] font-semibold text-slate-500">
                      {LANGS.find((l) => l.code === translateLang)?.label} translation
                    </span>
                    <button
                      onClick={copyTranslated}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600"
                    >
                      {transCopied ? (
                        <Check className="h-3.5 w-3.5" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                      {transCopied ? "Copied" : "Copy"}
                    </button>
                  </div>
                  <pre className="max-h-64 overflow-y-auto whitespace-pre-wrap rounded-xl bg-emerald-50/60 p-3 font-sans text-xs leading-relaxed text-slate-700">
                    {translated}
                  </pre>
                </div>
              )}
            </div>
          </>
        ) : (
          <button
            onClick={() => void handleDraft()}
            disabled={drafting}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-50 py-3 text-sm font-bold text-emerald-700 transition active:scale-[0.99] disabled:opacity-60"
          >
            {drafting ? <Spinner className="h-4 w-4" /> : <Sparkles className="h-4 w-4" />}
            Draft complaint with Gemini
          </button>
        )}
      </div>

      {/* AI escalation roadmap */}
      {issue.status !== "resolved" && (
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <h2 className="mb-1 flex items-center gap-1.5 text-sm font-bold text-slate-800">
            <Milestone className="h-4 w-4 text-emerald-600" /> Escalation roadmap
          </h2>
          <p className="mb-3 text-xs text-slate-500">
            Not fixed yet? Here's exactly how to push it forward — step by step.
          </p>
          {steps ? (
            <ol className="space-y-3">
              {steps.map((s) => (
                <li key={s.step} className="flex gap-3">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-xs font-bold text-white">
                    {s.step}
                  </span>
                  <div className="flex-1">
                    <p className="text-sm font-semibold text-slate-800">{s.title}</p>
                    <p className="text-xs leading-relaxed text-slate-600">{s.action}</p>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5">
                      {s.channel && (
                        <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600">
                          <Megaphone className="h-3 w-3" /> {s.channel}
                        </span>
                      )}
                      {s.timeframe && (
                        <span className="inline-flex items-center gap-1 rounded-md bg-amber-50 px-1.5 py-0.5 text-[10px] font-medium text-amber-700">
                          <Clock className="h-3 w-3" /> {s.timeframe}
                        </span>
                      )}
                    </div>
                  </div>
                </li>
              ))}
            </ol>
          ) : (
            <button
              onClick={() => void loadEscalation()}
              disabled={escalating}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 py-3 text-sm font-bold text-white transition active:scale-[0.99] disabled:opacity-60"
            >
              {escalating ? <Spinner className="h-4 w-4" /> : <Milestone className="h-4 w-4" />}
              Show what I can do next
            </button>
          )}
        </div>
      )}

      {/* Impact story (resolved) */}
      {issue.status === "resolved" && (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 shadow-sm">
          <h2 className="flex items-center gap-1.5 text-sm font-bold text-emerald-800">
            <PartyPopper className="h-4 w-4" /> Community impact
          </h2>
          {issue.impactStory ? (
            <p className="mt-2 text-sm text-emerald-900">{issue.impactStory}</p>
          ) : (
            <button
              onClick={() => void handleImpact()}
              disabled={storying}
              className="mt-2 inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-3 py-2 text-sm font-bold text-white disabled:opacity-60"
            >
              {storying ? <Spinner className="h-4 w-4" /> : <Sparkles className="h-4 w-4" />}
              Generate impact story
            </button>
          )}
        </div>
      )}

      {/* Comments */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <h2 className="mb-3 text-sm font-bold text-slate-800">
          Discussion ({issue.comments.length})
        </h2>
        <div className="space-y-3">
          {issue.comments.map((c) => (
            <div key={c.id} className="flex gap-2">
              <Avatar name={c.userName} color="#64748b" size={28} />
              <div className="flex-1 rounded-xl bg-slate-50 px-3 py-2">
                <p className="text-xs font-semibold text-slate-700">
                  {c.userName} <span className="font-normal text-slate-400">· {timeAgo(c.createdAt)}</span>
                </p>
                <p className="text-sm text-slate-600">{c.text}</p>
              </div>
            </div>
          ))}
          {issue.comments.length === 0 && (
            <p className="text-xs text-slate-400">Be the first to comment.</p>
          )}
        </div>
        <div className="mt-3 flex gap-2">
          <input
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && comment.trim()) {
                addComment(issue.id, comment.trim());
                setComment("");
              }
            }}
            placeholder="Add a comment…"
            className="flex-1 rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-emerald-500/30"
          />
          <button
            onClick={() => {
              if (comment.trim()) {
                addComment(issue.id, comment.trim());
                setComment("");
              }
            }}
            className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-600 text-white"
            aria-label="Send comment"
          >
            <Send className="h-4 w-4" />
          </button>
        </div>
      </div>

      <p className="pb-2 text-center text-xs text-slate-400">
        Reported by {issue.reporterName}
      </p>
    </div>
  );
}

function MetaRow({
  icon,
  label,
  children,
}: {
  icon: ReactNode;
  label: string;
  children: ReactNode;
}) {
  return (
    <div className="flex items-start gap-2">
      {icon}
      <span className="w-24 shrink-0 text-xs font-medium text-slate-400">{label}</span>
      <span className="flex-1 text-slate-700">{children}</span>
    </div>
  );
}
