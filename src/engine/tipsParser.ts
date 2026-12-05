import type { GameTip, TipCategory } from '../types/copilot';

export interface RssItem {
  title: string;
  link: string;
  pubDate: string;
  source: string;
}

export function decodeHtmlEntities(input: string): string {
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

/**
 * Lightweight zero-dependency RSS <item> parser for Google News & community feeds.
 */
export function parseRssItems(xml: string, limit = 12): RssItem[] {
  const items: RssItem[] = [];
  const itemMatches = xml.matchAll(/<item\b[^>]*>([\s\S]*?)<\/item>/gi);

  for (const match of itemMatches) {
    const block = match[1];
    const rawTitle = block.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? '';
    const rawLink = block.match(/<link\b[^>]*>([\s\S]*?)<\/link>/i)?.[1] ?? '';
    const rawDate = block.match(/<pubDate\b[^>]*>([\s\S]*?)<\/pubDate>/i)?.[1] ?? '';
    const rawSource = block.match(/<source\b[^>]*>([\s\S]*?)<\/source>/i)?.[1] ?? '';

    const fullTitle = decodeHtmlEntities(rawTitle);
    const link = decodeHtmlEntities(rawLink);
    if (!fullTitle || !link) continue;

    // Google News titles often end with " - Source Name"
    let cleanTitle = fullTitle;
    let source = decodeHtmlEntities(rawSource);
    const dashIdx = fullTitle.lastIndexOf(' - ');
    if (dashIdx > 18) {
      cleanTitle = fullTitle.slice(0, dashIdx).trim();
      if (!source) source = fullTitle.slice(dashIdx + 3).trim();
    }

    items.push({
      title: cleanTitle,
      link,
      pubDate: decodeHtmlEntities(rawDate),
      source: source || 'Gaming Intel',
    });

    if (items.length >= limit) break;
  }

  return items;
}

export function inferTipCategory(text: string): TipCategory {
  const lower = text.toLowerCase();
  if (/(money|cash|heist|grind|sell|business|million|rich)/.test(lower)) return 'Money';
  if (/(stealth|combat|weapon|gun|shoot|police|wanted|cops|armor)/.test(lower)) return 'Combat';
  if (/(car|drive|drift|bike|boat|jet|vehicle|chase|escape)/.test(lower)) return 'Driving';
  if (/(secret|easter egg|hidden|collectible|map|location|unlock)/.test(lower)) return 'Secrets';
  if (/(mission|walkthrough|chapter|guide|boss|gold medal|objective)/.test(lower)) return 'Missions';
  return 'News';
}

export function formatRelativeTime(pubDate?: string, now: number = Date.now()): string {
  if (!pubDate) return 'Fresh';
  const parsed = Date.parse(pubDate);
  if (Number.isNaN(parsed)) return 'Fresh';
  const diffMin = Math.max(1, Math.round((now - parsed) / 60000));
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.round(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.round(diffHr / 24);
  if (diffDay === 1) return 'Yesterday';
  if (diffDay <= 14) return `${diffDay}d ago`;
  return new Date(parsed).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export function rssItemsToFallbackTips(items: RssItem[]): GameTip[] {
  return items.slice(0, 6).map((item, idx) => ({
    id: `rss_${idx}_${item.title.slice(0, 18).replace(/\W+/g, '').toLowerCase()}`,
    title: item.title,
    summary: `Fresh GTA 6 intel from ${item.source}. Tap the source link for the full guide or drop a screenshot below for tailored step-by-step help.`,
    category: inferTipCategory(item.title),
    sourceName: item.source,
    sourceUrl: item.link,
    publishedAt: item.pubDate || undefined,
    isLive: true,
  }));
}

/**
 * Orders tips so unseen tips appear first on every visit, ensuring returning
 * players and friends always greet a fresh tip right at the top.
 */
export function orderTipsForVisit(tips: GameTip[], seenIds: string[]): GameTip[] {
  if (tips.length <= 1) return tips;
  const seen = new Set(seenIds);
  const unseen = tips.filter((t) => !seen.has(t.id));
  const alreadySeen = tips.filter((t) => seen.has(t.id));
  if (unseen.length > 0) {
    return [...unseen, ...alreadySeen];
  }
  // If user has seen all of them, rotate by visit timestamp so it still feels fresh
  const shift = Math.floor(Date.now() / 1000) % tips.length;
  return [...tips.slice(shift), ...tips.slice(0, shift)];
}

/** Built-in curated GTA tactical tips used only when offline or in local Vite dev without /api */
export const OFFLINE_FIELD_TIPS: GameTip[] = [
  {
    id: 'builtin_cover_swap',
    title: 'Snap Hard Cover Before Peeking Interiors',
    summary:
      'Before entering high-security rooms or alleys, tap cover against the doorframe to check patrol cones and security cameras without triggering instant gunfire.',
    category: 'Combat',
    sourceName: 'Vice Field Manual',
    isLive: false,
  },
  {
    id: 'builtin_escape_park',
    title: 'Pre-Stage Your Getaway Facing the Exit',
    summary:
      'Before starting any heist or robbery objective, back your fastest car into the curb facing the nearest highway or alley so you skip a 5-second U-turn under fire.',
    category: 'Driving',
    sourceName: 'Vice Field Manual',
    isLive: false,
  },
  {
    id: 'builtin_break_los',
    title: 'Break Line-of-Sight Twice to Clear Wanted Stars',
    summary:
      'Cutting into a parking garage, underpass, or coastal canal works fastest when you switch vehicles after your minimap stops flashing blue and red.',
    category: 'Driving',
    sourceName: 'Vice Field Manual',
    isLive: false,
  },
  {
    id: 'builtin_circle_hud',
    title: 'Circle Any Confusing Minimap Icon',
    summary:
      'Stuck on a side encounter or locked keypad? Snap your TV and draw a coral circle around the icon or door—Co-Pilot reads the exact spot you highlight.',
    category: 'Secrets',
    sourceName: 'Vice Field Manual',
    isLive: false,
  },
  {
    id: 'builtin_gold_replay',
    title: 'Toggle 100% Gold Shield Before Big Story Jobs',
    summary:
      'Flip the Spoiler Shield to 100% Gold right before starting a major mission if you want missable time limits, headshot targets, and stealth bonuses up front.',
    category: 'Missions',
    sourceName: 'Vice Field Manual',
    isLive: false,
  },
];
