import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Sparkles,
  X,
  Send,
  Mic,
  MicOff,
  Bot,
  Camera,
  Loader2,
  Volume2,
  VolumeX,
  RotateCcw,
  AlertCircle,
} from "lucide-react";
import { useApp } from "../context/app-context";
import type { ChatMessage, Issue, User } from "../types";
import { CITY_NAME } from "../lib/constants";
import { cn } from "../lib/format";
import { chatAssistant } from "../services/gemini";

/* ── Web Speech API (typed minimally to avoid `any`) ───────────────────── */
interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
  onend: () => void;
  onerror: (e: { error?: string }) => void;
  start: () => void;
  stop: () => void;
  abort: () => void;
}
function getSpeechRecognitionCtor(): (new () => SpeechRecognitionLike) | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as {
    SpeechRecognition?: new () => SpeechRecognitionLike;
    webkitSpeechRecognition?: new () => SpeechRecognitionLike;
  };
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

const SUGGESTIONS = [
  "How do I report a pothole?",
  "What's happening in my area?",
  "Which issues are still open?",
  "Who fixes broken streetlights?",
];

/** Build a compact, privacy-light snapshot of community data to ground replies. */
function buildContext(issues: Issue[], user: User) {
  const total = issues.length;
  const resolved = issues.filter((i) => i.status === "resolved").length;
  const open = total - resolved;
  const resolutionRate = total ? Math.round((resolved / total) * 100) : 0;

  const count = <K extends string>(key: (i: Issue) => K) => {
    const map = new Map<K, number>();
    for (const i of issues) map.set(key(i), (map.get(key(i)) ?? 0) + 1);
    return [...map.entries()]
      .map(([k, v]) => ({ k, v }))
      .sort((a, b) => b.v - a.v);
  };

  return {
    city: CITY_NAME,
    user: user.name,
    stats: { total, open, resolved, resolutionRate },
    byWard: count((i) => i.ward).slice(0, 4).map((d) => ({ ward: d.k, count: d.v })),
    byCategory: count((i) => i.category).slice(0, 4).map((d) => ({ category: d.k, count: d.v })),
    topIssues: issues
      .filter((i) => i.status !== "resolved")
      .slice(0, 5)
      .map((i) => ({
        title: i.title,
        ward: i.ward,
        category: i.category,
        status: i.status,
        severity: i.severity,
      })),
  };
}

