type TipCategory =
  | 'Things to Do'
  | 'Side Missions'
  | 'Hacks & Tricks'
  | 'Obscure Facts'
  | 'Secrets'
  | 'Tips';

interface ApiRequest {
  method?: string;
  query?: Record<string, string | string[] | undefined>;
}

interface ApiResponse {
  status: (code: number) => ApiResponse;
  json: (data: unknown) => void;
  setHeader: (name: string, value: string) => void;
}

interface RssItem {
  title: string;
  link: string;
  pubDate: string;
  source: string;
  bucketHint: TipCategory;
}

interface GameTip {
  id: string;
  title: string;
  summary: string;
  category: TipCategory;
  sourceName: string;
  sourceUrl?: string;
  publishedAt?: string;
  isLive: boolean;
}

/**
 * Four distinct live RSS feeds so every daily drop mixes unique activities,
 * side missions, Easter eggs / obscure facts, cool hacks, and gameplay tips.
 */
const RSS_FEEDS: Array<{ url: string; bucketHint: TipCategory }> = [
  {
    bucketHint: 'Things to Do',
    url: 'https://news.google.com/rss/search?q=%22GTA+6%22+(%22things+to+do%22+OR+activities+OR+minigames+OR+stunts+OR+hangout)+when:30d&hl=en-US&gl=US&ceid=US:en',
  },
  {
    bucketHint: 'Side Missions',
    url: 'https://news.google.com/rss/search?q=%22GTA+6%22+(%22side+missions%22+OR+%22side+quests%22+OR+strangers+OR+encounters)+when:30d&hl=en-US&gl=US&ceid=US:en',
  },
  {
    bucketHint: 'Obscure Facts',
    url: 'https://news.google.com/rss/search?q=%22GTA+6%22+(%22easter+eggs%22+OR+%22hidden+details%22+OR+%22details+you+missed%22+OR+secrets)+when:30d&hl=en-US&gl=US&ceid=US:en',
  },
  {
    bucketHint: 'Hacks & Tricks',
    url: 'https://news.google.com/rss/search?q=%22GTA+6%22+(tricks+OR+hacks+OR+tips+OR+glitches+OR+%22hidden+mechanics%22)+when:21d&hl=en-US&gl=US&ceid=US:en',
  },
];

const FALLBACK_TIPS: GameTip[] = [
  {
    id: 'drop_things_stunt',
    title: 'Sunset Causeway Boat-to-Bridge Stunt Run',
    summary:
      'Take a jet ski down the Vice coastal canals at dusk, hit the marina wake ramps, and see who in your squad clears the drawbridge first.',
    category: 'Things to Do',
    sourceName: 'Vice Daily Drop',
    isLive: false,
  },
  {
    id: 'drop_side_encounters',
    title: 'Cruise Off-Highway After Dusk for Hidden Side Encounters',
    summary:
      'Optional Leonida stranger events often trigger only at specific times of day—slow cruising through strip malls and alleys unlocks wild mini-storylines.',
    category: 'Side Missions',
    sourceName: 'Vice Daily Drop',
    isLive: false,
  },
  {
    id: 'drop_hack_escape',
    title: 'Two-Step Police Escape Hack: Break Sight, Then Swap Cars',
    summary:
      'Cut into a parking deck and jump into an unmarked parked ride once the minimap stops flashing to drop choppers fast.',
    category: 'Hacks & Tricks',
    sourceName: 'Vice Daily Drop',
    isLive: false,
  },
  {
    id: 'drop_fact_npc',
    title: 'Watch NPCs React Dynamically to Storms & Beaten-Up Cars',
    summary:
      'Roll into a busy strip during a tropical downpour in a wrecked ride—street chatter, bystander filming, and traffic reactions shift on the fly.',
    category: 'Obscure Facts',
    sourceName: 'Vice Daily Drop',
    isLive: false,
  },
];

const VALID_CATEGORIES = new Set<TipCategory>([
  'Things to Do',
  'Side Missions',
  'Hacks & Tricks',
  'Obscure Facts',
  'Secrets',
  'Tips',
]);

