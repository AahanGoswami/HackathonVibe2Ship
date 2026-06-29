import dotenv from "dotenv";
dotenv.config({ quiet: true });
import express from "express";
import cors from "cors";
import { GoogleGenAI, Type } from "@google/genai";
import path from "node:path";
import fs from "node:fs";
import { fileURLToPath } from "node:url";

const app = express();
app.use(cors());
app.use(express.json({ limit: "20mb" }));

const PORT = process.env.PORT || 8787;
// Accept either var name so it works locally and inside Google AI Studio,
// which injects the key for you (commonly as GEMINI_API_KEY / API_KEY).
const API_KEY = process.env.GEMINI_API_KEY || process.env.API_KEY;
const MODEL = "gemini-2.5-flash";

const ai = API_KEY ? new GoogleGenAI({ apiKey: API_KEY }) : null;

// ── Optional: Azure OpenAI provider (LOCAL TESTING ONLY) ─────────────────
// Activates only when AZURE_OPENAI_* vars are present, so you can verify the AI
// pipeline on networks where the Gemini endpoint is blocked. Remove the Azure
// vars from .env to revert to Gemini (the default for the hackathon submission).
const AZURE_KEY = process.env.AZURE_OPENAI_KEY;
const AZURE_ENDPOINT = (process.env.AZURE_OPENAI_ENDPOINT || "").replace(/\/$/, "");
const AZURE_API_VERSION = process.env.AZURE_OPENAI_API_VERSION || "2024-08-01-preview";
const AZURE_DEPLOY = process.env.AZURE_OPENAI_DEPLOY_NAME;
const azureEnabled = Boolean(AZURE_KEY && AZURE_ENDPOINT && AZURE_DEPLOY);

async function azureChat({ system, user, imageBase64, mimeType = "image/jpeg", json = false }) {
  const url = `${AZURE_ENDPOINT}/openai/deployments/${AZURE_DEPLOY}/chat/completions?api-version=${AZURE_API_VERSION}`;
  const userContent = imageBase64
    ? [
        { type: "text", text: user },
        { type: "image_url", image_url: { url: `data:${mimeType};base64,${imageBase64}` } },
      ]
    : user;
  const messages = [];
  if (system) messages.push({ role: "system", content: system });
  messages.push({ role: "user", content: userContent });
  const body = { messages };
  if (json) body.response_format = { type: "json_object" };
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", "api-key": AZURE_KEY },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`Azure ${res.status}: ${(await res.text()).slice(0, 200)}`);
  const data = await res.json();
  return data.choices?.[0]?.message?.content ?? "";
}

const CATEGORY_ENUM = [
  "pothole",
  "water",
  "streetlight",
  "garbage",
  "sewage",
  "traffic",
  "stray_animals",
  "other",
];

const DEPARTMENTS = {
  pothole: "Public Works Department (Roads)",
  water: "Water Supply & Sewerage Board",
  streetlight: "Electrical / Street Lighting Department",
  garbage: "Solid Waste Management",
  sewage: "Water Supply & Sewerage Board",
  traffic: "Traffic Police / Public Works",
  stray_animals: "Animal Control / Veterinary Services",
  other: "Municipal Grievance Cell",
};

const analysisSchema = {
  type: Type.OBJECT,
  properties: {
    category: { type: Type.STRING, enum: CATEGORY_ENUM },
    subcategory: { type: Type.STRING },
    title: { type: Type.STRING },
    description: { type: Type.STRING },
    severity: { type: Type.INTEGER },
    safetyRisk: { type: Type.INTEGER },
    department: { type: Type.STRING },
    recommendedAction: { type: Type.STRING },
    estimatedResolutionDays: { type: Type.INTEGER },
    tags: { type: Type.ARRAY, items: { type: Type.STRING } },
  },
  required: [
    "category",
    "subcategory",
    "title",
    "description",
    "severity",
    "safetyRisk",
    "department",
    "recommendedAction",
    "estimatedResolutionDays",
    "tags",
  ],
};

const insightsSchema = {
  type: Type.OBJECT,
  properties: {
    insights: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          ward: { type: Type.STRING },
          category: { type: Type.STRING, enum: CATEGORY_ENUM },
          riskLevel: { type: Type.STRING, enum: ["low", "medium", "high"] },
          headline: { type: Type.STRING },
          rationale: { type: Type.STRING },
          recommendation: { type: Type.STRING },
        },
        required: [
          "ward",
          "category",
          "riskLevel",
          "headline",
          "rationale",
          "recommendation",
        ],
      },
    },
  },
  required: ["insights"],
};

