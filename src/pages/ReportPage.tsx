import { useRef, useState, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import {
  Camera,
  Video,
  Play,
  RefreshCw,
  MapPin,
  Satellite,
  Crosshair,
  Sparkles,
  Building2,
  Wrench,
  Clock,
  CheckCircle2,
  AlertTriangle,
  ShieldAlert,
  Mic,
  Square,
} from "lucide-react";
import { useApp } from "../context/app-context";
import type { AnalysisResult, GeoPoint, Issue, IssueCategory } from "../types";
import { CATEGORIES, CATEGORY_LIST } from "../lib/constants";
import { cn, uid } from "../lib/format";
import { analyzeImage, analyzeText } from "../services/gemini";
import { putMedia } from "../services/media";
import {
  approxAddress,
  describeLocation,
  extractPhotoGps,
  getPosition,
  nearestWard,
} from "../services/location";
import { CivicMap } from "../components/CivicMap";
import { SeverityMeter } from "../components/SeverityMeter";
import { Spinner } from "../components/ui";

/** Module-level so the clock read stays outside the render purity scope. */
function freshTimestamp(): number {
  return Date.now();
}

// Minimal typings for the browser Web Speech API (not in the DOM lib types).
interface SpeechAlternativeLike {
  0: { transcript: string };
}
interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechAlternativeLike>;
}
interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((e: SpeechRecognitionEventLike) => void) | null;
  onend: (() => void) | null;
  onerror: (() => void) | null;
  start: () => void;
  stop: () => void;
}
type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

function fileToDataUrl(file: File, max = 1024, quality = 0.8): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, max / Math.max(img.width, img.height));
        const w = Math.round(img.width * scale);
        const h = Math.round(img.height * scale);
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        if (!ctx) return resolve(reader.result as string);
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL("image/jpeg", quality));
      };
      img.onerror = reject;
      img.src = reader.result as string;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

/** Grab a representative poster frame from a video for display + AI triage. */
function videoToPoster(file: File, max = 1024, quality = 0.8): Promise<string> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const video = document.createElement("video");
    video.preload = "metadata";
    video.muted = true;
    video.playsInline = true;
    const cleanup = () => URL.revokeObjectURL(url);
    const capture = () => {
      const vw = video.videoWidth || max;
      const vh = video.videoHeight || Math.round(max * 0.5625);
      const scale = Math.min(1, max / Math.max(vw, vh));
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(vw * scale);
      canvas.height = Math.round(vh * scale);
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        cleanup();
        return reject(new Error("no canvas context"));
      }
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      cleanup();
      resolve(canvas.toDataURL("image/jpeg", quality));
    };
    video.onloadeddata = () => {
      video.onseeked = capture;
      try {
        video.currentTime = Math.min(1, (video.duration || 2) / 2);
      } catch {
        capture();
      }
    };
    video.onerror = () => {
      cleanup();
      reject(new Error("video load error"));
    };
    video.src = url;
  });
}

