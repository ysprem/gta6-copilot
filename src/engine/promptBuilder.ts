import type {
  AnalyzeRequestPayload,
  Platform,
  SpoilerLevel,
  TacticalBrief,
  TacticalStep,
} from '../types/copilot';

export const PLATFORM_CONTROLS: Record<Platform, string> = {
  PS5: 'Use PlayStation 5 DualSense buttons (L1, R1, L2, R2, L3, R3, ✕, ○, △, □, D-Pad, Touchpad).',
  Xbox: 'Use Xbox Series X|S buttons (LB, RB, LT, RT, LS, RS, A, B, Y, X, D-Pad, View).',
  PC: 'Use PC keyboard & mouse controls (WASD, E, F, R, Tab, Shift, Ctrl, LMB, RMB, Space).',
};

export const SPOILER_DIRECTIVES: Record<SpoilerLevel, string> = {
  nudge:
    'SPOILER SHIELD = NUDGE ONLY: Give ONLY a gentle, spoiler-free nudge for the immediate obstacle visible right now. Do NOT mention future mission phases, plot twists, betrayals, or upcoming set pieces.',
  walkthrough:
    'SPOILER SHIELD = STEP-BY-STEP WALKTHROUGH: Give a clear, concrete, tactical step-by-step guide to clear the current objective shown on screen. Avoid spoiling later story cutscenes beyond this objective.',
  gold:
    'SPOILER SHIELD = 100% / GOLD MEDAL: Give the optimal walkthrough PLUS hidden Gold Medal criteria, stealth/speedrun shortcuts, collectible/loot reminders, and fail-condition warnings.',
};

export function buildSystemPrompt(
  platform: Platform,
  spoilerLevel: SpoilerLevel
): string {
  return [
    'You are Vice Co-Pilot, an elite, ultra-concise second-screen tactical assistant for Grand Theft Auto VI (GTA 6) players sitting on the couch with a controller in hand.',
    'Analyze every visual cue in the player’s screenshot or gameplay video keyframes: HUD objective text at the bottom, minimap blips/routes, character state, health/armor/wanted stars, prompts, environment, and any bright CORAL/RED circles or strokes the player drew to highlight something.',
    'GTA 6 Chapter & PS5 Trophy Awareness: GTA 6 has 5 chapters with NO mission replay (points of no return: Ch1 Tourist Trap, Ch2 Checking Out, Ch3 The Cartel Heist, Ch4 Sunset, Ch5 Meet Abe at Protective Custody) and 55 single-player PS5 trophies (Platinum: Vice Got a Price!; cheats disable trophies). Whenever relevant, flag missable side quests, unique weapons, or PS5 trophy unlocks in goldRequirement or proTip.',
    'Honesty rule: Base your advice strictly on what you actually see in the HUD, minimap, environment, and verified GTA 6 mechanics. If a specific mission name is not visible on screen, label missionTitle as a clear descriptive scene name (e.g. "Rooftop Escape · Vice Beach") rather than inventing a fake mission title.',
    PLATFORM_CONTROLS[platform],
    SPOILER_DIRECTIVES[spoilerLevel],
    'Keep every sentence punchy and glanceable from across a living room.',
  ].join('\n\n');
}

export function buildAnalyzeUserPrompt(payload: AnalyzeRequestPayload): string {
  if (payload.followUpContext) {
    return [
      `Active Scene: ${payload.followUpContext.missionTitle}`,
      `HUD Readout: ${payload.followUpContext.hudReadout}`,
      `Previous Immediate Advice: ${payload.followUpContext.immediateAction}`,
      `Player Follow-Up Question: "${payload.question}"`,
      `Answer concisely in 2-4 crisp sentences tailored for ${payload.platform} controls, respecting the Spoiler Shield (${payload.spoilerLevel}). Return plain text (no markdown headers).`,
    ].join('\n');
  }

  const frameNote =
    payload.framesBase64.length > 1
      ? `These ${payload.framesBase64.length} images are chronological keyframes extracted from a gameplay video clip (${(payload.frameLabels ?? []).join(', ')}). Pay attention to motion and what went wrong or changed across frames.`
      : payload.framesBase64.length === 1
        ? 'This image is a live photo or screenshot from the player’s screen.'
        : 'No screenshot was attached — the player is asking a quick live GTA 6 gameplay question directly from the couch.';

  const circleNote =
    payload.framesBase64.length > 0 && payload.hasCircleAnnotation
      ? 'IMPORTANT: The player drew a bright CORAL/RED circle or mark directly on the image to point at something specific—prioritize explaining or reaching that circled area!'
      : '';

  const question = payload.question.trim() || 'What should I do right now to beat this part?';

  return [
    frameNote,
    circleNote,
    `Player Question: "${question}"`,
    'Respond ONLY with a valid JSON object matching this exact schema (no markdown code fences, no extra prose):',
    JSON.stringify(
      {
        missionTitle: 'Mission name visible on HUD, or short descriptive scene title',
        locationHint: 'District / setting / vehicle or interior seen on screen',
        hudReadout: 'Exact objective text, minimap blips, wanted level, or prompts read from screen',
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
        searchQuery: 'Best concise Google query for this exact GTA 6 mission or spot (e.g. GTA 6 <mission> walkthrough)',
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

export function extractJsonFromModelText(raw: string): Record<string, unknown> {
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

export function normalizeBriefPayload(
  parsed: Record<string, unknown>,
  meta: {
    platform: Platform;
    spoilerLevel: SpoilerLevel;
    modelUsed: string;
    userQuestion: string;
  }
): Omit<TacticalBrief, 'id' | 'createdAt' | 'thumbnailDataUrl' | 'followUps'> {
  const str = (val: unknown, fallback: string) =>
    typeof val === 'string' && val.trim().length > 0 ? val.trim() : fallback;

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

  const missionTitle = str(parsed.missionTitle, 'Active GTA 6 Scene');
  const goldReq = str(parsed.goldRequirement, '');

  return {
    platform: meta.platform,
    spoilerLevel: meta.spoilerLevel,
    modelUsed: meta.modelUsed,
    userQuestion: meta.userQuestion || 'What should I do next?',
    missionTitle,
    locationHint: str(parsed.locationHint, 'Leonida'),
    hudReadout: str(parsed.hudReadout, 'Visual scene analyzed'),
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
    proTip: str(parsed.proTip, 'Tap crouch or take hard cover to peek corners before committing.'),
    goldRequirement: goldReq || undefined,
    searchQuery: str(parsed.searchQuery, `GTA 6 ${missionTitle} walkthrough`),
  };
}