function jsonFromResponse(text) {
  if (!text) return null;
  const cleaned = text.replace(/^```json\s*/i, "").replace(/```$/i, "").trim();
  try {
    return JSON.parse(cleaned);
  } catch {
    const start = cleaned.indexOf("{");
    const end = cleaned.lastIndexOf("}");
    if (start !== -1 && end !== -1) {
      try {
        return JSON.parse(cleaned.slice(start, end + 1));
      } catch {
        return null;
      }
    }
    return null;
  }
}

// ─────────────────────────────────────────────────────────────
// Health
// ─────────────────────────────────────────────────────────────
const VALID_CATEGORIES = new Set(CATEGORY_ENUM);
const CATEGORY_ALIASES = {
  trash: "garbage",
  waste: "garbage",
  rubbish: "garbage",
  litter: "garbage",
  dump: "garbage",
  garbage_waste: "garbage",
  drain: "sewage",
  drainage: "sewage",
  sewer: "sewage",
  light: "streetlight",
  lamp: "streetlight",
  lighting: "streetlight",
  street_light: "streetlight",
  road: "pothole",
  pavement: "pothole",
  asphalt: "pothole",
  animal: "stray_animals",
  animals: "stray_animals",
  dog: "stray_animals",
  dogs: "stray_animals",
  cattle: "stray_animals",
  signage: "traffic",
  signal: "traffic",
  sign: "traffic",
  leak: "water",
  pipeline: "water",
  pipe: "water",
  water_leakage: "water",
};

/** Coerce a raw model response into a complete, valid AnalysisResult. */
function normalizeAnalysis(data) {
  if (!data || typeof data !== "object") return null;
  let category = String(data.category ?? "").toLowerCase().trim().replace(/[\s/]+/g, "_");
  if (!VALID_CATEGORIES.has(category)) category = CATEGORY_ALIASES[category] || "other";
  const days = Number(data.estimatedResolutionDays);
  return {
    category,
    subcategory: (String(data.subcategory ?? "").trim() || "General").slice(0, 80),
    title: (String(data.title ?? "").trim() || "Reported civic issue").slice(0, 120),
    description: (
      String(data.description ?? "").trim() ||
      "A civic issue was reported by a community member."
    ).slice(0, 600),
    severity: clamp(data.severity),
    safetyRisk: clamp(data.safetyRisk),
    department: data.department || DEPARTMENTS[category] || DEPARTMENTS.other,
    recommendedAction: (
      String(data.recommendedAction ?? "").trim() ||
      "Inspect the site and resolve at the earliest."
    ).slice(0, 300),
    estimatedResolutionDays: Number.isFinite(days) ? Math.max(1, Math.min(60, Math.round(days))) : 3,
    tags: Array.isArray(data.tags) ? data.tags.slice(0, 6).map((t) => String(t).toLowerCase()) : [],
  };
}

app.get("/api/health", (_req, res) => {
  res.json({
    ok: true,
    model: azureEnabled ? AZURE_DEPLOY : MODEL,
    provider: azureEnabled ? "azure" : ai ? "gemini" : "mock",
    geminiEnabled: Boolean(ai) || azureEnabled,
  });
});

