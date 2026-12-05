import type {
  AnalyzeApiResponse,
  AnalyzeRequestPayload,
  GeminiModelId,
  GroundingSource,
  Platform,
  SpoilerLevel,
  TacticalBrief,
} from '../types/copilot';
import {
  buildAnalyzeUserPrompt,
  buildSystemPrompt,
  extractJsonFromModelText,
  normalizeBriefPayload,
} from './promptBuilder';

const FALLBACK_CHAIN: Record<GeminiModelId, GeminiModelId[]> = {
  'gemini-4-hydrogen': ['gemini-4-hydrogen', 'gemini-3.8-flash', 'gemini-3.5-flash-lite'],
  'gemini-3.8-flash': ['gemini-3.8-flash', 'gemini-4-hydrogen', 'gemini-3.5-flash-lite'],
  'gemini-3.5-flash-lite': ['gemini-3.5-flash-lite', 'gemini-3.8-flash'],
};

interface GeminiRawResponse {
  candidates?: Array<{
    content?: {
      parts?: Array<{ text?: string }>;
    };
    groundingMetadata?: {
      groundingChunks?: Array<{
        web?: { title?: string; uri?: string };
      }>;
    };
  }>;
  error?: { message?: string; code?: number; status?: string };
}

async function callGeminiDirect(
  apiKey: string,
  payload: AnalyzeRequestPayload
): Promise<AnalyzeApiResponse> {
  const models = FALLBACK_CHAIN[payload.model] ?? ['gemini-4-hydrogen', 'gemini-3.8-flash'];
  const systemInstruction = buildSystemPrompt(payload.platform, payload.spoilerLevel);
  const userText = buildAnalyzeUserPrompt(payload);

  const imageParts = payload.framesBase64.map((b64) => ({
    inline_data: {
      mime_type: 'image/jpeg',
      data: b64,
    },
  }));

  let lastError = 'Gemini API request failed.';

  for (const modelId of models) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      modelId
    )}:generateContent?key=${encodeURIComponent(apiKey)}`;

    const body: Record<string, unknown> = {
      system_instruction: { parts: [{ text: systemInstruction }] },
      contents: [
        {
          role: 'user',
          parts: [...imageParts, { text: userText }],
        },
      ],
      generationConfig: {
        temperature: 0.35,
        maxOutputTokens: payload.followUpContext ? 512 : 1200,
      },
    };

    if (payload.enableSearchGrounding) {
      body.tools = [{ google_search: {} }];
    }

    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });

    const data = (await res.json().catch(() => ({}))) as GeminiRawResponse;

    if (!res.ok) {
      lastError = data.error?.message || `HTTP ${res.status} from ${modelId}`;
      // Retry next fallback model on rate-limit, overload, or unavailable model
      if (res.status === 429 || res.status === 503 || res.status === 404) {
        continue;
      }
      throw new Error(lastError);
    }

    const candidate = data.candidates?.[0];
    const text =
      candidate?.content?.parts
        ?.map((p) => p.text ?? '')
        .join('')
        .trim() ?? '';

    if (!text) {
      lastError = `Empty response from ${modelId}`;
      continue;
    }

    const sources: GroundingSource[] = (
      candidate?.groundingMetadata?.groundingChunks ?? []
    )
      .map((c) => c.web)
      .filter((w): w is { title: string; uri: string } => Boolean(w?.uri))
      .map((w) => ({ title: w.title || w.uri, uri: w.uri }))
      .slice(0, 5);

    if (payload.followUpContext) {
      return {
        followUpAnswer: text,
        modelUsed: modelId,
        sources: sources.length > 0 ? sources : undefined,
      };
    }

    const parsed = extractJsonFromModelText(text);
    const brief = normalizeBriefPayload(parsed, {
      platform: payload.platform,
      spoilerLevel: payload.spoilerLevel,
      modelUsed: modelId,
      userQuestion: payload.question,
    });

    return {
      brief: { ...brief, sources: sources.length > 0 ? sources : undefined },
      modelUsed: modelId,
      sources: sources.length > 0 ? sources : undefined,
    };
  }

  throw new Error(lastError);
}

/**
 * Checks whether the Vercel deployment has a server-side GEMINI_API_KEY configured.
 */
export async function checkServerStatus(): Promise<{
  serverKeyConfigured: boolean;
  defaultModel: string;
}> {
  try {
    const res = await fetch('/api/health');
    if (!res.ok) return { serverKeyConfigured: false, defaultModel: 'gemini-4-hydrogen' };
    const data = (await res.json()) as {
      serverKeyConfigured?: boolean;
      defaultModel?: string;
    };
    return {
      serverKeyConfigured: Boolean(data.serverKeyConfigured),
      defaultModel: data.defaultModel || 'gemini-4-hydrogen',
    };
  } catch {
    return { serverKeyConfigured: false, defaultModel: 'gemini-4-hydrogen' };
  }
}

/**
 * Primary analysis entry point:
 * - If the user supplied their own API key in Settings, calls Gemini directly from browser.
 * - Otherwise calls the Vercel Serverless Function `/api/analyze` (which uses server GEMINI_API_KEY).
 */
export async function analyzeGameplay(
  payload: AnalyzeRequestPayload,
  userApiKey: string
): Promise<AnalyzeApiResponse> {
  const trimmedKey = userApiKey.trim();
  if (trimmedKey) {
    return callGeminiDirect(trimmedKey, payload);
  }

  const res = await fetch('/api/analyze', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  const data = (await res.json().catch(() => ({}))) as AnalyzeApiResponse;
  if (!res.ok || data.error) {
    throw new Error(
      data.error ||
        'No Gemini API key configured yet. Add GEMINI_API_KEY in Vercel or paste a free Google AI Studio key in Settings.'
    );
  }
  return data;
}

/**
 * Sample demo tactical briefing so anyone can preview the full hands-free HUD,
 * checklist, and voice readout before connecting an API key.
 */
export function buildSampleBrief(
  platform: Platform,
  spoilerLevel: SpoilerLevel
): TacticalBrief {
  const coverBtn = platform === 'PS5' ? 'R1' : platform === 'Xbox' ? 'RB' : 'Q';
  const aimBtn = platform === 'PS5' ? 'L2' : platform === 'Xbox' ? 'LT' : 'RMB';
  const wheelBtn = platform === 'PS5' ? 'L1' : platform === 'Xbox' ? 'LB' : 'Tab';
  const interactBtn = platform === 'PS5' ? '△' : platform === 'Xbox' ? 'Y' : 'E';

  return {
    id: `sample_${Date.now()}`,
    createdAt: Date.now(),
    platform,
    spoilerLevel,
    modelUsed: 'gemini-4-hydrogen (sample preview)',
    userQuestion: 'How do I slip past the security gate without triggering a 3-star chase?',
    missionTitle: 'Vice Port Yard · Stealth Infiltration (Sample)',
    locationHint: 'Vice City Docks — Container Loading Bay',
    hudReadout: 'Objective: Reach the Manifest Office · Wanted: 0 Stars · 2 guards patrolling east gate',
    immediateAction: `Hug the blue shipping container on your left using ${coverBtn}, wait for the spotlight guard to turn east, then climb the yellow ladder to bypass the front gate completely.`,
    steps: [
      {
        title: 'Take Cover on Left Container',
        detail: `Snap into hard cover against the stacked container using ${coverBtn} so the security camera cone sweeps past you.`,
        controls: [coverBtn],
      },
      {
        title: 'Switch to Suppressed Sidearm',
        detail: `Hold ${wheelBtn} to equip your silenced pistol before rounding the corner—firing unsuppressed instantly alerts the dock patrol.`,
        controls: [wheelBtn, aimBtn],
      },
      {
        title: 'Take the Catwalk Bypass',
        detail: `Climb the yellow maintenance ladder behind the forklift and drop onto the office roof, then press ${interactBtn} at the unlocked roof hatch.`,
        controls: [interactBtn],
      },
    ],
    proTip:
      'Keep a fast getaway vehicle parked facing the highway exit before entering the yard—if stealth breaks, you save 15 seconds on the getaway.',
    goldRequirement:
      spoilerLevel === 'nudge'
        ? undefined
        : 'Gold Medal Checklist: Zero alarms triggered • Under 06:30 mission time • 100% headshots if spotted.',
    searchQuery: 'GTA 6 Vice Port Yard stealth mission walkthrough',
  };
}
