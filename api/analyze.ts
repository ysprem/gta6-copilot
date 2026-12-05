type Platform = 'PS5' | 'Xbox' | 'PC';
type SpoilerLevel = 'nudge' | 'walkthrough' | 'gold';
type GeminiModelId = 'gemini-4-hydrogen' | 'gemini-3.8-flash' | 'gemini-3.5-flash-lite';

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
  model?: GeminiModelId;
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

const FALLBACK_CHAIN: Record<GeminiModelId, GeminiModelId[]> = {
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

/**
 * Free, zero-API-key live web context lookup via Google News RSS so even on
 * Google AI Studio's $0 Free Tier (March 2026 cutoff), Gemini gets fresh late-2026
 * GTA 6 headlines & guide links matching the user's question.
 */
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
    'Honesty rule: Never invent fake mission titles or fake character twists. Stick to what is visible on screen, standard GTA 6 mechanics, and any live guide context provided.',
    PLATFORM_CONTROLS[platform],
    SPOILER_DIRECTIVES[spoilerLevel],
    'Keep every sentence punchy and glanceable from across a living room.',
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
    'Respond ONLY with a valid JSON object matching this exact schema (no markdown code fences, no extra prose):',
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
      return JSON.parse(candidate.slice(start, end + 1)) as Record<string, unknown>;
    }
    throw new Error('Model returned an unexpected format. Please try analyzing again.');
  }
}

export default async function handler(req: ApiRequest, res: ApiResponse) {
  res.setHeader('Cache-Control', 'no-store');

  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    res.status(503).json({
      error:
        'Server GEMINI_API_KEY is not set yet. Add it in Vercel Project Settings → Environment Variables and Redeploy, or paste a free Google AI Studio key in the app API Key drawer.',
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
  const requestedModel: GeminiModelId = payload.model || 'gemini-4-hydrogen';
  const models = FALLBACK_CHAIN[requestedModel] ?? ['gemini-4-hydrogen', 'gemini-3.8-flash'];

  // Pull free live guide hints when user typed a specific question (non-blocking 3s timeout)
  const liveHints =
    !payload.followUpContext && question.length >= 6
      ? await fetchLiveGuideHints(question)
      : [];

  const systemInstruction = buildSystemPrompt(platform, spoilerLevel);
  const userText = buildUserPrompt(payload, platform, spoilerLevel, liveHints);
  const imageParts = frames.map((b64) => ({
    inline_data: { mime_type: 'image/jpeg', data: b64 },
  }));

  let lastError = 'Gemini API request failed.';

  for (const modelId of models) {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      modelId
    )}:generateContent?key=${encodeURIComponent(apiKey)}`;

    const body: Record<string, unknown> = {
      system_instruction: { parts: [{ text: systemInstruction }] },
      contents: [{ role: 'user', parts: [...imageParts, { text: userText }] }],
      generationConfig: {
        temperature: 0.35,
        maxOutputTokens: payload.followUpContext ? 512 : 1200,
      },
    };

    if (payload.enableSearchGrounding) {
      body.tools = [{ google_search: {} }];
    }

    try {
      const upstream = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });

      const data = (await upstream.json().catch(() => ({}))) as GeminiRawResponse;

      if (!upstream.ok) {
        lastError = data.error?.message || `HTTP ${upstream.status} from ${modelId}`;
        if (upstream.status === 429 || upstream.status === 503 || upstream.status === 404) {
          continue;
        }
        res.status(upstream.status).json({ error: lastError });
        return;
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

      const groundedSources: GroundingSource[] = (
        candidate?.groundingMetadata?.groundingChunks ?? []
      )
        .map((c) => c.web)
        .filter((w): w is { title: string; uri: string } => Boolean(w?.uri))
        .map((w) => ({ title: w.title || w.uri, uri: w.uri }))
        .slice(0, 5);

      const mergedSources =
        groundedSources.length > 0 ? groundedSources : liveHints.slice(0, 3);

      if (payload.followUpContext) {
        res.status(200).json({
          followUpAnswer: text,
          modelUsed: modelId,
          sources: mergedSources.length > 0 ? mergedSources : undefined,
        });
        return;
      }

      const parsed = extractJson(text);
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
          modelUsed: modelId,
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
        modelUsed: modelId,
        sources: mergedSources.length > 0 ? mergedSources : undefined,
      });
      return;
    } catch (err) {
      lastError = err instanceof Error ? err.message : 'Network error reaching Gemini.';
    }
  }

  res.status(502).json({ error: lastError });
}
