import { extractJsonFromModelText } from '../src/engine/promptBuilder';
import {
  inferTipCategory,
  OFFLINE_FIELD_TIPS,
  parseRssItems,
  rssItemsToFallbackTips,
  type RssItem,
} from '../src/engine/tipsParser';
import type { GameTip, LiveTipsResponse, TipCategory } from '../src/types/copilot';

interface ApiRequest {
  method?: string;
  query?: Record<string, string | string[] | undefined>;
}

interface ApiResponse {
  status: (code: number) => ApiResponse;
  json: (data: unknown) => void;
  setHeader: (name: string, value: string) => void;
}

const RSS_FEEDS = [
  'https://news.google.com/rss/search?q=%22GTA+6%22+(tips+OR+guide+OR+secrets+OR+walkthrough+OR+money+OR+missions)+when:14d&hl=en-US&gl=US&ceid=US:en',
  'https://news.google.com/rss/search?q=%22Grand+Theft+Auto+VI%22+(tips+OR+guide+OR+gameplay+OR+patch)+when:21d&hl=en-US&gl=US&ceid=US:en',
];

async function fetchLiveRssItems(): Promise<RssItem[]> {
  const seenTitles = new Set<string>();
  const combined: RssItem[] = [];

  const results = await Promise.allSettled(
    RSS_FEEDS.map(async (url) => {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 5000);
      try {
        const res = await fetch(url, {
          headers: { 'User-Agent': 'Mozilla/5.0 (compatible; GTA6Copilot/1.0)' },
          signal: controller.signal,
        });
        if (!res.ok) return [];
        const xml = await res.text();
        return parseRssItems(xml, 10);
      } finally {
        clearTimeout(timeout);
      }
    })
  );

  for (const res of results) {
    if (res.status !== 'fulfilled') continue;
    for (const item of res.value) {
      const key = item.title.toLowerCase().slice(0, 48);
      if (seenTitles.has(key)) continue;
      seenTitles.add(key);
      combined.push(item);
    }
  }

  return combined.slice(0, 14);
}

const VALID_CATEGORIES = new Set<TipCategory>([
  'Missions',
  'Money',
  'Combat',
  'Driving',
  'Secrets',
  'News',
]);

async function synthesizeFreshTipsWithGemini(
  apiKey: string,
  rssItems: RssItem[],
  platform: string
): Promise<{ tips: GameTip[]; modelUsed: string } | null> {
  const models = ['gemini-4-hydrogen', 'gemini-3.8-flash', 'gemini-3.5-flash-lite'];
  const headlinesBlock = rssItems
    .slice(0, 10)
    .map(
      (it, idx) =>
        `[${idx}] "${it.title}" — ${it.source} (${it.pubDate || 'recent'})`
    )
    .join('\n');

  const prompt = [
    `You are Vice Co-Pilot curating today's freshest, spoiler-free GTA 6 gameplay tips for friends playing on ${platform}.`,
    'Below are the latest live GTA 6 guide & tips headlines fetched moments ago:',
    headlinesBlock,
    'Distill 5 punchy, genuinely useful, spoiler-free GTA 6 tips inspired by these latest articles and current gameplay tricks. Each tip must be actionable on the couch (1-2 crisp sentences).',
    'Return ONLY a JSON object with this exact shape (no markdown fences):',
    JSON.stringify({
      tips: [
        {
          title: 'Punchy 4-8 word tip headline',
          summary: 'Concrete 1-2 sentence spoiler-free tip players can use right now',
          category: 'Missions | Money | Combat | Driving | Secrets | News',
          sourceIndex: 0,
        },
      ],
    }),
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

      const parsed = extractJsonFromModelText(rawText);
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
        const matchedSource = rssItems[srcIdx];
        const rawCat = typeof entry.category === 'string' ? (entry.category.trim() as TipCategory) : null;
        const category =
          rawCat && VALID_CATEGORIES.has(rawCat)
            ? rawCat
            : inferTipCategory(`${title} ${summary}`);

        mapped.push({
          id: `ai_${Date.now()}_${i}`,
          title,
          summary,
          category,
          sourceName: matchedSource?.source || 'Vice Intel',
          sourceUrl: matchedSource?.link,
          publishedAt: matchedSource?.pubDate || undefined,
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
  const platform =
    typeof req.query?.platform === 'string' ? req.query.platform : 'PS5';

  // Edge cache for 30 minutes on normal visits so every friend gets instant fresh intel without burning quota
  res.setHeader(
    'Cache-Control',
    refresh
      ? 'no-store'
      : 'public, s-maxage=1800, stale-while-revalidate=3600'
  );

  const rssItems = await fetchLiveRssItems();

  if (rssItems.length === 0) {
    const fallback: LiveTipsResponse = {
      tips: OFFLINE_FIELD_TIPS,
      fetchedAt: Date.now(),
      poweredBy: 'Vice Field Manual',
      liveFeedCount: 0,
    };
    res.status(200).json(fallback);
    return;
  }

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (apiKey) {
    const digested = await synthesizeFreshTipsWithGemini(apiKey, rssItems, platform);
    if (digested) {
      const payload: LiveTipsResponse = {
        tips: digested.tips,
        fetchedAt: Date.now(),
        poweredBy: `Live Web + ${digested.modelUsed}`,
        liveFeedCount: rssItems.length,
      };
      res.status(200).json(payload);
      return;
    }
  }

  const payload: LiveTipsResponse = {
    tips: rssItemsToFallbackTips(rssItems),
    fetchedAt: Date.now(),
    poweredBy: 'Live GTA 6 Guide Feed',
    liveFeedCount: rssItems.length,
  };
  res.status(200).json(payload);
}