// ─────────────────────────────────────────────────────────────
// 1. Multimodal image triage — the signature "Snap & Solve" feature
// ─────────────────────────────────────────────────────────────
app.post("/api/analyze", async (req, res) => {
  const { imageBase64, mimeType = "image/jpeg", locationText = "" } = req.body || {};

  if (!ai && !azureEnabled) return res.json({ ...mockAnalyze(), mock: true });
  if (!imageBase64) return res.status(400).json({ error: "imageBase64 is required" });

  const prompt = `You are CivicLens, an expert municipal inspector AI for Indian cities.
Analyse the attached photo of a suspected civic/public-infrastructure problem.
${locationText ? `The reporter's approximate location: ${locationText}.` : ""}

Return STRICT JSON matching the schema. Guidelines:
- category: choose the single best match from the allowed list.
- subcategory: a short specific type (e.g. "Deep pothole", "Overflowing bin", "Exposed live wire").
- title: a crisp 4-8 word headline a citizen would write.
- description: 2-3 factual sentences describing what is visible and the civic impact.
- severity (0-100): how bad/urgent the issue is for the community.
- safetyRisk (0-100): immediate danger to people/vehicles (exposed wires, deep pits = high).
- department: the responsible municipal body.
- recommendedAction: the concrete fix the authority should perform.
- estimatedResolutionDays: realistic working days to fix.
- tags: 2-4 lowercase keywords.
If the image is NOT a civic issue, use category "other", low scores, and say so in the description.`;

  if (azureEnabled) {
    try {
      const text = await azureChat({
        system:
          "You are CivicLens, an expert municipal inspector. Respond with STRICT JSON only, no prose.",
        user: prompt,
        imageBase64,
        mimeType,
        json: true,
      });
      const norm = normalizeAnalysis(jsonFromResponse(text));
      if (!norm) return res.json({ ...mockAnalyze(), mock: true });
      return res.json(norm);
    } catch (err) {
      console.error("[/api/analyze azure]", err?.message || err);
      return res.json({ ...mockAnalyze(), mock: true });
    }
  }

  try {
    const response = await ai.models.generateContent({
      model: MODEL,
      contents: [
        {
          role: "user",
          parts: [
            { inlineData: { mimeType, data: imageBase64 } },
            { text: prompt },
          ],
        },
      ],
      config: {
        responseMimeType: "application/json",
        responseSchema: analysisSchema,
        temperature: 0.2,
      },
    });

    const norm = normalizeAnalysis(jsonFromResponse(response.text));
    if (!norm) return res.json({ ...mockAnalyze(), mock: true });
    res.json(norm);
  } catch (err) {
    console.error("[/api/analyze]", err?.message || err);
    res.json({ ...mockAnalyze(), mock: true });
  }
});

// ─────────────────────────────────────────────────────────────
// 1b. Text / voice triage — describe an issue in words ("Speak Up")
//     Accessibility-first reporting for when a clear photo isn't possible.
// ─────────────────────────────────────────────────────────────
app.post("/api/analyze-text", async (req, res) => {
  const { description = "", locationText = "" } = req.body || {};
  const text = String(description).trim();
  if (!text) return res.status(400).json({ error: "description is required" });
  if (!ai && !azureEnabled) return res.json({ ...mockAnalyzeText(text), mock: true });

  const prompt = `You are CivicLens, an expert municipal inspector AI for Indian cities.
A citizen described a civic / public-infrastructure problem in their own words${
    locationText ? ` near ${locationText}` : ""
  }:
"""${text.slice(0, 1200)}"""

Return STRICT JSON matching the schema. Choose "category" from EXACTLY this list: ${CATEGORY_ENUM.join(", ")} (use "other" only when none of the specific categories fit). Also give a crisp 4-8 word title, a clear 2-3 sentence description, severity (0-100), safetyRisk (0-100), the responsible municipal department, a concrete recommendedAction, realistic estimatedResolutionDays, and 2-4 lowercase tags. If the text is not a civic issue, use category "other" with low scores.`;

  if (azureEnabled) {
    try {
      const out = await azureChat({
        system: "You are CivicLens, an expert municipal inspector. Respond with STRICT JSON only, no prose.",
        user: prompt,
        json: true,
      });
      const norm = normalizeAnalysis(jsonFromResponse(out));
      if (!norm) return res.json({ ...mockAnalyzeText(text), mock: true });
      return res.json(norm);
    } catch (err) {
      console.error("[/api/analyze-text azure]", err?.message || err);
      return res.json({ ...mockAnalyzeText(text), mock: true });
    }
  }

  try {
    const response = await ai.models.generateContent({
      model: MODEL,
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: analysisSchema,
        temperature: 0.2,
      },
    });
    const norm = normalizeAnalysis(jsonFromResponse(response.text));
    if (!norm) return res.json({ ...mockAnalyzeText(text), mock: true });
    res.json(norm);
  } catch (err) {
    console.error("[/api/analyze-text]", err?.message || err);
    res.json({ ...mockAnalyzeText(text), mock: true });
  }
});

// ─────────────────────────────────────────────────────────────
// 2. Auto-draft an official complaint letter to the department
// ─────────────────────────────────────────────────────────────
app.post("/api/draft", async (req, res) => {
  const { issue } = req.body || {};
  if (!issue) return res.status(400).json({ error: "issue is required" });
  if (!ai && !azureEnabled) return res.json({ complaint: mockComplaint(issue), mock: true });

  const prompt = `Write a concise, polite but firm formal complaint addressed to the "${issue.department}".
It concerns a civic issue reported by a citizen. Use this information:
- Issue: ${issue.title}
- Category: ${issue.category}
- Description: ${issue.description}
- Location: ${issue.address}, ${issue.ward}
- Severity (0-100): ${issue.severity}; Safety risk (0-100): ${issue.safetyRisk}
- Community confirmations: ${issue.confirmations || 0}

Format as a ready-to-send letter (Subject line, body, request for action with a reasonable timeline, and a courteous closing). Keep it under 180 words. Do not invent names, phone numbers or reference IDs.`;

  if (azureEnabled) {
    try {
      const text = await azureChat({ user: prompt });
      return res.json({ complaint: text?.trim() || mockComplaint(issue) });
    } catch (err) {
      console.error("[/api/draft azure]", err?.message || err);
      return res.json({ complaint: mockComplaint(issue), mock: true });
    }
  }

  try {
    const response = await ai.models.generateContent({
      model: MODEL,
      contents: prompt,
      config: { temperature: 0.4 },
    });
    res.json({ complaint: response.text?.trim() || mockComplaint(issue) });
  } catch (err) {
    console.error("[/api/draft]", err?.message || err);
    res.json({ complaint: mockComplaint(issue), mock: true });
  }
});

// ─────────────────────────────────────────────────────────────
// 3. Predictive insights — forecast future hotspots ("Civic Twin")
// ─────────────────────────────────────────────────────────────
app.post("/api/predict", async (req, res) => {
  const { summary } = req.body || {};
  if (!ai && !azureEnabled) return res.json({ insights: mockInsights(), mock: true });

  const prompt = `You are a civic data analyst. Based on this aggregated history of community-reported issues, predict the 3 highest-risk future hotspots for the coming weeks.
Consider clustering by ward + category, recurring/seasonal patterns (monsoon flooding, summer water shortages, festival waste surges), and unresolved backlogs.

DATA:
${JSON.stringify(summary).slice(0, 6000)}

Return STRICT JSON with an "insights" array of exactly 3 items. Each headline must be specific and actionable.`;

  if (azureEnabled) {
    try {
      const text = await azureChat({ user: prompt, json: true });
      const data = jsonFromResponse(text);
      if (!data?.insights?.length) return res.json({ insights: mockInsights(), mock: true });
      return res.json(data);
    } catch (err) {
      console.error("[/api/predict azure]", err?.message || err);
      return res.json({ insights: mockInsights(), mock: true });
    }
  }

  try {
    const response = await ai.models.generateContent({
      model: MODEL,
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: insightsSchema,
        temperature: 0.5,
      },
    });
    const data = jsonFromResponse(response.text);
    if (!data?.insights?.length) return res.json({ insights: mockInsights(), mock: true });
    res.json(data);
  } catch (err) {
    console.error("[/api/predict]", err?.message || err);
    res.json({ insights: mockInsights(), mock: true });
  }
});

// ─────────────────────────────────────────────────────────────
// 4. Impact story when an issue is resolved (engagement loop)
// ─────────────────────────────────────────────────────────────
app.post("/api/impact", async (req, res) => {
  const { issue } = req.body || {};
  if (!issue) return res.status(400).json({ error: "issue is required" });
  if (!ai && !azureEnabled) return res.json({ story: mockStory(issue), mock: true });

  const prompt = `Write an upbeat 2-sentence community impact story celebrating that this issue was resolved, suitable for sharing. Mention the neighbourhood and the collective effort. Issue: "${issue.title}" in ${issue.ward}. Category: ${issue.category}. ${issue.confirmations || 0} residents backed it. Keep it under 45 words, no hashtags.`;

  if (azureEnabled) {
    try {
      const text = await azureChat({ user: prompt });
      return res.json({ story: text?.trim() || mockStory(issue) });
    } catch (err) {
      console.error("[/api/impact azure]", err?.message || err);
      return res.json({ story: mockStory(issue), mock: true });
    }
  }

  try {
    const response = await ai.models.generateContent({
      model: MODEL,
      contents: prompt,
      config: { temperature: 0.7 },
    });
    res.json({ story: response.text?.trim() || mockStory(issue) });
  } catch (err) {
    console.error("[/api/impact]", err?.message || err);
    res.json({ story: mockStory(issue), mock: true });
  }
});

// ─────────────────────────────────────────────────────────────
// 5. Conversational civic assistant ("Aria") — grounded in live data
// ─────────────────────────────────────────────────────────────
app.post("/api/chat", async (req, res) => {
  const { messages = [], context = {} } = req.body || {};
  const history = Array.isArray(messages) ? messages.slice(-8) : [];
  const userText =
    [...history].reverse().find((m) => m?.role === "user")?.content?.toString().trim() || "";
  if (!userText) return res.status(400).json({ error: "messages are required" });
  if (!ai && !azureEnabled) return res.json({ reply: mockChat(userText, context), mock: true });

  const system = `You are "Aria", the warm, knowledgeable CivicLens AI assistant for residents of ${context.city || "the city"}.
You help citizens report civic problems (potholes, garbage, water leaks, broken streetlights, drainage, traffic, stray animals), check the status of issues, find the responsible municipal department, understand severity, and draft complaints.
Style: friendly, concise (under 80 words, 2-4 sentences), practical, encouraging. Use the LIVE COMMUNITY DATA below for real numbers when relevant. Never invent specific names, phone numbers, or reference IDs. If a problem sounds urgent or dangerous, gently advise contacting emergency services.

LIVE COMMUNITY DATA (JSON):
${JSON.stringify(context).slice(0, 4000)}`;

  const transcript = history
    .map((m) => `${m.role === "assistant" ? "Aria" : "Resident"}: ${String(m.content).slice(0, 500)}`)
    .join("\n");
  const user = `Conversation so far:\n${transcript}\n\nReply as Aria to the resident's most recent message.`;

  if (azureEnabled) {
    try {
      const text = await azureChat({ system, user });
      return res.json({ reply: text?.trim() || mockChat(userText, context) });
    } catch (err) {
      console.error("[/api/chat azure]", err?.message || err);
      return res.json({ reply: mockChat(userText, context), mock: true });
    }
  }

  try {
    const response = await ai.models.generateContent({
      model: MODEL,
      contents: user,
      config: { systemInstruction: system, temperature: 0.5 },
    });
    res.json({ reply: response.text?.trim() || mockChat(userText, context) });
  } catch (err) {
    console.error("[/api/chat]", err?.message || err);
    res.json({ reply: mockChat(userText, context), mock: true });
  }
});

