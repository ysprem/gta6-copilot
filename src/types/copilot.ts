export type Platform = 'PS5' | 'Xbox' | 'PC';

export type SpoilerLevel = 'nudge' | 'walkthrough' | 'gold';

export type GeminiModelId =
  | 'openrouter/free'
  | 'nvidia/nemotron-3.5-super-vl:free'
  | 'google/gemma-4-31b-it:free'
  | 'gemini-4-hydrogen'
  | 'gemini-3.8-flash'
  | 'gemini-3.5-flash-lite';

export interface CapturedFrame {
  id: string;
  /** Data URL (image/jpeg) compressed for fast upload */
  dataUrl: string;
  /** Optional timestamp label for video keyframes, e.g. "0:04" */
  timestampLabel?: string;
  width: number;
  height: number;
}

export interface AnnotationStroke {
  id: string;
  /** Normalized 0..1 coordinates on the active frame */
  points: Array<{ x: number; y: number }>;
}

export interface TacticalStep {
  title: string;
  detail: string;
  /** Optional platform button hints e.g. ["L1", "R2"] */
  controls?: string[];
}

export interface GroundingSource {
  title: string;
  uri: string;
}

export interface TacticalBrief {
  id: string;
  createdAt: number;
  platform: Platform;
  spoilerLevel: SpoilerLevel;
  modelUsed: string;
  userQuestion: string;
  /** Detected mission or free-roam activity name */
  missionTitle: string;
  /** Area / district / setting seen on screen */
  locationHint: string;
  /** Objective text or HUD details read directly off the screen */
  hudReadout: string;
  /** Short 1-2 sentence immediate next action (also spoken aloud in Hands-Free mode) */
  immediateAction: string;
  /** Concrete step-by-step plan tailored to the user's platform */
  steps: TacticalStep[];
  /** Stealth / combat / driving pro tip */
  proTip: string;
  /** Optional Gold Medal / 100% hidden requirement or warning */
  goldRequirement?: string;
  /** Exact search query to open live guides if needed */
  searchQuery: string;
  /** Grounded citations if Search Grounding was enabled */
  sources?: GroundingSource[];
  /** Small thumbnail dataUrl saved in local mission history */
  thumbnailDataUrl?: string;
  /** Pin favorite guides/tricks to the top of Mission Log */
  pinned?: boolean;
  /** Follow-up Q&A exchanges attached to this briefing */
  followUps?: Array<{
    id: string;
    question: string;
    answer: string;
    createdAt: number;
  }>;
}

export interface CopilotSettings {
  platform: Platform;
  spoilerLevel: SpoilerLevel;
  model: GeminiModelId;
  handsFreeVoice: boolean;
  enableSearchGrounding: boolean;
  /** Optional user-supplied Gemini API key stored only in browser localStorage */
  userApiKey: string;
}

export interface AnalyzeRequestPayload {
  /** Base64 JPEG images (without data:... prefix), 1 for screenshot or up to 5 for video clip */
  framesBase64: string[];
  /** Optional timestamp labels matching framesBase64 */
  frameLabels?: string[];
  hasCircleAnnotation: boolean;
  question: string;
  platform: Platform;
  spoilerLevel: SpoilerLevel;
  model: GeminiModelId;
  enableSearchGrounding: boolean;
  /** Optional prior briefing context for fast follow-up questions */
  followUpContext?: {
    missionTitle: string;
    hudReadout: string;
    immediateAction: string;
  };
}

export interface AnalyzeApiResponse {
  brief?: Omit<TacticalBrief, 'id' | 'createdAt' | 'thumbnailDataUrl' | 'followUps'>;
  followUpAnswer?: string;
  modelUsed: string;
  sources?: GroundingSource[];
  error?: string;
}

export type TipCategory =
  | 'Things to Do'
  | 'Side Missions'
  | 'Hacks & Tricks'
  | 'Obscure Facts'
  | 'Secrets'
  | 'Tips';

export interface GameTip {
  id: string;
  title: string;
  summary: string;
  category: TipCategory;
  sourceName: string;
  sourceUrl?: string;
  publishedAt?: string;
  isLive: boolean;
}

export interface LiveTipsResponse {
  tips: GameTip[];
  fetchedAt: number;
  poweredBy: string;
  liveFeedCount: number;
}