export function AssistantChat() {
  const { issues, currentUser } = useApp();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [unseen, setUnseen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [listening, setListening] = useState(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [speakOn, setSpeakOn] = useState(false);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const context = useMemo(() => buildContext(issues, currentUser), [issues, currentUser]);
  const voiceSupported = useMemo(() => getSpeechRecognitionCtor() !== null, []);
  const ttsSupported = typeof window !== "undefined" && "speechSynthesis" in window;

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, busy]);

  useEffect(() => {
    if (!open) return;
    const t = window.setTimeout(() => inputRef.current?.focus(), 250);
    return () => window.clearTimeout(t);
  }, [open]);

  // Auto-dismiss transient voice errors.
  useEffect(() => {
    if (!voiceError) return;
    const t = window.setTimeout(() => setVoiceError(null), 4500);
    return () => window.clearTimeout(t);
  }, [voiceError]);

  // Stop any speech recognition / synthesis when the widget unmounts.
  useEffect(
    () => () => {
      recognitionRef.current?.abort?.();
      window.speechSynthesis?.cancel();
    },
    [],
  );

  function speak(text: string) {
    const synth = window.speechSynthesis;
    if (!synth) return;
    synth.cancel();
    const utterance = new SpeechSynthesisUtterance(text.replace(/[#*_`>]/g, ""));
    utterance.lang = "en-IN";
    utterance.rate = 1.03;
    utterance.pitch = 1;
    synth.speak(utterance);
  }

  function closePanel() {
    recognitionRef.current?.abort?.();
    recognitionRef.current = null;
    setListening(false);
    window.speechSynthesis?.cancel();
    setOpen(false);
  }

  function toggleSpeak() {
    const next = !speakOn;
    setSpeakOn(next);
    if (!next) window.speechSynthesis?.cancel();
  }

  function clearChat() {
    window.speechSynthesis?.cancel();
    setMessages([]);
    setInput("");
    setVoiceError(null);
  }

  async function send(text: string) {
    const content = text.trim();
    if (!content || busy) return;
    setInput("");
    const next: ChatMessage[] = [...messages, { role: "user", content }];
    setMessages(next);
    setBusy(true);
    try {
      const { reply } = await chatAssistant(next, context);
      setMessages((m) => [...m, { role: "assistant", content: reply }]);
      if (speakOn) speak(reply);
      if (!open) setUnseen(true);
    } catch {
      setMessages((m) => [
        ...m,
        {
          role: "assistant",
          content:
            "I couldn't reach the assistant just now. Please try again — meanwhile you can tap ➕ to report an issue.",
        },
      ]);
    } finally {
      setBusy(false);
    }
  }

  function startVoice() {
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      setVoiceError("Voice input isn't supported here — try Chrome or Edge on desktop/Android.");
      return;
    }
    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      setVoiceError("Voice input needs an internet connection.");
      return;
    }
    try {
      const rec = new Ctor();
      rec.lang = "en-IN";
      rec.interimResults = true;
      rec.continuous = false;
      rec.maxAlternatives = 1;
      rec.onresult = (e) => {
        const transcript = Array.from({ length: e.results.length }, (_, i) =>
          e.results[i][0].transcript,
        ).join("");
        setInput(transcript);
      };
      rec.onerror = (e) => {
        setListening(false);
        recognitionRef.current = null;
        const err = e?.error;
        if (err === "aborted") return;
        if (err === "not-allowed" || err === "service-not-allowed")
          setVoiceError("Microphone access is blocked. Allow it in your browser's site settings.");
        else if (err === "no-speech") setVoiceError("Didn't catch that — tap the mic and try again.");
        else if (err === "network")
          setVoiceError("The speech service is unreachable on this network. You can still type.");
        else setVoiceError("Voice input failed. Please try again.");
      };
      rec.onend = () => {
        setListening(false);
        recognitionRef.current = null;
      };
      recognitionRef.current = rec;
      setVoiceError(null);
      setListening(true);
      rec.start();
    } catch {
      setListening(false);
      recognitionRef.current = null;
      setVoiceError("Couldn't start voice input. Please try again.");
    }
  }

  function toggleVoice() {
    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }
    startVoice();
  }

  return (
    <>
      {/* Floating launcher */}
      {!open && (
        <button
          onClick={() => {
            setOpen(true);
            setUnseen(false);
          }}
          aria-label="Ask Aria, the CivicLens AI assistant"
          className="ring-glow aurora gradient-pan absolute bottom-24 right-4 z-30 flex h-14 w-14 items-center justify-center rounded-full text-white shadow-xl transition active:scale-95"
        >
          <Bot className="h-6 w-6" />
          <span className="absolute -right-0.5 -top-0.5 flex h-5 w-5 items-center justify-center rounded-full bg-white text-emerald-600 shadow">
            <Sparkles className="h-3 w-3" />
          </span>
          {unseen && (
            <span className="absolute -left-0.5 -top-0.5 h-3.5 w-3.5 rounded-full border-2 border-white bg-rose-500" />
          )}
        </button>
      )}

      {/* Panel */}
      {open && (
        <>
          <button
            aria-label="Close assistant"
            onClick={closePanel}
            className="absolute inset-0 z-30 bg-slate-900/30 backdrop-blur-[2px]"
          />
          <div className="animate-fade-in-up absolute inset-x-0 bottom-0 z-40 flex max-h-[78%] flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl ring-1 ring-black/5">
            {/* Header */}
            <div className="aurora gradient-pan flex items-center gap-3 px-4 py-3 text-white">
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-white/20 backdrop-blur">
                <Bot className="h-5 w-5" />
              </span>
              <div className="flex-1 leading-tight">
                <p className="flex items-center gap-1 text-sm font-extrabold">
                  Aria <Sparkles className="h-3.5 w-3.5" />
                </p>
                <p className="text-[11px] text-emerald-50/90">CivicLens AI assistant · always on</p>
              </div>
              {ttsSupported && (
                <button
                  onClick={toggleSpeak}
                  aria-pressed={speakOn}
                  aria-label={speakOn ? "Turn off spoken replies" : "Read replies aloud"}
                  title={speakOn ? "Aria reads replies aloud" : "Read replies aloud"}
                  className={cn(
                    "rounded-full p-1.5 transition hover:bg-white/15",
                    speakOn && "bg-white/25",
                  )}
                >
                  {speakOn ? <Volume2 className="h-5 w-5" /> : <VolumeX className="h-5 w-5" />}
                </button>
              )}
              {messages.length > 0 && (
                <button
                  onClick={clearChat}
                  aria-label="Clear conversation"
                  title="Clear conversation"
                  className="rounded-full p-1.5 transition hover:bg-white/15"
                >
                  <RotateCcw className="h-[18px] w-[18px]" />
                </button>
              )}
              <button
                onClick={closePanel}
                aria-label="Close"
                className="rounded-full p-1.5 transition hover:bg-white/15"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Messages */}
            <div ref={scrollRef} className="flex-1 space-y-3 overflow-y-auto bg-slate-50 px-3 py-4">
              {messages.length === 0 && (
                <div className="space-y-3">
                  <Bubble role="assistant">
                    Hi {currentUser.name.split(" ")[0]}! I'm <b>Aria</b>. I can help you report a
                    problem, check what's happening in {CITY_NAME}, find the right department, or draft
                    a complaint. Ask me anything 👇
                  </Bubble>
                  <div className="flex flex-wrap gap-1.5 px-1">
                    {SUGGESTIONS.map((s) => (
                      <button
                        key={s}
                        onClick={() => void send(s)}
                        className="rounded-full border border-emerald-200 bg-white px-3 py-1.5 text-[11px] font-medium text-emerald-700 shadow-sm transition active:scale-95 hover:bg-emerald-50"
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {messages.map((m, i) => (
                <Bubble key={i} role={m.role}>
                  {m.content}
                </Bubble>
              ))}

              {busy && (
                <div className="flex items-center gap-2 pl-1 text-xs text-slate-400">
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
                    <Bot className="h-3.5 w-3.5" />
                  </span>
                  <span className="flex gap-1">
                    <Dot /> <Dot delay="0.15s" /> <Dot delay="0.3s" />
                  </span>
                </div>
              )}
            </div>

            {/* Quick action */}
            <button
              onClick={() => {
                closePanel();
                navigate("/report");
              }}
              className="flex items-center justify-center gap-1.5 border-t border-slate-100 bg-white py-2 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-50"
            >
              <Camera className="h-3.5 w-3.5" /> Start a new report
            </button>

            {/* Voice status / errors */}
            {(listening || voiceError) && (
              <div
                className={cn(
                  "flex items-center gap-1.5 border-t px-3 py-1.5 text-[11px] font-medium",
                  voiceError
                    ? "border-amber-100 bg-amber-50 text-amber-700"
                    : "border-emerald-100 bg-emerald-50 text-emerald-700",
                )}
              >
                {voiceError ? (
                  <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                ) : (
                  <span className="relative flex h-2 w-2 shrink-0">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                    <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
                  </span>
                )}
                <span>{voiceError ?? "Listening… speak now"}</span>
              </div>
            )}

            {/* Composer */}
            <div className="flex items-center gap-2 border-t border-slate-100 bg-white px-3 py-2.5">
              <button
                onClick={toggleVoice}
                aria-label={listening ? "Stop voice input" : "Start voice input"}
                title={
                  voiceSupported
                    ? listening
                      ? "Stop listening"
                      : "Speak to type"
                    : "Voice input isn't supported in this browser"
                }
                className={cn(
                  "flex h-10 w-10 shrink-0 items-center justify-center rounded-full transition",
                  listening
                    ? "animate-pulse bg-rose-500 text-white"
                    : "bg-slate-100 text-slate-500 hover:bg-slate-200",
                )}
              >
                {listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
              </button>
              <input
                ref={inputRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") void send(input);
                }}
                placeholder={listening ? "Listening…" : "Ask Aria anything…"}
                className="min-w-0 flex-1 rounded-full border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-emerald-500/30"
              />
              <button
                onClick={() => void send(input)}
                disabled={busy || !input.trim()}
                aria-label="Send"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-white transition active:scale-95 disabled:opacity-40"
              >
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
              </button>
            </div>
          </div>
        </>
      )}
    </>
  );
}

function Bubble({ role, children }: { role: "user" | "assistant"; children: React.ReactNode }) {
  const isUser = role === "user";
  return (
    <div className={cn("flex items-end gap-2", isUser && "flex-row-reverse")}>
      {!isUser && (
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
          <Bot className="h-3.5 w-3.5" />
        </span>
      )}
      <div
        className={cn(
          "max-w-[80%] whitespace-pre-wrap rounded-2xl px-3.5 py-2 text-sm leading-relaxed shadow-sm",
          isUser
            ? "rounded-br-md bg-emerald-600 text-white"
            : "rounded-bl-md bg-white text-slate-700 ring-1 ring-slate-100",
        )}
      >
        {children}
      </div>
    </div>
  );
}

function Dot({ delay = "0s" }: { delay?: string }) {
  return (
    <span
      className="h-1.5 w-1.5 animate-bounce rounded-full bg-emerald-400"
      style={{ animationDelay: delay }}
    />
  );
}