// ─────────────────────────────────────────────────────────────
// 6. Multilingual complaint — translate a draft into a local language
//    so citizens can submit to regional-language municipal offices.
// ─────────────────────────────────────────────────────────────
const SUPPORTED_LANGS = {
  en: "English",
  hi: "Hindi",
  kn: "Kannada",
  ta: "Tamil",
  te: "Telugu",
  bn: "Bengali",
  mr: "Marathi",
};

app.post("/api/translate", async (req, res) => {
  const { text = "", language = "hi" } = req.body || {};
  const src = String(text).trim();
  const langName = SUPPORTED_LANGS[language] || "Hindi";
  if (!src) return res.status(400).json({ error: "text is required" });
  if (!ai && !azureEnabled)
    return res.json({ text: mockTranslate(src, langName), language: langName, mock: true });

  const prompt = `Translate the following municipal complaint letter into ${langName}. Preserve the meaning, the respectful formal tone, and the letter structure (subject line, body, courteous closing). Output ONLY the translated letter in ${langName} script — no notes, no transliteration, no English.

"""${src.slice(0, 4000)}"""`;

  if (azureEnabled) {
    try {
      const out = await azureChat({ user: prompt });
      return res.json({ text: out?.trim() || mockTranslate(src, langName), language: langName });
    } catch (err) {
      console.error("[/api/translate azure]", err?.message || err);
      return res.json({ text: mockTranslate(src, langName), language: langName, mock: true });
    }
  }

  try {
    const response = await ai.models.generateContent({
      model: MODEL,
      contents: prompt,
      config: { temperature: 0.2 },
    });
    res.json({ text: response.text?.trim() || mockTranslate(src, langName), language: langName });
  } catch (err) {
    console.error("[/api/translate]", err?.message || err);
    res.json({ text: mockTranslate(src, langName), language: langName, mock: true });
  }
});