function decodeEntities(input: string): string {
  return input
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#x27;/g, "'")
    .replace(/&apos;/g, "'")
    .replace(/<[^>]+>/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function parseRss(xml: string, bucketHint: TipCategory, limit = 6): RssItem[] {
  const items: RssItem[] = [];
  const matches = xml.matchAll(/<item\b[^>]*>([\s\S]*?)<\/item>/gi);
  for (const m of matches) {
    const block = m[1];
    const rawTitle = block.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? '';
    const rawLink = block.match(/<link\b[^>]*>([\s\S]*?)<\/link>/i)?.[1] ?? '';
    const rawDate = block.match(/<pubDate\b[^>]*>([\s\S]*?)<\/pubDate>/i)?.[1] ?? '';
    const rawSource = block.match(/<source\b[^>]*>([\s\S]*?)<\/source>/i)?.[1] ?? '';

    const fullTitle = decodeEntities(rawTitle);
    const link = decodeEntities(rawLink);
    if (!fullTitle || !link) continue;

    let cleanTitle = fullTitle;
    let source = decodeEntities(rawSource);
    const dashIdx = fullTitle.lastIndexOf(' - ');
    if (dashIdx > 18) {
      cleanTitle = fullTitle.slice(0, dashIdx).trim();
      if (!source) source = fullTitle.slice(dashIdx + 3).trim();
    }

    items.push({
      title: cleanTitle,
      link,
      pubDate: decodeEntities(rawDate),
      source: source || 'Gaming Intel',
      bucketHint,
    });
    if (items.length >= limit) break;
  }
  return items;
}

function inferCategory(text: string, fallback: TipCategory): TipCategory {
  const lower = text.toLowerCase();
  if (/(side mission|side quest|stranger|encounter|bounty|random event)/.test(lower)) {
    return 'Side Missions';
  }
  if (/(hack|glitch|trick|exploit|shortcut|mechanic|fast money|unlimited)/.test(lower)) {
    return 'Hacks & Tricks';
  }
  if (/(fact|detail|missed|easter egg|reference|myth|npc|weird)/.test(lower)) {
    return 'Obscure Facts';
  }
  if (/(things to do|fun|activity|minigame|stunt|explore|club|beach|boat)/.test(lower)) {
    return 'Things to Do';
  }
  if (/(secret|hidden|collectible|unlock|location|map)/.test(lower)) {
    return 'Secrets';
  }
  return fallback;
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
    throw new Error('Invalid JSON');
  }
}

async function fetchDiverseRss(): Promise<RssItem[]> {
  const results = await Promise.allSettled(
    RSS_FEEDS.map(async (feed) => {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 5000);
      try {
        const res = await fetch(feed.url, {
          headers: { 'User-Agent': 'Mozilla/5.0 (compatible; GTA6Copilot/1.0)' },
          signal: controller.signal,
        });
        if (!res.ok) return [];
        const xml = await res.text();
        return parseRss(xml, feed.bucketHint, 5);
      } finally {
        clearTimeout(timer);
      }
    })
  );

  // Round-robin interleave across the 4 feeds so every batch is guaranteed diverse!
  const buckets = results.map((r) => (r.status === 'fulfilled' ? r.value : []));
  const seen = new Set<string>();
  const interleaved: RssItem[] = [];

  for (let row = 0; row < 5; row++) {
    for (const bucket of buckets) {
      const item = bucket[row];
      if (!item) continue;
      const key = item.title.toLowerCase().slice(0, 44);
      if (seen.has(key)) continue;
      seen.add(key);
      interleaved.push(item);
    }
  }

  return interleaved.slice(0, 14);
}

/**
 * Uses gemini-3.5-flash-lite first (~500 free RPD!) so daily feed refreshes
 * preserve the user's ~20 daily gemini-4-hydrogen calls strictly for screenshot/video analysis.
 */
