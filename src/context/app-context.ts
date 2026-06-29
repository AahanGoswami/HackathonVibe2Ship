import { createContext, useContext } from "react";
import type { ActivityEvent, AnalysisResult, GeoPoint, Issue, User } from "../types";

export interface ReportInput {
  analysis: AnalysisResult;
  location: GeoPoint;
  address: string;
  ward: string;
  photoUrl?: string;
  mediaType?: "image" | "video";
  mediaId?: string;
}

export interface ReportResult {
  issue: Issue;
  duplicateOf?: Issue;
}

export interface AppContextValue {
  issues: Issue[];
  users: User[];
  activity: ActivityEvent[];
  currentUser: User;
  geminiEnabled: boolean;
  ready: boolean;
  getIssue: (id: string) => Issue | undefined;
  reportIssue: (input: ReportInput) => ReportResult;
  upvote: (id: string) => void;
  confirmSighting: (id: string) => void;
  advanceStatus: (id: string) => void;
  addComment: (id: string, text: string) => void;
  setDraft: (id: string, complaint: string) => void;
  setImpactStory: (id: string, story: string) => void;
  resetDemo: () => void;
}

export const AppContext = createContext<AppContextValue | null>(null);

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used within AppProvider");
  return ctx;
}