// ─────────────────────────────────────────────────────────────
// 7. Escalation roadmap — an empowering, escalating citizen-action plan
//    grounded in real Indian civic mechanisms (grievance portals, RTI…).
// ─────────────────────────────────────────────────────────────
const escalationSchema = {
  type: Type.OBJECT,
  properties: {
    steps: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          step: { type: Type.INTEGER },
          title: { type: Type.STRING },
          action: { type: Type.STRING },
          channel: { type: Type.STRING },
          timeframe: { type: Type.STRING },
        },
        required: ["step", "title", "action", "channel", "timeframe"],
      },
    },
  },
  required: ["steps"],
};

/** Guarantee sequential step numbers + string fields, even when the model omits or renames them. */
function normalizeSteps(steps) {
  if (!Array.isArray(steps) || !steps.length) return null;
  const pick = (...vals) => {
    for (const v of vals) {
      const s = String(v ?? "").trim();
      if (s) return s;
    }
    return "";
  };
  return steps.slice(0, 6).map((s, i) => ({
    step: i + 1,
    title: pick(s?.title, s?.name, s?.heading).slice(0, 120) || `Step ${i + 1}`,
    action: pick(s?.action, s?.what, s?.detail, s?.description, s?.how).slice(0, 600),
    channel: pick(s?.channel, s?.via, s?.mode, s?.where, s?.medium).slice(0, 120),
    timeframe: pick(s?.timeframe, s?.timeline, s?.wait, s?.waitTime, s?.time, s?.duration, s?.when).slice(
      0,
      120,
    ),
  }));
}

