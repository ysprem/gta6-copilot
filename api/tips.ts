type TipCategory = 'Missions' | 'Money' | 'Combat' | 'Driving' | 'Secrets' | 'News';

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

const RSS_FEEDS = [
  'https://news.google.com/rss/search?q=%22GTA+6%22+(tips+OR+guide+OR+secrets+OR+walkthrough+OR+money+OR+missions)+when:14d&hl=en-US&gl=US&ceid=US:en',
  'https://news.google.com/rss/search?q=%22Grand+Theft+Auto+VI%22+(tips+OR+guide+OR+gameplay+OR+patch)+when:21d&hl=en-US&gl=US&ceid=US:en',
];

const FALLBACK_TIPS: GameTip[] = [
  {
    id: 'builtin_cover_swap',
    title: 'Snap Hard Cover Before Peeking Interiors',
    summary:
      'Tap cover against doorframes before stepping into high-security interiors to check patrol cones and camera sweeps safely.',
    category: 'Combat',
    sourceName: 'Vice Field Manual',
    isLive: false,
  },
  {
    id: 'builtin_escape_park',
    title: 'Pre-Stage Your Getaway Facing the Exit',
    summary:
      'Back your fastest car into the curb facing the highway before starting any robbery so you skip a U-turn under fire.',
    category: 'Driving',
    sourceName: 'Vice Field Manual',
    isLive: false,
  },
  {
    id: 'builtin_break_los',
    title: 'Break Line-of-Sight Twice to Clear Stars',
    summary:
      'Cut into a parking deck or underpass and swap vehicles once the minimap stops flashing blue and red.',
    category: 'Driving',
    sourceName: 'Vice Field Manual',
    isLive: false,
  },
];

const VALID_CATEGORIES = new Set<TipCategory>([
  'Missions',
  'Money',
  'Combat',
  'Driving',
  'Secrets',
  'News',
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

function parseRss(xml: string, limit = 10): RssItem[] {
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
    });
    if (items.length >= limit) break;
  }
  return items;
}

function inferCategory(text: string): TipCategory {
  const lower = text.toLowerCase();
  if (/(money|cash|heist|grind|sell|business|million|rich)/.test(lower)) return 'Money';
  if (/(stealth|combat|weapon|gun|shoot|police|wanted|cops|armor)/.test(lower)) return 'Combat';
  if (/(car|drive|drift|bike|boat|jet|vehicle|chase|escape)/.test(lower)) return 'Driving';
  if (/(secret|easter egg|hidden|collectible|map|location|unlock)/.test(lower)) return 'Secrets';
  if (/(mission|walkthrough|chapter|guide|boss|gold medal|objective)/.test(lower)) return 'Missions';
  return 'News';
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

async function fetchLiveRss(): Promise<RssItem[]> {
  const seen = new Set<string>();
  const combined: RssItem[] = [];

  const results = await Promise.allSettled(
    RSS_FEEDS.map(async (url) => {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 5000);
      try {
        const res = await fetch(url, {
          headers: { 'User-Agent': 'Mozilla/5.0 (compatible; GTA6Copilot/1.0)' },
          signal: controller.signal,
        });
        if (!res.ok) return [];
        const xml = await res.text();
        return parseRss(xml, 10);
      } finally {
        clearTimeout(timer);
      }
    })
  );

  for (const r of results) {
    if (r.status !== 'fulfilled') continue;
    for (const item of r.value) {
      const key = item.title.toLowerCase().slice(0, 48);
      if (seen.has(key)) continue;
      seen.add(key);
      combined.push(item);
    }
  }
  return combined.slice(0, 14);
}

async function distillTipsWithGemini(
  apiKey: string,
  rssItems: RssItem[],
  platform: string
): Promise<{ tips: GameTip[]; modelUsed: string } | null> {
  const models = ['gemini-4-hydrogen', 'gemini-3.8-flash', 'gemini-3.5-flash-lite'];
  const headlines = rssItems
    .slice(0, 10)
    .map((it, idx) => `[${idx}] "${it.title}" — ${it.source} (${it.pubDate || 'recent'})`)
    .join('\n');

  const prompt = [
    `You are Vice Co-Pilot curating today's freshest, spoiler-free GTA 6 gameplay tips for friends playing on ${platform}.`,
    'Latest live GTA 6 guide & tips headlines:',
    headlines,
    'Distill 5 punchy, genuinely useful, spoiler-free GTA 6 tips inspired by these latest articles and current gameplay tricks (1-2 crisp sentences each).',
    'Return ONLY valid JSON (no markdown fences): {"tips":[{"title":"...","summary":"...","category":"Missions|Money|Combat|Driving|Secrets|News","sourceIndex":0}]}',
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
            generationConfig: { temperature: 0.55, maxOutputTokens: 900 },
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
        const rawCat = typeof entry.category === 'string' ? (entry.category.trim() as TipCategory) : null;
        const category =
          rawCat && VALID_CATEGORIES.has(rawCat) ? rawCat : inferCategory(`${title} ${summary}`);

        mapped.push({
          id: `ai_${Date.now()}_${i}`,
          title,
          summary,
          category,
          sourceName: src?.source || 'Vice Intel',
          sourceUrl: src?.link,
          publishedAt: src?.pubDate || undefined,
          isLive: true,
        });
      }

      if (mapped.length >= 2) {
        return { tips: mapped.slice(0, 6), modelUsed: modelId };
      }
    } catch {
      continue;
    }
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

  res.setHeader(
    'Cache-Control',
    refresh ? 'no-store' : 'public, s-maxage=1800, stale-while-revalidate=3600'
  );

  const rssItems = await fetchLiveRss();

  if (rssItems.length === 0) {
    res.status(200).json({
      tips: FALLBACK_TIPS,
      fetchedAt: Date.now(),
      poweredBy: 'Vice Field Manual',
      liveFeedCount: 0,
    });
    return;
  }

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (apiKey) {
    const digested = await distillTipsWithGemini(apiKey, rssItems, platform);
    if (digested) {
      res.status(200).json({
        tips: digested.tips,
        fetchedAt: Date.now(),
        poweredBy: `Live Web + ${digested.modelUsed}`,
        liveFeedCount: rssItems.length,
      });
      return;
    }
  }

  const tips: GameTip[] = rssItems.slice(0, 6).map((item, idx) => ({
    id: `rss_${idx}_${item.title.slice(0, 18).replace(/\W+/g, '').toLowerCase()}`,
    title: item.title,
    summary: `Fresh GTA 6 intel from ${item.source}. Tap Full Guide for details or drop a screenshot below for tailored step-by-step help.`,
    category: inferCategory(item.title),
    sourceName: item.source,
    sourceUrl: item.link,
    publishedAt: item.pubDate || undefined,
    isLive: true,
  }));

  res.status(200).json({
    tips,
    fetchedAt: Date.now(),
    poweredBy: 'Live GTA 6 Guide Feed',
    liveFeedCount: rssItems.length,
  });
}
