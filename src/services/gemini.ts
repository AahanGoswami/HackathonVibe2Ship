import type { AnalysisResult, ChatMessage, EscalationStep, Issue, PredictiveInsight } from "../types";

/**
 * Thin client for the server-side Gemini endpoints (server/index.js).
 * Keeping the model calls on the server mirrors how Google AI Studio runs
 * Gemini server-side, so the API key is never exposed in the browser.
 */

async function postJson<T>(url: string, body: unknown): Promise<T> {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`Request failed: ${res.status}`);
  return (await res.json()) as T;
}

/** Strip the `data:image/...;base64,` prefix so the server gets raw base64. */
function rawBase64(dataUrl: string): { data: string; mimeType: string } {
  const match = dataUrl.match(/^data:(.+?);base64,(.*)$/);
  if (match) return { mimeType: match[1], data: match[2] };
  return { mimeType: "image/jpeg", data: dataUrl };
}

export async function analyzeImage(
  dataUrl: string,
  locationText = "",
): Promise<AnalysisResult & { mock?: boolean }> {
  const { data, mimeType } = rawBase64(dataUrl);
  return postJson("/api/analyze", { imageBase64: data, mimeType, locationText });
}

/** Triage a free-text / voice description of an issue into structured civic data. */
export async function analyzeText(
  description: string,
  locationText = "",
): Promise<AnalysisResult & { mock?: boolean }> {
  return postJson("/api/analyze-text", { description, locationText });
}

export async function draftComplaint(
  issue: Issue,
): Promise<{ complaint: string; mock?: boolean }> {
  return postJson("/api/draft", { issue });
}

export async function predictInsights(summary: unknown): Promise<{
  insights: PredictiveInsight[];
  mock?: boolean;
}> {
  return postJson("/api/predict", { summary });
}

export async function generateImpactStory(
  issue: Issue,
): Promise<{ story: string; mock?: boolean }> {
  return postJson("/api/impact", { issue });
}

/** Translate a drafted complaint into a regional Indian language. */
export async function translateComplaint(
  text: string,
  language: string,
): Promise<{ text: string; language: string; mock?: boolean }> {
  return postJson("/api/translate", { text, language });
}

/** Get an escalating, citizen-action roadmap for an unresolved issue. */
export async function escalationPlan(
  issue: Issue,
): Promise<{ steps: EscalationStep[]; mock?: boolean }> {
  return postJson("/api/escalate", { issue });
}

/** Chat with the grounded CivicLens assistant ("Aria"). */
export async function chatAssistant(
  messages: ChatMessage[],
  context: unknown,
): Promise<{ reply: string; mock?: boolean }> {
  return postJson("/api/chat", { messages, context });
}

export async function checkHealth(): Promise<{ ok: boolean; geminiEnabled: boolean }> {
  const res = await fetch("/api/health");
  return res.json();
}