app.post("/api/escalate", async (req, res) => {
  const { issue } = req.body || {};
  if (!issue) return res.status(400).json({ error: "issue is required" });
  if (!ai && !azureEnabled) return res.json({ steps: mockEscalation(issue), mock: true });

  const prompt = `You are a civic-rights guide for citizens of Indian cities. A reported public issue is still unresolved, and the citizen wants to know how to get it fixed. Produce a practical, escalating action plan of exactly 4 steps, from gentle follow-up to formal escalation.
Issue: "${issue.title}" (${issue.category}) in ${issue.ward}. Responsible body: ${issue.department}. Current status: ${issue.status}. Severity ${issue.severity}/100. ${issue.confirmations || 0} residents have confirmed it.
For each step provide: a short title, a concrete action (what to do or say), the channel (e.g. department helpline, municipal grievance-redressal portal, RTI request, local corporator/councillor, public social media), and a realistic timeframe to wait before escalating to the next step. Use real, general Indian civic mechanisms (municipal grievance redressal, the RTI Act 2005, the ward corporator) but do NOT invent specific phone numbers, names, portals, or reference IDs. Return STRICT JSON with a "steps" array of exactly 4 objects, each having EXACTLY these keys: "step" (integer 1-4), "title" (string), "action" (string), "channel" (string), "timeframe" (string). Do not rename or omit any key.`;

  if (azureEnabled) {
    try {
      const out = await azureChat({ user: prompt, json: true });
      const steps = normalizeSteps(jsonFromResponse(out)?.steps);
      if (!steps) return res.json({ steps: mockEscalation(issue), mock: true });
      return res.json({ steps });
    } catch (err) {
      console.error("[/api/escalate azure]", err?.message || err);
      return res.json({ steps: mockEscalation(issue), mock: true });
    }
  }

  try {
    const response = await ai.models.generateContent({
      model: MODEL,
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: escalationSchema,
        temperature: 0.4,
      },
    });
    const steps = normalizeSteps(jsonFromResponse(response.text)?.steps);
    if (!steps) return res.json({ steps: mockEscalation(issue), mock: true });
    res.json({ steps });
  } catch (err) {
    console.error("[/api/escalate]", err?.message || err);
    res.json({ steps: mockEscalation(issue), mock: true });
  }
});

// ─────────────────────────────────────────────────────────────
// Fallback mock generators (keep the demo alive without a key)
// ─────────────────────────────────────────────────────────────
function clamp(n) {
  n = Number(n);
  if (Number.isNaN(n)) return 50;
  return Math.max(0, Math.min(100, Math.round(n)));
}

function mockAnalyze() {
  const samples = [
    {
      category: "pothole",
      subcategory: "Deep pothole",
      title: "Large pothole on main road",
      description:
        "A deep pothole spanning roughly half the lane is visible, with exposed aggregate and standing water. It poses a skidding and vehicle-damage risk to two-wheelers.",
      severity: 74,
      safetyRisk: 68,
      department: DEPARTMENTS.pothole,
      recommendedAction: "Fill and re-surface the affected patch; add temporary warning markers.",
      estimatedResolutionDays: 4,
      tags: ["road", "pothole", "safety"],
    },
    {
      category: "garbage",
      subcategory: "Overflowing bin",
      title: "Garbage overflowing at street corner",
      description:
        "A public bin is overflowing with mixed waste spilling onto the footpath, attracting stray animals and creating a hygiene hazard for pedestrians.",
      severity: 58,
      safetyRisk: 35,
      department: DEPARTMENTS.garbage,
      recommendedAction: "Schedule immediate clearance and increase pickup frequency for this point.",
      estimatedResolutionDays: 2,
      tags: ["garbage", "hygiene", "footpath"],
    },
  ];
  return samples[Math.floor(Math.random() * samples.length)];
}