export function ReportPage() {
  const { reportIssue } = useApp();
  const navigate = useNavigate();
  const fileRef = useRef<HTMLInputElement>(null);

  const [photo, setPhoto] = useState<string | null>(null);
  const [mediaType, setMediaType] = useState<"image" | "video">("image");
  const [mediaId, setMediaId] = useState<string | undefined>(undefined);
  const [analyzing, setAnalyzing] = useState(false);
  const [analysis, setAnalysis] = useState<(AnalysisResult & { mock?: boolean }) | null>(null);
  const [coords, setCoords] = useState<GeoPoint | null>(null);
  const [ward, setWard] = useState("");
  const [address, setAddress] = useState("");
  const [locSource, setLocSource] = useState<"photo" | "device" | null>(null);
  const [accuracy, setAccuracy] = useState<number | null>(null);
  const [approx, setApprox] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [mode, setMode] = useState<"photo" | "text">("photo");
  const [description, setDescription] = useState("");
  const [listening, setListening] = useState(false);
  const recogRef = useRef<SpeechRecognitionLike | null>(null);

  async function locate() {
    const result = await getPosition();
    const place = await describeLocation(result.point);
    setCoords(result.point);
    setWard(place.ward);
    setAddress(place.address);
    setLocSource("device");
    setAccuracy(result.accuracy);
    setApprox(result.source === "fallback");
    return { pos: result.point, w: place.ward };
  }

  /** Prefer GPS embedded in the photo's EXIF; fall back to the device location. */
  async function resolveLocation(file: File) {
    const gps = await extractPhotoGps(file);
    if (gps) {
      const place = await describeLocation(gps);
      setCoords(gps);
      setWard(place.ward);
      setAddress(place.address);
      setLocSource("photo");
      setAccuracy(null);
      setApprox(false);
      return { pos: gps, w: place.ward };
    }
    return locate();
  }

  async function handleFile(file: File) {
    setError(null);
    setAnalysis(null);
    try {
      const isVideo = file.type.startsWith("video");
      let poster: string;
      let newId: string | undefined;
      if (isVideo) {
        poster = await videoToPoster(file);
        newId = uid("media");
        try {
          await putMedia(newId, file);
        } catch {
          newId = undefined;
        }
      } else {
        poster = await fileToDataUrl(file);
      }
      setPhoto(poster);
      setMediaType(isVideo ? "video" : "image");
      setMediaId(newId);
      setAnalyzing(true);
      const loc = await resolveLocation(file);
      const result = await analyzeImage(poster, `${loc.w}, Bengaluru`);
      setAnalysis(result);
    } catch {
      setError("Could not analyse the media. Please try again.");
    } finally {
      setAnalyzing(false);
    }
  }

  /** Triage a typed or spoken description instead of a photo. */
  async function analyzeDescription() {
    const text = description.trim();
    if (!text) return;
    setError(null);
    setAnalysis(null);
    setAnalyzing(true);
    try {
      const loc = coords ? { pos: coords, w: ward } : await locate();
      const result = await analyzeText(text, `${loc.w}, Bengaluru`);
      setAnalysis(result);
    } catch {
      setError("Could not analyse the description. Please try again.");
    } finally {
      setAnalyzing(false);
    }
  }

  function startVoice() {
    const w = window as unknown as {
      SpeechRecognition?: SpeechRecognitionCtor;
      webkitSpeechRecognition?: SpeechRecognitionCtor;
    };
    const SR = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!SR) {
      setError("Voice input isn't supported in this browser — please type your description.");
      return;
    }
    const rec = new SR();
    rec.lang = "en-IN";
    rec.interimResults = true;
    rec.continuous = false;
    rec.onresult = (e) => {
      let txt = "";
      for (let i = 0; i < e.results.length; i++) txt += e.results[i][0].transcript;
      setDescription(txt);
    };
    rec.onend = () => setListening(false);
    rec.onerror = () => setListening(false);
    recogRef.current = rec;
    setListening(true);
    rec.start();
  }

  function stopVoice() {
    recogRef.current?.stop();
    setListening(false);
  }

  function updateCategory(category: IssueCategory) {
    if (!analysis) return;
    setAnalysis({ ...analysis, category, department: CATEGORIES[category].department });
  }

  async function submit() {
    if (!analysis) return;
    setSubmitting(true);
    const loc = coords ?? (await locate()).pos;
    const result = reportIssue({
      analysis,
      location: loc,
      address: address || approxAddress(loc, ward),
      ward: ward || nearestWard(loc),
      photoUrl: photo ?? undefined,
      mediaType: photo ? mediaType : undefined,
      mediaId,
    });
    setSubmitting(false);
    if (result.duplicateOf) {
      navigate(`/issue/${result.duplicateOf.id}`, { state: { merged: true } });
    } else {
      navigate(`/issue/${result.issue.id}`, { state: { created: true } });
    }
  }

  const previewIssue: Issue | null =
    coords && analysis
      ? {
          id: "preview",
          title: analysis.title,
          description: analysis.description,
          category: analysis.category,
          subcategory: analysis.subcategory,
          severity: analysis.severity,
          safetyRisk: analysis.safetyRisk,
          status: "reported",
          department: analysis.department,
          recommendedAction: analysis.recommendedAction,
          estimatedResolutionDays: analysis.estimatedResolutionDays,
          tags: analysis.tags,
          location: coords,
          address,
          ward,
          reporterId: "you",
          reporterName: "You",
          upvotes: 1,
          confirmations: 1,
          comments: [],
          statusHistory: [],
          createdAt: freshTimestamp(),
          updatedAt: freshTimestamp(),
        }
      : null;

  return (
    <div className="space-y-4">
      <div>
        <h1 className="gradient-text text-xl font-extrabold">Report an issue</h1>
        <p className="text-sm text-slate-500">
          Snap a photo or short video, or describe it — Gemini triages it instantly.
        </p>
      </div>

      <input
        ref={fileRef}
        type="file"
        accept="image/*,video/*"
        capture="environment"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void handleFile(f);
        }}
      />

      {/* Capture-mode toggle */}
      {!analysis && !analyzing && (
        <div className="flex gap-2 rounded-xl bg-slate-100 p-1">
          <button
            onClick={() => setMode("photo")}
            className={cn(
              "flex flex-1 items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-bold transition",
              mode === "photo" ? "bg-white text-emerald-700 shadow-sm" : "text-slate-500",
            )}
          >
            <Camera className="h-4 w-4" /> Photo / Video
          </button>
          <button
            onClick={() => setMode("text")}
            className={cn(
              "flex flex-1 items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-bold transition",
              mode === "text" ? "bg-white text-emerald-700 shadow-sm" : "text-slate-500",
            )}
          >
            <Mic className="h-4 w-4" /> Describe / Speak
          </button>
        </div>
      )}

      {/* Photo zone */}
      {mode === "photo" &&
        (!photo ? (
          <button
            onClick={() => fileRef.current?.click()}
          className="flex h-56 w-full flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed border-emerald-300 bg-emerald-50/60 text-emerald-700 transition active:scale-[0.99] hover:bg-emerald-50"
        >
          <span className="flex h-16 w-16 items-center justify-center rounded-full bg-emerald-600 text-white shadow-lg">
            <Camera className="h-8 w-8" />
          </span>
          <span className="text-sm font-semibold">Take or upload a photo or video</span>
          <span className="inline-flex items-center gap-1.5 text-xs text-emerald-600/80">
            <Video className="h-3.5 w-3.5" /> Pothole, garbage, leak, broken light…
          </span>
        </button>
      ) : (
        <div className="relative overflow-hidden rounded-2xl">
          <img src={photo} alt="Reported issue" className="h-56 w-full object-cover" />
          {mediaType === "video" && (
            <>
              <span className="pointer-events-none absolute inset-0 flex items-center justify-center">
                <span className="flex h-12 w-12 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur">
                  <Play className="h-6 w-6" />
                </span>
              </span>
              <span className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-full bg-black/60 px-2 py-1 text-[10px] font-bold uppercase tracking-wide text-white backdrop-blur">
                <Video className="h-3 w-3" /> Video
              </span>
            </>
          )}
          {analyzing && (
            <span className="pointer-events-none absolute inset-0 overflow-hidden">
              <span className="animate-scan absolute left-0 right-0 h-1/5 bg-gradient-to-b from-transparent via-emerald-300/60 to-transparent" />
              <span className="absolute inset-0 ring-2 ring-inset ring-emerald-400/60" />
              <span className="glass absolute bottom-3 left-3 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold text-emerald-700">
                <Sparkles className="h-3 w-3" /> AI scanning…
              </span>
            </span>
          )}
          <button
            onClick={() => fileRef.current?.click()}
            className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 rounded-full bg-black/60 px-3 py-1.5 text-xs font-semibold text-white backdrop-blur"
          >
            <RefreshCw className="h-3.5 w-3.5" /> Retake
          </button>
        </div>
        ))}

      {/* Describe / voice zone */}
      {mode === "text" && !analysis && (
        <div className="space-y-3">
          <div className="relative">
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={5}
              placeholder="Describe the problem in your own words — e.g. 'Overflowing garbage bin near the park gate, attracting stray dogs for a week.'"
              className="w-full resize-none rounded-2xl border-2 border-dashed border-emerald-300 bg-emerald-50/50 p-4 pr-14 text-sm text-slate-700 outline-none transition focus:border-emerald-400 focus:bg-white focus:ring-2 focus:ring-emerald-500/20"
            />
            <button
              onClick={listening ? stopVoice : startVoice}
              aria-label={listening ? "Stop voice input" : "Start voice input"}
              title={listening ? "Stop" : "Speak"}
              className={cn(
                "absolute right-3 top-3 inline-flex h-9 w-9 items-center justify-center rounded-full text-white shadow-md transition active:scale-95",
                listening ? "animate-pulse bg-red-500" : "bg-emerald-600 hover:bg-emerald-700",
              )}
            >
              {listening ? <Square className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
            </button>
          </div>
          {listening ? (
            <p className="flex items-center gap-1.5 text-xs font-medium text-red-600">
              <span className="h-2 w-2 animate-ping rounded-full bg-red-500" /> Listening… speak now,
              then tap stop.
            </p>
          ) : (
            <p className="text-xs text-slate-400">
              Tap the mic to dictate, or type. Great when you can't get a clear photo.
            </p>
          )}
          <button
            onClick={() => void analyzeDescription()}
            disabled={!description.trim() || analyzing}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 py-3 text-sm font-bold text-white shadow-lg transition active:scale-[0.99] disabled:opacity-50"
          >
            {analyzing ? <Spinner className="h-4 w-4" /> : <Sparkles className="h-4 w-4" />}
            Analyze description
          </button>
        </div>
      )}

      {/* Analyzing */}
      {analyzing && (
        <div className="flex items-center gap-3 rounded-2xl border border-emerald-200 bg-white p-4 text-sm text-slate-600 shadow-sm">
          <Spinner className="h-5 w-5 text-emerald-600" />
          <div>
            <p className="font-semibold text-slate-800">
              Gemini is analysing your{" "}
              {mode === "text" ? "description" : mediaType === "video" ? "video" : "photo"}…
            </p>
            <p className="text-xs text-slate-500">
              Detecting the issue, severity, and the right department.
            </p>
          </div>
        </div>
      )}

      {error && (
        <div className="flex items-center gap-2 rounded-xl bg-red-50 p-3 text-sm text-red-700">
          <AlertTriangle className="h-4 w-4" /> {error}
        </div>
      )}

      {/* AI triage result */}
      {analysis && !analyzing && (
        <div className="animate-fade-in-up space-y-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="mb-3 flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-emerald-500 to-teal-600 px-2.5 py-1 text-xs font-bold text-white">
                <Sparkles className="h-3.5 w-3.5" /> AI Triage
              </span>
              {analysis.mock && (
                <span className="text-[10px] font-medium text-amber-600">demo (mock) result</span>
              )}
            </div>

            <label className="text-xs font-medium text-slate-500">Title</label>
            <input
              value={analysis.title}
              onChange={(e) => setAnalysis({ ...analysis, title: e.target.value })}
              className="mb-3 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-900 outline-none focus:ring-2 focus:ring-emerald-500/30"
            />

            <label className="text-xs font-medium text-slate-500">Category</label>
            <div className="no-scrollbar mb-3 mt-1 flex gap-1.5 overflow-x-auto">
              {CATEGORY_LIST.map((c) => (
                <button
                  key={c.key}
                  onClick={() => updateCategory(c.key)}
                  className={
                    "whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-semibold transition " +
                    (analysis.category === c.key
                      ? "bg-slate-900 text-white"
                      : "bg-slate-100 text-slate-600")
                  }
                >
                  {c.label}
                </button>
              ))}
            </div>

            <label className="text-xs font-medium text-slate-500">Description</label>
            <textarea
              value={analysis.description}
              onChange={(e) => setAnalysis({ ...analysis, description: e.target.value })}
              rows={3}
              className="mb-3 mt-1 w-full resize-none rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-700 outline-none focus:ring-2 focus:ring-emerald-500/30"
            />

            <div className="grid grid-cols-2 gap-3">
              <SeverityMeter value={analysis.severity} label="Severity" />
              <SeverityMeter value={analysis.safetyRisk} label="Safety risk" />
            </div>

            <div className="mt-4 space-y-2 border-t border-slate-100 pt-3 text-sm">
              <Row icon={<Building2 className="h-4 w-4 text-slate-400" />} label="Department">
                {analysis.department}
              </Row>
              <Row icon={<Wrench className="h-4 w-4 text-slate-400" />} label="Recommended">
                {analysis.recommendedAction}
              </Row>
              <Row icon={<Clock className="h-4 w-4 text-slate-400" />} label="Est. fix">
                {analysis.estimatedResolutionDays} day(s)
              </Row>
            </div>

            {analysis.tags?.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-1.5">
                {analysis.tags.map((t) => (
                  <span key={t} className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] text-slate-500">
                    #{t}
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Location */}
          <div className="rounded-2xl border border-white/70 bg-white/90 p-4 shadow-sm backdrop-blur">
            <div className="flex items-center gap-2">
              <MapPin className="h-4 w-4 text-emerald-600" />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-slate-800">{ward || "Locating…"}</p>
                <p className="truncate text-xs text-slate-500">{address || "Fetching GPS location"}</p>
              </div>
              <button
                onClick={() => void locate()}
                className="shrink-0 rounded-lg bg-slate-100 px-2.5 py-1.5 text-xs font-semibold text-slate-600"
              >
                Use GPS
              </button>
            </div>
            {locSource && (
              <span
                className={
                  "mt-2 inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-semibold " +
                  (locSource === "photo"
                    ? "bg-emerald-100 text-emerald-700"
                    : "bg-blue-100 text-blue-700")
                }
              >
                {locSource === "photo" ? (
                  <>
                    <Satellite className="h-3 w-3" /> Location detected from photo
                  </>
                ) : (
                  <>
                    <Crosshair className="h-3 w-3" /> Using device GPS
                  </>
                )}
              </span>
            )}
            {accuracy != null && (
              <span
                className={cn(
                  "mt-2 ml-1.5 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold",
                  accuracy <= 100
                    ? "bg-emerald-100 text-emerald-700"
                    : accuracy <= 500
                      ? "bg-slate-100 text-slate-600"
                      : "bg-amber-100 text-amber-700",
                )}
              >
                ± {Math.round(accuracy)} m
              </span>
            )}
            {approx && (
              <p className="mt-2 flex items-start gap-1.5 rounded-lg bg-amber-50 px-2.5 py-1.5 text-[11px] font-medium text-amber-700">
                <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                Approximate location only — no GPS fix was available, so this defaults to the city
                centre. Allow location access (a phone with GPS outdoors is most accurate), then tap
                Use GPS again.
              </p>
            )}
            {!approx && accuracy != null && accuracy > 800 && (
              <p className="mt-2 flex items-start gap-1.5 rounded-lg bg-amber-50 px-2.5 py-1.5 text-[11px] font-medium text-amber-700">
                <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                Low GPS precision — this device is likely using Wi-Fi/IP positioning. A phone with GPS
                outdoors gives a far tighter fix.
              </p>
            )}
            {previewIssue && (
              <div className="mt-3 overflow-hidden rounded-xl">
                <CivicMap issues={[previewIssue]} height={150} heatmap={false} compact />
              </div>
            )}
          </div>

          {analysis.safetyRisk >= 70 && (
            <div className="flex items-center gap-2 rounded-xl bg-red-50 p-3 text-sm font-medium text-red-700">
              <ShieldAlert className="h-4 w-4" /> High safety risk — this will be prioritised.
            </div>
          )}

          <button
            onClick={() => void submit()}
            disabled={submitting}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 py-3.5 text-sm font-bold text-white shadow-lg transition active:scale-[0.99] disabled:opacity-60"
          >
            {submitting ? (
              <Spinner className="h-5 w-5" />
            ) : (
              <CheckCircle2 className="h-5 w-5" />
            )}
            Submit report (+10 pts)
          </button>
        </div>
      )}
    </div>
  );
}

function Row({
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