async function curateDailyDropWithGemini(
  apiKey: string,
  rssItems: RssItem[],
  platform: string
): Promise<{ tips: GameTip[]; modelUsed: string } | null> {
  const models = ['gemini-3.5-flash-lite', 'gemini-3.8-flash', 'gemini-4-hydrogen'];
  const todayLabel = new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
  });

  const articlesBlock = rssItems
    .slice(0, 12)
    .map(
      (it, idx) =>
        `[${idx}] (${it.bucketHint}) "${it.title}" — ${it.source} (${it.pubDate || 'recent'})`
    )
    .join('\n');

  const prompt = [
    `You are Vice Co-Pilot curating today's (${todayLabel}) Daily Vice Drop for a group of friends playing GTA 6 on ${platform}.`,
    'Do NOT just write boring combat tips! Make it an exciting, varied mix of:',
    '- Things to Do (wild free-roam ideas, stunts, minigames, squad chaos)',
    '- Side Missions (hidden encounters, quirky optional jobs)',
    '- Hacks & Tricks (clever mechanics, shortcuts, money tricks)',
    '- Obscure Facts (tiny world details, Easter eggs, wild NPC behavior)',
    '- Secrets & Tips',
    'Base each card on one of these live articles fetched today (cite its sourceIndex so players can click through to read the full article):',
    articlesBlock,
    'Return ONLY valid JSON (no markdown fences) with 6 varied cards covering at least 4 different categories:',
    '{"tips":[{"title":"Catchy 5-9 word title","summary":"Fun, concrete 1-2 sentence spoiler-free teaser explaining what to try or look for in-game","category":"Things to Do|Side Missions|Hacks & Tricks|Obscure Facts|Secrets|Tips","sourceIndex":0}]}',
  ].join('\n\n');

  for (const modelId of models) {
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${modelId}:generateContent?key=${encodeURIComponent(
          apiKey
        )}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ role: 'user', parts: [{ text: prompt }] }],
            generationConfig: { temperature: 0.65, maxOutputTokens: 1100 },
          }),
        }
      );

      if (!res.ok) continue;
      const data = (await res.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      };
      const rawText =
        data.candidates?.[0]?.content?.parts
          ?.map((p) => p.text ?? '')
          .join('')
          .trim() ?? '';
      if (!rawText) continue;

      const parsed = extractJson(rawText);
      const rawTips = Array.isArray(parsed.tips) ? parsed.tips : [];
      const mapped: GameTip[] = [];

      for (let i = 0; i < rawTips.length; i++) {
        const entry = rawTips[i] as Record<string, unknown>;
        const title = typeof entry.title === 'string' ? entry.title.trim() : '';
        const summary = typeof entry.summary === 'string' ? entry.summary.trim() : '';
        if (!title || !summary) continue;

        const srcIdx =
          typeof entry.sourceIndex === 'number' &&
          entry.sourceIndex >= 0 &&
          entry.sourceIndex < rssItems.length
            ? entry.sourceIndex
            : i % rssItems.length;
        const src = rssItems[srcIdx];
        const rawCat =
          typeof entry.category === 'string' ? (entry.category.trim() as TipCategory) : null;
        const category =
          rawCat && VALID_CATEGORIES.has(rawCat)
            ? rawCat
            : inferCategory(`${title} ${summary}`, src?.bucketHint || 'Tips');

        mapped.push({
          id: `daily_${new Date().toISOString().slice(0, 10)}_${i}_${title.slice(0, 12).replace(/\W+/g, '').toLowerCase()}`,
          title,
          summary,
          category,
          sourceName: src?.source || 'Vice Daily Drop',
          sourceUrl: src?.link,
          publishedAt: src?.pubDate || undefined,
          isLive: true,
        });
      }

      if (mapped.length >= 3) {
        return { tips: mapped.slice(0, 6), modelUsed: modelId };
      }
    } catch {
      continue;
    }
  }
  return null;
}