function mockComplaint(issue) {
  return `Subject: Request for urgent resolution — ${issue.title}, ${issue.ward}

To the ${issue.department},

I wish to formally report a civic issue at ${issue.address}, ${issue.ward}. ${issue.description} This has been confirmed by ${issue.confirmations || 0} local residents and is causing genuine inconvenience and safety concern in our neighbourhood.

I request that the concerned team inspect and resolve this at the earliest, ideally within a reasonable timeframe given its severity. Kindly treat this as a priority and update the community on the action taken.

Thank you for your prompt attention.

Regards,
A concerned resident (via CivicLens)`;
}

function mockInsights() {
  return [
    {
      ward: "Koramangala",
      category: "sewage",
      riskLevel: "high",
      headline: "Monsoon drainage overflow risk rising in Koramangala",
      rationale:
        "Repeated sewage and water-logging reports cluster near low-lying junctions, and the pattern intensifies ahead of monsoon weeks.",
      recommendation: "Pre-clear stormwater drains and inspect the three recurring choke points before heavy rainfall.",
    },
    {
      ward: "Whitefield",
      category: "pothole",
      riskLevel: "medium",
      headline: "Road surface degradation building up along Whitefield arterial",
      rationale:
        "A growing backlog of unresolved pothole reports along a single corridor indicates accelerating surface failure.",
      recommendation: "Bundle the corridor into one re-surfacing work order instead of patching individually.",
    },
    {
      ward: "Indiranagar",
      category: "garbage",
      riskLevel: "medium",
      headline: "Waste pile-up likely around Indiranagar market this weekend",
      rationale:
        "Garbage reports spike near the market on weekends, and frequency is trending upward week over week.",
      recommendation: "Add a weekend collection round and a temporary extra bin near the market entrance.",
    },
  ];
}

function mockStory(issue) {
  return `Great news for ${issue.ward}! The "${issue.title}" that neighbours rallied around has been resolved. Small reports, big community wins. 🌱`;
}

/** Keyword-based text triage fallback — no key needed. */
function mockAnalyzeText(text) {
  const q = String(text).toLowerCase();
  let category = CATEGORY_ENUM.find((c) => q.includes(c.replace(/_/g, " "))) || "other";
  if (category === "other") {
    for (const [kw, cat] of Object.entries(CATEGORY_ALIASES)) {
      if (q.includes(kw.replace(/_/g, " "))) {
        category = cat;
        break;
      }
    }
  }
  const label = category.replace(/_/g, " ");
  return {
    category,
    subcategory: "Citizen description",
    title: category === "other" ? "Civic issue reported" : `Reported ${label} issue`,
    description:
      text.trim().slice(0, 300) || "A civic issue was described by a community member.",
    severity: 55,
    safetyRisk: 40,
    department: DEPARTMENTS[category] || DEPARTMENTS.other,
    recommendedAction: "Inspect the reported location and carry out the necessary repair.",
    estimatedResolutionDays: 4,
    tags: [category, "described"],
  };
}

/** Translation fallback — real translation needs a live AI key. */
function mockTranslate(text, langName) {
  return `[${langName}] A live AI key is needed for on-device translation. Showing the original draft:\n\n${text}`;
}

/** Generic escalation roadmap fallback grounded in real Indian civic channels. */
function mockEscalation(issue) {
  const dept = issue.department || "the concerned municipal department";
  return [
    {
      step: 1,
      title: "Follow up with the department",
      action: `Contact ${dept} quoting the issue and exact location in ${issue.ward}, and politely ask for an action timeline.`,
      channel: "Department helpline / ward office",
      timeframe: "Now — allow 3–5 working days",
    },
    {
      step: 2,
      title: "File on the municipal grievance portal",
      action: "Log the complaint on your city's online grievance-redressal system and save the complaint number to track progress.",
      channel: "Municipal grievance portal / app",
      timeframe: "If unresolved after ~5 days",
    },
    {
      step: 3,
      title: "Involve your ward corporator",
      action: "Share the issue, photos and neighbours' confirmations with your local corporator/councillor to add political weight.",
      channel: "Local corporator / councillor",
      timeframe: "If unresolved after ~2 weeks",
    },
    {
      step: 4,
      title: "File an RTI request",
      action: "Submit an RTI (Right to Information Act, 2005) asking the current status and the official responsible — this legally compels a reply.",
      channel: "RTI application",
      timeframe: "If still unresolved after ~30 days",
    },
  ];
}

