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

const GEMINI_FALLBACK_CHAIN: Record<string, string[]> = {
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

interface OpenRouterRawResponse {
  model?: string;
  choices?: Array<{
    message?: { content?: string | Array<{ type?: string; text?: string }> };
  }>;
  error?: { message?: string };
}

function isOpenRouterKey(key: string): boolean {
  return key.startsWith('sk-or-');
}

function isOpenRouterModel(model: string): boolean {
  return model.includes('/');
}

async function callOpenRouterDirect(
  apiKey: string,
  payload: AnalyzeRequestPayload
): Promise<AnalyzeApiResponse> {
  const systemInstruction = buildSystemPrompt(payload.platform, payload.spoilerLevel);
  const userText = buildAnalyzeUserPrompt(payload);
  const hasImages = payload.framesBase64.length > 0;

  const defaults = hasImages
    ? ['nvidia/nemotron-3.5-super-vl:free', 'google/gemma-4-31b-it:free', 'openrouter/free']
    : ['openrouter/free', 'nvidia/nemotron-3.5-super-vl:free', 'google/gemma-4-31b-it:free'];

  const chain = isOpenRouterModel(payload.model)
    ? [payload.model, ...defaults.filter((m) => m !== payload.model)]
    : defaults;

  const userContent = hasImages
    ? [
        ...payload.framesBase64.map((b64) => ({
          type: 'image_url',
          image_url: { url: `data:image/jpeg;base64,${b64}` },
        })),
        { type: 'text', text: userText },
      ]
    : userText;

  let lastError = 'OpenRouter request failed.';

  for (const modelId of chain) {
    const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
        'HTTP-Referer': typeof window !== 'undefined' ? window.location.origin : 'https://gta6-copilot.vercel.app',
        'X-Title': 'GTA 6 Co-Pilot',
      },
      body: JSON.stringify({
        model: modelId,
        messages: [
          { role: 'system', content: systemInstruction },
          { role: 'user', content: userContent },
        ],
        temperature: 0.3,
        max_tokens: payload.followUpContext ? 700 : 2400,
      }),
    });

    const data = (await res.json().catch(() => ({}))) as OpenRouterRawResponse;
    if (!res.ok) {
      lastError = data.error?.message || `HTTP ${res.status} from ${modelId}`;
      continue;
    }

    const rawContent = data.choices?.[0]?.message?.content;
    const text =
      typeof rawContent === 'string'
        ? rawContent.trim()
        : Array.isArray(rawContent)
          ? rawContent
              .map((p) => p.text ?? '')
              .join('')
              .trim()
          : '';

    if (!text) {
      lastError = `Empty response from ${modelId}`;
      continue;
    }

    const usedModel = data.model || modelId;

    if (payload.followUpContext) {
      return { followUpAnswer: text, modelUsed: usedModel };
    }

    try {
      const parsed = extractJsonFromModelText(text);
      const brief = normalizeBriefPayload(parsed, {
        platform: payload.platform,
        spoilerLevel: payload.spoilerLevel,
        modelUsed: usedModel,
        userQuestion: payload.question,
      });
      return { brief, modelUsed: usedModel };
    } catch {
      const fallbackText = text.replace(/```[\s\S]*?```/g, '').trim();
      return {
        modelUsed: usedModel,
        brief: {
          platform: payload.platform,
          spoilerLevel: payload.spoilerLevel,
          modelUsed: usedModel,
          userQuestion: payload.question || 'What should I do next?',
          missionTitle: payload.question || 'GTA 6 Tactical Brief',
          locationHint: 'Leonida',
          hudReadout: hasImages ? 'Visual scene analyzed' : 'Quick tactical query',
          immediateAction: fallbackText.slice(0, 260),
          steps: [{ title: 'Tactical Breakdown', detail: fallbackText }],
          proTip: 'Use cover and check your minimap radar before advancing.',
          searchQuery: `GTA 6 ${payload.question || 'mission'} walkthrough`,
        },
      };
    }
  }

  throw new Error(lastError);
}

async function callGeminiDirect(
  apiKey: string,
  payload: AnalyzeRequestPayload
): Promise<AnalyzeApiResponse> {
  const models = GEMINI_FALLBACK_CHAIN[payload.model] ?? [
    'gemini-4-hydrogen',
    'gemini-3.8-flash',
    'gemini-3.5-flash-lite',
  ];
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
 * Checks whether the Vercel deployment has OPENROUTER_API_KEY or GEMINI_API_KEY configured.
 */
export async function checkServerStatus(): Promise<{
  serverKeyConfigured: boolean;
  providers: { openrouter: boolean; gemini: boolean };
  defaultModel: GeminiModelId;
}> {
  try {
    const res = await fetch('/api/health');
    if (!res.ok) {
      return {
        serverKeyConfigured: false,
        providers: { openrouter: false, gemini: false },
        defaultModel: 'openrouter/free',
      };
    }
    const data = (await res.json()) as {
      serverKeyConfigured?: boolean;
      providers?: { openrouter?: boolean; gemini?: boolean };
      defaultModel?: GeminiModelId;
    };
    return {
      serverKeyConfigured: Boolean(data.serverKeyConfigured),
      providers: {
        openrouter: Boolean(data.providers?.openrouter),
        gemini: Boolean(data.providers?.gemini),
      },
      defaultModel: data.defaultModel || 'openrouter/free',
    };
  } catch {
    return {
      serverKeyConfigured: false,
      providers: { openrouter: false, gemini: false },
      defaultModel: 'openrouter/free',
    };
  }
}

/**
 * Primary analysis entry point:
 * - If user supplied a browser key: tries it directly, and if it fails while the
 *   Vercel server key is active, automatically rescues via `/api/analyze` so a stale
 *   or depleted local key never breaks the app.
 * - Otherwise calls `/api/analyze` on Vercel (supports OPENROUTER_API_KEY & GEMINI_API_KEY).
 */
export async function analyzeGameplay(
  payload: AnalyzeRequestPayload,
  userApiKey: string,
  serverKeyConfigured = false
): Promise<AnalyzeApiResponse> {
  const trimmedKey = userApiKey.trim();
  if (trimmedKey) {
    try {
      if (isOpenRouterKey(trimmedKey)) {
        return await callOpenRouterDirect(trimmedKey, payload);
      }
      return await callGeminiDirect(trimmedKey, payload);
    } catch (directErr) {
      if (!serverKeyConfigured) {
        throw directErr;
      }
      // Fall through to Vercel server proxy when a stale browser key fails
    }
  }

  const res = await fetch('/api/analyze', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  const rawBody = await res.text();
  let data: AnalyzeApiResponse = { modelUsed: '' };
  try {
    data = JSON.parse(rawBody) as AnalyzeApiResponse;
  } catch {
    // Non-JSON response (e.g. Vercel 504 timeout or 413 payload error)
  }

  if (!res.ok || data.error) {
    if (data.error) {
      throw new Error(data.error);
    }
    if (res.status === 504) {
      throw new Error(
        'The free AI model took too long to respond (timeout). Tap Ask Co-Pilot again or pick another model in Settings.'
      );
    }
    if (res.status === 413) {
      throw new Error('That image or clip was too large. Try a single screenshot instead.');
    }
    if (res.status === 503) {
      throw new Error(
        'No server API key configured yet. Add OPENROUTER_API_KEY or GEMINI_API_KEY in Vercel, or paste a free key in Settings.'
      );
    }
    throw new Error(`AI request failed (HTTP ${res.status}). Please try again in a moment.`);
  }
  return data;
}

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
    modelUsed: 'openrouter/free (sample preview)',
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