async function curateDailyDropWithOpenRouter(
  apiKey: string,
  rssItems: RssItem[],
  platform: string
): Promise<{ tips: GameTip[]; modelUsed: string } | null> {
  const todayLabel = new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
  });

  const articlesBlock = rssItems
    .slice(0, 12)
    .map(
      (it, idx) =>
        `[${idx}] (${it.bucketHint}) "${it.title}" — ${it.source} (${it.pubDate || 'recent'})`
    )
    .join('\n');

  const prompt = [
    `You are Vice Co-Pilot curating today's (${todayLabel}) Daily Vice Drop for friends playing GTA 6 on ${platform}.`,
    'Make it a fun, varied mix of Things to Do, Side Missions, Hacks & Tricks, Obscure Facts, Secrets, and Tips.',
    'Base each card on one of these live articles (cite sourceIndex):',
    articlesBlock,
    'Return ONLY valid JSON (no markdown fences) with 6 varied cards:',
    '{"tips":[{"title":"Catchy 5-9 word title","summary":"Fun 1-2 sentence spoiler-free teaser","category":"Things to Do|Side Missions|Hacks & Tricks|Obscure Facts|Secrets|Tips","sourceIndex":0}]}',
  ].join('\n\n');

  try {
    const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
        'HTTP-Referer': 'https://gta6-copilot.vercel.app',
        'X-Title': 'GTA 6 Co-Pilot',
      },
      body: JSON.stringify({
        model: 'openrouter/free',
        messages: [{ role: 'user', content: prompt }],
        temperature: 0.65,
        max_tokens: 1000,
      }),
    });

    if (!res.ok) return null;
    const data = (await res.json()) as {
      model?: string;
      choices?: Array<{ message?: { content?: string } }>;
    };
    const rawText = data.choices?.[0]?.message?.content?.trim() ?? '';
    if (!rawText) return null;

    const parsed = extractJson(rawText);
    const rawTips = Array.isArray(parsed.tips) ? parsed.tips : [];
    const mapped: GameTip[] = [];

    for (let i = 0; i < rawTips.length; i++) {
      const entry = rawTips[i] as Record<string, unknown>;
      const title = typeof entry.title === 'string' ? entry.title.trim() : '';
      const summary = typeof entry.summary === 'string' ? entry.summary.trim() : '';
      if (!title || !summary) continue;

      const srcIdx =
        typeof entry.sourceIndex === 'number' &&
        entry.sourceIndex >= 0 &&
        entry.sourceIndex < rssItems.length
          ? entry.sourceIndex
          : i % rssItems.length;
      const src = rssItems[srcIdx];
      const rawCat =
        typeof entry.category === 'string' ? (entry.category.trim() as TipCategory) : null;
      const category =
        rawCat && VALID_CATEGORIES.has(rawCat)
          ? rawCat
          : inferCategory(`${title} ${summary}`, src?.bucketHint || 'Tips');

      mapped.push({
        id: `daily_${new Date().toISOString().slice(0, 10)}_${i}_${title.slice(0, 12).replace(/\W+/g, '').toLowerCase()}`,
        title,
        summary,
        category,
        sourceName: src?.source || 'Vice Daily Drop',
        sourceUrl: src?.link,
        publishedAt: src?.pubDate || undefined,
        isLive: true,
      });
    }

    if (mapped.length >= 3) {
      return { tips: mapped.slice(0, 6), modelUsed: data.model || 'openrouter/free' };
    }
  } catch {
    return null;
  }
  return null;
}

export default async function handler(req: ApiRequest, res: ApiResponse) {
  if (req.method && req.method !== 'GET') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const refresh = req.query?.refresh === '1';
  const platform = typeof req.query?.platform === 'string' ? req.query.platform : 'PS5';

  // Edge cache for 2 hours so daily visits are instant and preserve API quota
  res.setHeader(
    'Cache-Control',
    refresh ? 'no-store' : 'public, s-maxage=7200, stale-while-revalidate=14400'
  );

  const rssItems = await fetchDiverseRss();

  if (rssItems.length === 0) {
    res.status(200).json({
      tips: FALLBACK_TIPS,
      fetchedAt: Date.now(),
      poweredBy: 'Vice Daily Drop',
      liveFeedCount: 0,
    });
    return;
  }

  const openRouterKey = process.env.OPENROUTER_API_KEY?.trim();
  const geminiKey = process.env.GEMINI_API_KEY?.trim();

  if (openRouterKey) {
    const digested = await curateDailyDropWithOpenRouter(openRouterKey, rssItems, platform);
    if (digested) {
      res.status(200).json({
        tips: digested.tips,
        fetchedAt: Date.now(),
        poweredBy: `Daily Live Web + ${digested.modelUsed}`,
        liveFeedCount: rssItems.length,
      });
      return;
    }
  }

  if (geminiKey) {
    const digested = await curateDailyDropWithGemini(geminiKey, rssItems, platform);
    if (digested) {
      res.status(200).json({
        tips: digested.tips,
        fetchedAt: Date.now(),
        poweredBy: `Daily Live Web + ${digested.modelUsed}`,
        liveFeedCount: rssItems.length,
      });
      return;
    }
  }

  const tips: GameTip[] = rssItems.slice(0, 6).map((item, idx) => ({
    id: `rss_${idx}_${item.title.slice(0, 18).replace(/\W+/g, '').toLowerCase()}`,
    title: item.title,
    summary: `Featured in ${item.source} — tap Read Article for the full ${item.bucketHint.toLowerCase()} breakdown.`,
    category: inferCategory(item.title, item.bucketHint),
    sourceName: item.source,
    sourceUrl: item.link,
    publishedAt: item.pubDate || undefined,
    isLive: true,
  }));

  res.status(200).json({
    tips,
    fetchedAt: Date.now(),
    poweredBy: 'Live GTA 6 Discovery Feed',
    liveFeedCount: rssItems.length,
  });
}
