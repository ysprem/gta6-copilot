type Platform = 'PS5' | 'Xbox' | 'PC';
type SpoilerLevel = 'nudge' | 'walkthrough' | 'gold';
type ModelId =
  | 'openrouter/free'
  | 'nvidia/nemotron-3.5-super-vl:free'
  | 'google/gemma-4-31b-it:free'
  | 'gemini-4-hydrogen'
  | 'gemini-3.8-flash'
  | 'gemini-3.5-flash-lite';

interface ApiRequest {
  method?: string;
  body?: unknown;
}

interface ApiResponse {
  status: (code: number) => ApiResponse;
  json: (data: unknown) => void;
  setHeader: (name: string, value: string) => void;
}

interface AnalyzeRequestPayload {
  framesBase64?: string[];
  frameLabels?: string[];
  hasCircleAnnotation?: boolean;
  question?: string;
  platform?: Platform;
  spoilerLevel?: SpoilerLevel;
  model?: ModelId;
  enableSearchGrounding?: boolean;
  followUpContext?: {
    missionTitle: string;
    hudReadout: string;
    immediateAction: string;
  };
}

interface TacticalStep {
  title: string;
  detail: string;
  controls?: string[];
}

interface GroundingSource {
  title: string;
  uri: string;
}

interface GeminiRawResponse {
  candidates?: Array<{
    content?: { parts?: Array<{ text?: string }> };
    groundingMetadata?: {
      groundingChunks?: Array<{ web?: { title?: string; uri?: string } }>;
    };
  }>;
  error?: { message?: string };
}

interface OpenRouterRawResponse {
  model?: string;
  choices?: Array<{
    message?: { content?: string | Array<{ type?: string; text?: string }> };
  }>;
  error?: { message?: string };
}

const GEMINI_CHAIN: Record<string, string[]> = {
  'gemini-4-hydrogen': ['gemini-4-hydrogen', 'gemini-3.8-flash', 'gemini-3.5-flash-lite'],
  'gemini-3.8-flash': ['gemini-3.8-flash', 'gemini-4-hydrogen', 'gemini-3.5-flash-lite'],
  'gemini-3.5-flash-lite': ['gemini-3.5-flash-lite', 'gemini-3.8-flash'],
};

const PLATFORM_CONTROLS: Record<Platform, string> = {
  PS5: 'Use PlayStation 5 DualSense buttons (L1, R1, L2, R2, L3, R3, ✕, ○, △, □, D-Pad, Touchpad).',
  Xbox: 'Use Xbox Series X|S buttons (LB, RB, LT, RT, LS, RS, A, B, Y, X, D-Pad, View).',
  PC: 'Use PC keyboard & mouse controls (WASD, E, F, R, Tab, Shift, Ctrl, LMB, RMB, Space).',
};

const SPOILER_DIRECTIVES: Record<SpoilerLevel, string> = {
  nudge:
    'SPOILER SHIELD = NUDGE ONLY: Give ONLY a gentle, spoiler-free nudge for the immediate obstacle. Do NOT reveal future mission phases, plot twists, or endings.',
  walkthrough:
    'SPOILER SHIELD = STEP-BY-STEP WALKTHROUGH: Give a clear, concrete, tactical step-by-step guide to beat the situation right now. Avoid spoiling later story cutscenes.',
  gold:
    'SPOILER SHIELD = 100% / GOLD MEDAL: Give the optimal walkthrough PLUS hidden Gold Medal criteria, stealth/speedrun shortcuts, collectible/loot reminders, and fail-condition warnings.',
};

function isOpenRouterModel(model: string): boolean {
  return model.includes('/');
}