/** Data-aware assistant fallback — answers from the live context, no key needed. */
function mockChat(text, ctx = {}) {
  const q = String(text).toLowerCase();
  const s = ctx.stats || {};
  const topWard = (ctx.byWard || [])[0];
  const topCat = (ctx.byCategory || [])[0];
  const top = (ctx.topIssues || [])[0];

  if (/\b(hi|hello|hey|namaste|help|what can you|who are you)\b/.test(q))
    return `Hi! I'm Aria, your CivicLens assistant. I'm tracking ${s.total ?? 0} community reports right now. I can help you file a new issue, check status (${s.open ?? 0} open), find the right department, or draft a complaint. What would you like to do?`;

  if (/\b(report|file|submit|raise|complain about|how do i)\b/.test(q))
    return `Easy — tap the green ➕ button, snap a photo or short video, and I'll auto-detect the category, severity and the correct municipal department, then file it in one tap. Nearby duplicates get merged automatically so your voice still counts.`;

  if (/\b(status|update|progress|track|resolved|pending|open)\b/.test(q))
    return `Your community has ${s.open ?? 0} open and ${s.resolved ?? 0} resolved issues — a ${s.resolutionRate ?? 0}% resolution rate. Open any issue to follow its live tracking timeline from Reported → Verified → In Progress → Resolved.`;

  if (/\b(department|who|responsible|contact|escalate|authority)\b/.test(q))
    return `CivicLens routes every report to the right body automatically — potholes → Public Works, garbage → Solid Waste Management, leaks → Water Board, and so on. Open an issue and tap "Draft complaint" for a ready-to-send official letter.`;

  if (/\b(ward|area|near|nearby|hotspot|worst|most|where)\b/.test(q))
    return topWard
      ? `${topWard.ward} has the most activity right now with ${topWard.count} report(s), and the top category citywide is ${topCat ? topCat.category : "varied"}. Check the Insights tab for AI hotspot forecasts before they escalate.`
      : `Open the Map tab to explore live issues by area, or the Insights tab for predictive hotspots.`;

  if (/\b(pothole|garbage|trash|waste|water|leak|light|lamp|sewage|drain|traffic|animal|dog)\b/.test(q))
    return `Good call. Snap a clear photo of it and I'll grade the severity and safety risk, then route it to the right department with a recommended fix and realistic ETA. Want to start a report?`;

  if (/\b(point|badge|level|leaderboard|rank|reward|score)\b/.test(q))
    return `You earn points for reporting (+10), verifying (+5), and confirming resolutions (+15), unlocking badges and climbing civic tiers. Check the Ranks tab to see where you stand in your ward.`;

  return `I can help you report a problem, check what's happening locally (${s.open ?? 0} open of ${s.total ?? 0} tracked), find the right department, or draft a complaint.${top ? ` For example, "${top.title}" in ${top.ward} is currently ${String(top.status).replace("_", " ")}.` : ""} Ask me anything civic!`;
}

// ─────────────────────────────────────────────────────────────
// Serve the built React app for single-service production deploys (Cloud Run /
// Google AI Studio). In development Vite serves the client on :5173, so this
// only activates when a production build (dist/) is present next to the server.
// ─────────────────────────────────────────────────────────────
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const distDir = path.join(__dirname, "..", "dist");
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  // SPA fallback: send index.html for any non-API GET so client-side routing works.
  app.use((req, res, next) => {
    if (req.method !== "GET" || req.path.startsWith("/api")) return next();
    res.sendFile(path.join(distDir, "index.html"));
  });
}

app.listen(PORT, () => {
  const mode = azureEnabled
    ? `Azure OpenAI: ${AZURE_DEPLOY}`
    : ai
      ? "Gemini enabled"
      : "MOCK mode — set GEMINI_API_KEY";
  console.log(`CivicLens API on http://localhost:${PORT}  (${mode})`);
});
