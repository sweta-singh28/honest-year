import { dominantYear } from "@/lib/evidence";
import type { Analysis, Answer, ChallengeResult, Entry, Insight, Plan, Profile, Story, Visibility } from "@/lib/types";

export interface Turn {
  question: string;
  answer: Answer;
}

export interface SavedStory {
  story: Story;
  /** The shareable set this story was written from. See shareableFingerprint. */
  fingerprint: string;
  withheld: number;
}

export interface YearState {
  profile: Profile;
  entries: Entry[];
  privateTerms: string;
  analysis: Analysis | null;
  /** True when entries changed after the insights were written. */
  isAnalysisStale: boolean;
  turns: Turn[];
  /** The latest reply to a challenge, by insight ID. */
  challengeReplies: Record<string, Pick<ChallengeResult, "verdict" | "reply">>;
  plan: Plan | null;
  isPlanStale: boolean;
  story: SavedStory | null;
}

export type YearAction =
  | { type: "restored"; state: YearState }
  | { type: "cleared" }
  | { type: "profileChanged"; profile: Partial<Profile> }
  | { type: "entriesAdded"; entries: Entry[] }
  | { type: "visibilityChanged"; ids: string[]; visibility: Visibility }
  | { type: "privateTermsChanged"; privateTerms: string }
  | { type: "analyzed"; analysis: Analysis }
  | { type: "answered"; turn: Turn }
  | { type: "challenged"; note: Entry; result: ChallengeResult }
  | { type: "insightStatusChanged"; id: string; status: Insight["status"] }
  | { type: "planned"; plan: Plan }
  | { type: "storyWritten"; story: SavedStory };

export const initialState: YearState = {
  profile: { subject: "person", name: "", year: new Date().getFullYear() },
  entries: [],
  privateTerms: "",
  analysis: null,
  isAnalysisStale: false,
  turns: [],
  challengeReplies: {},
  plan: null,
  isPlanStale: false,
  story: null,
};

/** Marks everything the AI wrote as out of date after its source changed. */
function withStaleResults(state: YearState): YearState {
  return { ...state, isAnalysisStale: state.analysis !== null, isPlanStale: state.plan !== null };
}

function replaceInsight(state: YearState, id: string, update: (insight: Insight) => Insight): YearState {
  if (!state.analysis) return state;
  const insights = state.analysis.insights.map((insight) => (insight.id === id ? update(insight) : insight));
  return { ...state, analysis: { ...state.analysis, insights }, isPlanStale: state.plan !== null };
}

export function yearReducer(state: YearState, action: YearAction): YearState {
  switch (action.type) {
    case "restored":
      return action.state;
    case "cleared":
      return initialState;
    case "profileChanged":
      return withStaleResults({ ...state, profile: { ...state.profile, ...action.profile } });
    case "entriesAdded": {
      const entries = [...state.entries, ...action.entries];
      const year = dominantYear(entries) ?? state.profile.year;
      return withStaleResults({ ...state, entries, profile: { ...state.profile, year } });
    }
    case "visibilityChanged": {
      const ids = new Set(action.ids);
      const entries = state.entries.map((entry) =>
        ids.has(entry.id) ? { ...entry, visibility: action.visibility } : entry,
      );
      return withStaleResults({ ...state, entries });
    }
    case "privateTermsChanged":
      return { ...state, privateTerms: action.privateTerms };
    case "analyzed":
      return {
        ...state,
        analysis: action.analysis,
        isAnalysisStale: false,
        challengeReplies: {},
        isPlanStale: state.plan !== null,
      };
    case "answered":
      return { ...state, turns: [...state.turns, action.turn] };
    case "challenged": {
      const { insight, verdict, reply } = action.result;
      const updated = replaceInsight(state, insight.id, () => insight);
      return {
        ...updated,
        entries: [...state.entries, action.note],
        challengeReplies: { ...state.challengeReplies, [insight.id]: { verdict, reply } },
      };
    }
    case "insightStatusChanged":
      return replaceInsight(state, action.id, (insight) => ({ ...insight, status: action.status }));
    case "planned":
      return { ...state, plan: action.plan, isPlanStale: false };
    case "storyWritten":
      return { ...state, story: action.story };
  }
}