function decodeEntities(input: string): string {
  return input
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/<[^>]+>/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

async function fetchLiveGuideHints(query: string): Promise<GroundingSource[]> {
  const cleaned = query.replace(/[^a-zA-Z0-9\s'-]/g, ' ').trim().slice(0, 80);
  if (cleaned.length < 4) return [];

  const q = encodeURIComponent(`"GTA 6" ${cleaned}`);
  const url = `https://news.google.com/rss/search?q=${q}&hl=en-US&gl=US&ceid=US:en`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3000);
  try {
    const res = await fetch(url, {
      headers: { 'User-Agent': 'Mozilla/5.0 (compatible; GTA6Copilot/1.0)' },
      signal: controller.signal,
    });
    if (!res.ok) return [];
    const xml = await res.text();
    const out: GroundingSource[] = [];
    const matches = xml.matchAll(/<item\b[^>]*>([\s\S]*?)<\/item>/gi);
    for (const m of matches) {
      const block = m[1];
      const title = decodeEntities(block.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? '');
      const uri = decodeEntities(block.match(/<link\b[^>]*>([\s\S]*?)<\/link>/i)?.[1] ?? '');
      if (title && uri) out.push({ title, uri });
      if (out.length >= 4) break;
    }
    return out;
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
  }
}

function buildSystemPrompt(platform: Platform, spoilerLevel: SpoilerLevel): string {
  return [
    'You are Vice Co-Pilot, an elite, ultra-concise second-screen tactical assistant for Grand Theft Auto VI (GTA 6) players sitting on the couch with a controller in hand.',
    'If screenshots or video keyframes are attached, read every visual cue: HUD objective text, minimap blips/routes, wanted stars, environment, and any bright CORAL/RED circles the player drew.',
    'If no screenshot is attached, answer their GTA 6 question directly with concrete, practical couch tactics.',
    'GTA 6 Chapter & PS5 Trophy Awareness: GTA 6 has 5 chapters with NO mission replay (points of no return: Ch1 Tourist Trap, Ch2 Checking Out, Ch3 The Cartel Heist, Ch4 Sunset, Ch5 Meet Abe at Protective Custody) and 55 single-player PS5 trophies (Platinum: Vice Got a Price!; cheats disable trophies). Whenever relevant, call out missable side missions, unique weapons, or PS5 trophy unlocks in goldRequirement or proTip.',
    'Honesty rule: Never invent fake mission titles or fake character twists. Stick to what is visible on screen, verified GTA 6 mechanics, and any live guide context provided.',
    PLATFORM_CONTROLS[platform],
    SPOILER_DIRECTIVES[spoilerLevel],
    'Keep every sentence punchy, under 300 words total, and glanceable from across a living room.',
  ].join('\n\n');
}

function buildUserPrompt(
  payload: AnalyzeRequestPayload,
  platform: Platform,
  spoilerLevel: SpoilerLevel,
  liveHints: GroundingSource[]
): string {
  const frames = payload.framesBase64 ?? [];
  const question = payload.question?.trim() || 'What should I do right now to beat this part?';

  if (payload.followUpContext) {
    return [
      `Active Scene: ${payload.followUpContext.missionTitle}`,
      `HUD Readout: ${payload.followUpContext.hudReadout}`,
      `Previous Immediate Advice: ${payload.followUpContext.immediateAction}`,
      `Player Follow-Up Question: "${question}"`,
      `Answer concisely in 2-4 crisp sentences tailored for ${platform} controls, respecting the Spoiler Shield (${spoilerLevel}). Return plain text (no markdown headers).`,
    ].join('\n');
  }

  const frameNote =
    frames.length > 1
      ? `These ${frames.length} images are chronological keyframes extracted from a gameplay video clip (${(payload.frameLabels ?? []).join(', ')}). Pay attention to motion and what changed across frames.`
      : frames.length === 1
        ? 'This image is a live photo or screenshot from the player’s screen.'
        : 'No screenshot was attached — answer the player’s GTA 6 question directly with concrete steps.';

  const circleNote =
    frames.length > 0 && payload.hasCircleAnnotation
      ? 'IMPORTANT: The player drew a bright CORAL/RED circle or mark directly on the image—prioritize explaining or reaching that circled spot!'
      : '';

  const liveBlock =
    liveHints.length > 0
      ? `Recent live GTA 6 guide headlines matching this question:\n${liveHints
          .map((h) => `- ${h.title}`)
          .join('\n')}`
      : '';

  return [
    frameNote,
    circleNote,
    liveBlock,
    `Player Question: "${question}"`,
    'Respond ONLY with a compact valid JSON object matching this exact schema (no markdown code fences, no extra prose, keep steps to 3-4 concise items):',
    JSON.stringify(
      {
        missionTitle: 'Mission name visible on HUD, or short descriptive topic title',
        locationHint: 'District / setting / vehicle or activity context',
        hudReadout:
          'Exact objective text / minimap blips read from screen, or "Text-only tactical query" if no screenshot was attached',
        immediateAction:
          '1-2 punchy, spoken-friendly sentences telling the player the exact next move right now',
        steps: [
          {
            title: 'Short 3-5 word step title',
            detail: 'Concrete 1-2 sentence action with platform-specific controls',
            controls: ['L1', 'R2'],
          },
        ],
        proTip: 'One high-value tactical tip (stealth angle, cover spot, weapon choice, or escape trick)',
        goldRequirement:
          'Optional Gold Medal / 100% / missable loot note (empty string if Spoiler Shield is nudge)',
        searchQuery: 'Best concise Google query for this exact GTA 6 topic or mission',
      },
      null,
      2
    ),
  ]
    .filter(Boolean)
    .join('\n\n');
}

function unescapeJsonString(val: string): string {
  try {
    return JSON.parse(`"${val}"`) as string;
  } catch {
    return val.replace(/\\n/g, ' ').replace(/\\"/g, '"').replace(/\\\\/g, '\\').trim();
  }
}

function extractStringField(src: string, key: string): string | undefined {
  const re = new RegExp(`"${key}"\\s*:\\s*"((?:[^"\\\\]|\\\\.)*)"`);
  const match = src.match(re);
  return match ? unescapeJsonString(match[1]) : undefined;
}

function recoverPartialJson(candidate: string): Record<string, unknown> | null {
  const missionTitle = extractStringField(candidate, 'missionTitle');
  const immediateAction = extractStringField(candidate, 'immediateAction');
  const locationHint = extractStringField(candidate, 'locationHint');
  const hudReadout = extractStringField(candidate, 'hudReadout');
  const proTip = extractStringField(candidate, 'proTip');
  const goldRequirement = extractStringField(candidate, 'goldRequirement');
  const searchQuery = extractStringField(candidate, 'searchQuery');

  const steps: TacticalStep[] = [];
  const stepRegex =
    /\{\s*"title"\s*:\s*"((?:[^"\\]|\\.)*)"\s*,\s*"detail"\s*:\s*"((?:[^"\\]|\\.)*)"(?:\s*,\s*"controls"\s*:\s*\[([^\]]*)\])?/g;
  for (const m of candidate.matchAll(stepRegex)) {
    const title = unescapeJsonString(m[1]);
    const detail = unescapeJsonString(m[2]);
    const controls = m[3]
      ? Array.from(m[3].matchAll(/"((?:[^"\\]|\\.)*)"/g)).map((c) => unescapeJsonString(c[1]))
      : undefined;
    if (title || detail) {
      steps.push({
        title: title || 'Next Step',
        detail: detail || title,
        controls: controls && controls.length > 0 ? controls : undefined,
      });
    }
  }

  if (!missionTitle && !immediateAction && steps.length === 0) {
    return null;
  }

  return {
    missionTitle,
    locationHint,
    hudReadout,
    immediateAction,
    steps,
    proTip,
    goldRequirement,
    searchQuery,
  };
}

function extractJson(raw: string): Record<string, unknown> {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : trimmed;
  try {
    return JSON.parse(candidate) as Record<string, unknown>;
  } catch {
    const start = candidate.indexOf('{');
    const end = candidate.lastIndexOf('}');
    if (start !== -1 && end > start) {
      try {
        return JSON.parse(candidate.slice(start, end + 1)) as Record<string, unknown>;
      } catch {
        // Fall through to partial JSON recovery
      }
    }
    const recovered = recoverPartialJson(candidate);
    if (recovered) return recovered;
    throw new Error('Model returned an unexpected format. Please try analyzing again.');
  }
}

async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs: number
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function runOpenRouter(params: {
  apiKey: string;
  requestedModel: string;
  systemInstruction: string;
  userText: string;
  frames: string[];
  isFollowUp: boolean;
  deadlineMs: number;
}): Promise<{ text: string; modelUsed: string; sources: GroundingSource[] }> {
  const { apiKey, requestedModel, systemInstruction, userText, frames, isFollowUp, deadlineMs } =
    params;
  const hasImages = frames.length > 0;

  // Keep chains short (max 2 models) with per-model timeouts so slow free queues
  // never exhaust Vercel's function timeout before cross-provider fallback can run.
  let chain: string[];
  if (hasImages) {
    if (isOpenRouterModel(requestedModel) && requestedModel !== 'openrouter/free') {
      chain = [requestedModel, 'openrouter/free'];
    } else {
      chain = ['nvidia/nemotron-3.5-super-vl:free', 'openrouter/free'];
    }
  } else {
    chain = isOpenRouterModel(requestedModel)
      ? [
          requestedModel,
          ...['openrouter/free', 'nvidia/nemotron-3.5-super-vl:free'].filter(
            (m) => m !== requestedModel
          ),
        ].slice(0, 2)
      : ['openrouter/free', 'nvidia/nemotron-3.5-super-vl:free'];
  }

  const userContent = hasImages
    ? [
        ...frames.map((b64) => ({
          type: 'image_url',
          image_url: { url: `data:image/jpeg;base64,${b64}` },
        })),
        { type: 'text', text: userText },
      ]
    : userText;

  let lastError = 'OpenRouter request failed.';

  for (const modelId of chain) {
    const remaining = deadlineMs - Date.now();
    if (remaining < 4000) break;
    const timeoutMs = Math.min(hasImages ? 16000 : 18000, remaining - 1000);

    try {
      const res = await fetchWithTimeout(
        'https://openrouter.ai/api/v1/chat/completions',
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${apiKey}`,
            'HTTP-Referer': 'https://gta6-copilot.vercel.app',
            'X-Title': 'GTA 6 Co-Pilot',
          },
          body: JSON.stringify({
            model: modelId,
            messages: [
              { role: 'system', content: systemInstruction },
              { role: 'user', content: userContent },
            ],
            temperature: 0.3,
            max_tokens: isFollowUp ? 700 : 2400,
          }),
        },
        timeoutMs
      );

      const data = (await res.json().catch(() => ({}))) as OpenRouterRawResponse;
      if (!res.ok) {
        lastError = data.error?.message || `HTTP ${res.status} from ${modelId}`;
        continue;
      }

      const content = data.choices?.[0]?.message?.content;
      const text =
        typeof content === 'string'
          ? content.trim()
          : Array.isArray(content)
            ? content
                .map((p) => p.text ?? '')
                .join('')
                .trim()
            : '';

      if (!text) {
        lastError = `Empty response from ${modelId}`;
        continue;
      }

      return {
        text,
        modelUsed: data.model || modelId,
        sources: [],
      };
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        lastError = `${modelId} timed out after ${Math.round(timeoutMs / 1000)}s`;
      } else {
        lastError = err instanceof Error ? err.message : 'Network error reaching OpenRouter.';
      }
    }
  }

  throw new Error(lastError);
}

async function runGemini(params: {
  apiKey: string;
  requestedModel: string;
  systemInstruction: string;
  userText: string;
  frames: string[];
  isFollowUp: boolean;
  enableSearchGrounding: boolean;
  deadlineMs: number;
}): Promise<{ text: string; modelUsed: string; sources: GroundingSource[] }> {
  const {
    apiKey,
    requestedModel,
    systemInstruction,
    userText,
    frames,
    isFollowUp,
    enableSearchGrounding,
    deadlineMs,
  } = params;

  // When Gemini is acting as fallback for an OpenRouter request, try faster flash first
  const models = GEMINI_CHAIN[requestedModel] ?? [
    'gemini-3.8-flash',
    'gemini-4-hydrogen',
    'gemini-3.5-flash-lite',
  ];

  const imageParts = frames.map((b64) => ({
    inline_data: { mime_type: 'image/jpeg', data: b64 },
  }));

  let lastError = 'Gemini API request failed.';

  for (const modelId of models) {
    const remaining = deadlineMs - Date.now();
    if (remaining < 4000) break;
    const timeoutMs = Math.min(20000, remaining - 1000);

    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      modelId
    )}:generateContent?key=${encodeURIComponent(apiKey)}`;

    const generationConfig: Record<string, unknown> = {
      temperature: 0.3,
      maxOutputTokens: isFollowUp ? 600 : 1800,
    };
    if (!isFollowUp && !enableSearchGrounding) {
      generationConfig.responseMimeType = 'application/json';
    }

    const body: Record<string, unknown> = {
      system_instruction: { parts: [{ text: systemInstruction }] },
      contents: [{ role: 'user', parts: [...imageParts, { text: userText }] }],
      generationConfig,
    };

    if (enableSearchGrounding) {
      body.tools = [{ google_search: {} }];
    }

    try {
      const upstream = await fetchWithTimeout(
        endpoint,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        },
        timeoutMs
      );

      const data = (await upstream.json().catch(() => ({}))) as GeminiRawResponse;
      if (!upstream.ok) {
        lastError = data.error?.message || `HTTP ${upstream.status} from ${modelId}`;
        if (upstream.status === 429 || upstream.status === 503 || upstream.status === 404) {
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

      return { text, modelUsed: modelId, sources };
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        lastError = `${modelId} timed out after ${Math.round(timeoutMs / 1000)}s`;
      } else {
        lastError = err instanceof Error ? err.message : 'Network error reaching Gemini.';
      }
    }
  }

  throw new Error(lastError);
}

export default async function handler(req: ApiRequest, res: ApiResponse) {
  res.setHeader('Cache-Control', 'no-store');

  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const openRouterKey = process.env.OPENROUTER_API_KEY?.trim();
  const geminiKey = process.env.GEMINI_API_KEY?.trim();

  if (!openRouterKey && !geminiKey) {
    res.status(503).json({
      error:
        'No server API key configured yet. Add OPENROUTER_API_KEY (free at openrouter.ai/keys) or GEMINI_API_KEY in Vercel → Settings → Environment Variables and Redeploy, or paste a key in the app API Key drawer.',
    });
    return;
  }

  const payload = (
    typeof req.body === 'string' ? JSON.parse(req.body) : req.body
  ) as AnalyzeRequestPayload;

  const frames = Array.isArray(payload?.framesBase64) ? payload.framesBase64 : [];
  const question = payload?.question?.trim() || '';

  if (frames.length === 0 && question.length === 0) {
    res.status(400).json({ error: 'Attach a screenshot/clip or type a GTA 6 question.' });
    return;
  }

  if (frames.length > 6) {
    res.status(400).json({ error: 'Maximum 6 keyframes per request.' });
    return;
  }

  const platform: Platform = payload.platform || 'PS5';
  const spoilerLevel: SpoilerLevel = payload.spoilerLevel || 'walkthrough';
  const requestedModel: string =
    payload.model || (openRouterKey ? 'openrouter/free' : 'gemini-4-hydrogen');

  // Keep total execution well within Vercel's 60s maxDuration so we always return clean JSON
  const deadlineMs = Date.now() + 52000;

  const liveHints =
    !payload.followUpContext && question.length >= 6
      ? await fetchLiveGuideHints(question)
      : [];

  const systemInstruction = buildSystemPrompt(platform, spoilerLevel);
  const userText = buildUserPrompt(payload, platform, spoilerLevel, liveHints);
  const isFollowUp = Boolean(payload.followUpContext);

  // Choose provider order: honor OpenRouter when requested or when OPENROUTER_API_KEY is present,
  // and cross-fallback cleanly if both keys exist!
  const preferOpenRouter =
    Boolean(openRouterKey) && (isOpenRouterModel(requestedModel) || !geminiKey);

  const attempts: Array<() => Promise<{ text: string; modelUsed: string; sources: GroundingSource[] }>> = [];

  if (preferOpenRouter && openRouterKey) {
    attempts.push(() =>
      runOpenRouter({
        apiKey: openRouterKey,
        requestedModel,
        systemInstruction,
        userText,
        frames,
        isFollowUp,
        deadlineMs: geminiKey ? Math.min(deadlineMs, Date.now() + 28000) : deadlineMs,
      })
    );
    if (geminiKey) {
      attempts.push(() =>
        runGemini({
          apiKey: geminiKey,
          requestedModel,
          systemInstruction,
          userText,
          frames,
          isFollowUp,
          enableSearchGrounding: Boolean(payload.enableSearchGrounding),
          deadlineMs,
        })
      );
    }
  } else {
    if (geminiKey) {
      attempts.push(() =>
        runGemini({
          apiKey: geminiKey,
          requestedModel,
          systemInstruction,
          userText,
          frames,
          isFollowUp,
          enableSearchGrounding: Boolean(payload.enableSearchGrounding),
          deadlineMs: openRouterKey ? Math.min(deadlineMs, Date.now() + 28000) : deadlineMs,
        })
      );
    }
    if (openRouterKey) {
      attempts.push(() =>
        runOpenRouter({
          apiKey: openRouterKey,
          requestedModel,
          systemInstruction,
          userText,
          frames,
          isFollowUp,
          deadlineMs,
        })
      );
    }
  }

  let output: { text: string; modelUsed: string; sources: GroundingSource[] } | null = null;
  let lastError = 'AI request failed.';

  for (const run of attempts) {
    try {
      output = await run();
      break;
    } catch (err) {
      lastError = err instanceof Error ? err.message : 'Upstream provider error.';
    }
  }

  if (!output) {
    res.status(502).json({ error: lastError });
    return;
  }

  const mergedSources =
    output.sources.length > 0 ? output.sources : liveHints.slice(0, 3);

  if (isFollowUp) {
    res.status(200).json({
      followUpAnswer: output.text,
      modelUsed: output.modelUsed,
      sources: mergedSources.length > 0 ? mergedSources : undefined,
    });
    return;
  }

  try {
    const parsed = extractJson(output.text);
    const str = (v: unknown, fb: string) =>
      typeof v === 'string' && v.trim().length > 0 ? v.trim() : fb;

    const rawSteps = Array.isArray(parsed.steps) ? parsed.steps : [];
    const steps: TacticalStep[] = rawSteps
      .map((item): TacticalStep | null => {
        if (!item || typeof item !== 'object') return null;
        const obj = item as Record<string, unknown>;
        const title = str(obj.title, '');
        const detail = str(obj.detail, '');
        if (!title && !detail) return null;
        const controls = Array.isArray(obj.controls)
          ? obj.controls
              .filter((c): c is string => typeof c === 'string' && c.trim().length > 0)
              .slice(0, 4)
          : undefined;
        return {
          title: title || 'Next Step',
          detail: detail || title,
          controls: controls && controls.length > 0 ? controls : undefined,
        };
      })
      .filter((s): s is TacticalStep => Boolean(s))
      .slice(0, 6);

    const missionTitle = str(parsed.missionTitle, question || 'Active GTA 6 Scene');
    const goldReq = str(parsed.goldRequirement, '');

    res.status(200).json({
      brief: {
        platform,
        spoilerLevel,
        modelUsed: output.modelUsed,
        userQuestion: question || 'What should I do next?',
        missionTitle,
        locationHint: str(parsed.locationHint, 'Leonida'),
        hudReadout: str(
          parsed.hudReadout,
          frames.length > 0 ? 'Visual scene analyzed' : 'Quick tactical query (no screenshot)'
        ),
        immediateAction: str(
          parsed.immediateAction,
          'Check the minimap waypoint and use cover before advancing.'
        ),
        steps:
          steps.length > 0
            ? steps
            : [
                {
                  title: 'Check Objective & Cover',
                  detail: 'Follow the highlighted waypoint on your minimap while watching patrol sightlines.',
                },
              ],
        proTip: str(parsed.proTip, 'Take hard cover to peek corners before committing.'),
        goldRequirement: goldReq || undefined,
        searchQuery: str(parsed.searchQuery, `GTA 6 ${missionTitle} walkthrough`),
        sources: mergedSources.length > 0 ? mergedSources : undefined,
      },
      modelUsed: output.modelUsed,
      sources: mergedSources.length > 0 ? mergedSources : undefined,
    });
  } catch (err) {
    // Graceful plain-text fallback if a free open model ignores strict JSON formatting
    const fallbackText = output.text.replace(/```[\s\S]*?```/g, '').trim();
    if (fallbackText.length > 12) {
      const missionTitle = question || 'GTA 6 Tactical Brief';
      res.status(200).json({
        brief: {
          platform,
          spoilerLevel,
          modelUsed: output.modelUsed,
          userQuestion: question || 'What should I do next?',
          missionTitle,
          locationHint: 'Leonida',
          hudReadout: frames.length > 0 ? 'Visual scene analyzed' : 'Quick tactical query',
          immediateAction: fallbackText.slice(0, 260),
          steps: [{ title: 'Tactical Breakdown', detail: fallbackText }],
          proTip: 'Use cover and check your minimap radar before pushing forward.',
          searchQuery: `GTA 6 ${missionTitle} walkthrough`,
          sources: mergedSources.length > 0 ? mergedSources : undefined,
        },
        modelUsed: output.modelUsed,
        sources: mergedSources.length > 0 ? mergedSources : undefined,
      });
      return;
    }
    res.status(502).json({
      error: err instanceof Error ? err.message : 'Could not parse AI response.',
    });
  }
}
