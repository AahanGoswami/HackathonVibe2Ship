export type IssueCategory =
  | "pothole"
  | "water"
  | "streetlight"
  | "garbage"
  | "sewage"
  | "traffic"
  | "stray_animals"
  | "other";

export type IssueStatus = "reported" | "verified" | "in_progress" | "resolved";

export interface GeoPoint {
  lat: number;
  lng: number;
}

export interface Comment {
  id: string;
  userId: string;
  userName: string;
  text: string;
  createdAt: number;
}

export interface StatusEvent {
  status: IssueStatus;
  at: number;
  note?: string;
}

export interface Issue {
  id: string;
  title: string;
  description: string;
  category: IssueCategory;
  subcategory?: string;
  /** 0-100 AI-assessed severity */
  severity: number;
  /** 0-100 AI-assessed safety risk to public */
  safetyRisk: number;
  status: IssueStatus;
  department: string;
  recommendedAction?: string;
  estimatedResolutionDays?: number;
  tags?: string[];
  location: GeoPoint;
  address: string;
  ward: string;
  photoUrl?: string;
  /** "image" (default) or "video" — set when the report includes a clip */
  mediaType?: "image" | "video";
  /** IndexedDB key for the full-resolution photo / video blob */
  mediaId?: string;
  resolutionPhotoUrl?: string;
  reporterId: string;
  reporterName: string;
  upvotes: number;
  /** number of community members who confirmed they see this issue too */
  confirmations: number;
  /** if this report was detected as a duplicate, the id of the canonical issue */
  duplicateOf?: string | null;
  comments: Comment[];
  statusHistory: StatusEvent[];
  draftComplaint?: string;
  impactStory?: string;
  /** whether the current device user has upvoted (client-side convenience) */
  hasUpvoted?: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface User {
  id: string;
  name: string;
  avatarColor: string;
  points: number;
  badges: string[];
  reportsCount: number;
  verificationsCount: number;
  ward: string;
}

/** Structured result returned by the Gemini vision triage endpoint. */
export interface AnalysisResult {
  category: IssueCategory;
  subcategory: string;
  title: string;
  description: string;
  severity: number;
  safetyRisk: number;
  department: string;
  recommendedAction: string;
  estimatedResolutionDays: number;
  tags: string[];
}

export interface PredictiveInsight {
  ward: string;
  category: IssueCategory;
  riskLevel: "low" | "medium" | "high";
  headline: string;
  rationale: string;
  recommendation: string;
}

/** A single step in the AI-generated escalation roadmap for an unresolved issue. */
export interface EscalationStep {
  step: number;
  title: string;
  action: string;
  channel: string;
  timeframe: string;
}

/** A single turn in the CivicLens AI assistant ("Aria") conversation. */
export interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

/** A single event in the real-time community activity stream. */
export type ActivityKind =
  | "report"
  | "confirm"
  | "verify"
  | "status"
  | "resolve"
  | "comment";

export interface ActivityEvent {
  id: string;
  kind: ActivityKind;
  issueId: string;
  issueTitle: string;
  category: IssueCategory;
  ward: string;
  userName: string;
  status?: IssueStatus;
  at: number;
}
