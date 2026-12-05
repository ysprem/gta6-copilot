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
  if (/(side mission|side quest|stranger|encounter|bounty|random event|heist)/.test(lower)) {
    return 'Side Missions';
  }
  if (/(hack|glitch|trick|exploit|shortcut|mechanic|fast money|unlimited)/.test(lower)) {
    return 'Hacks & Tricks';
  }
  if (/(fact|detail|missed|easter egg|reference|myth|npc|realistic|weird)/.test(lower)) {
    return 'Obscure Facts';
  }
  if (/(things to do|fun|activity|minigame|stunt|explore|club|beach|boat|hangout)/.test(lower)) {
    return 'Things to Do';
  }
  if (/(secret|hidden|collectible|unlock|location|map)/.test(lower)) {
    return 'Secrets';
  }
  return 'Tips';
}

export function formatRelativeTime(pubDate?: string, now: number = Date.now()): string {
  if (!pubDate) return 'Today';
  const parsed = Date.parse(pubDate);
  if (Number.isNaN(parsed)) return 'Today';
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
    summary: `Featured in ${item.source}. Tap Read Article for the full breakdown, or drop a screenshot below to get live help right from your screen.`,
    category: inferTipCategory(item.title),
    sourceName: item.source,
    sourceUrl: item.link,
    publishedAt: item.pubDate || undefined,
    isLive: true,
  }));
}

/**
 * Orders items so unseen drops appear first on every visit, ensuring returning
 * players and friends always greet a fresh discovery right at the top.
 */
export function orderTipsForVisit(tips: GameTip[], seenIds: string[]): GameTip[] {
  if (tips.length <= 1) return tips;
  const seen = new Set(seenIds);
  const unseen = tips.filter((t) => !seen.has(t.id));
  const alreadySeen = tips.filter((t) => seen.has(t.id));
  if (unseen.length > 0) {
    return [...unseen, ...alreadySeen];
  }
  const daySeed = Math.floor(Date.now() / 86400000);
  const shift = daySeed % tips.length;
  return [...tips.slice(shift), ...tips.slice(0, shift)];
}

/** Curated diverse GTA fallback cards used only when offline or in local Vite dev without /api */
export const OFFLINE_FIELD_TIPS: GameTip[] = [
  {
    id: 'drop_things_stunt',
    title: 'Sunset Causeway Boat-to-Bridge Stunt Run',
    summary:
      'Take a jet ski or speedboat down the Vice coastal canals at dusk, hit the marina wake ramps, and see who in your squad can clear the low drawbridge first.',
    category: 'Things to Do',
    sourceName: 'Vice Daily Drop',
    isLive: false,
  },
  {
    id: 'drop_side_encounters',
    title: 'Check Alleyways & Strip Malls After Dusk for Hidden Side Encounters',
    summary:
      'Many optional Leonida stranger events only pop up on your radar at specific times of day—cruising slow off the main highway unlocks wild mini-storylines.',
    category: 'Side Missions',
    sourceName: 'Vice Daily Drop',
    isLive: false,
  },
  {
    id: 'drop_hack_escape',
    title: 'Two-Step Wanted Hack: Break Sightlines, Then Swap Rides',
    summary:
      'Diving into a multi-story parking deck and switching to an unmarked parked car drops police search cones way faster than trying to outrun choppers on the highway.',
    category: 'Hacks & Tricks',
    sourceName: 'Vice Daily Drop',
    isLive: false,
  },
  {
    id: 'drop_fact_npc',
    title: 'NPCs React Differently Based on Weather & Your Vehicle Condition',
    summary:
      'Watch pedestrians and rival drivers when you roll up in a beaten-up car during a tropical storm—street chatter, phone filming, and traffic reactions shift dynamically.',
    category: 'Obscure Facts',
    sourceName: 'Vice Daily Drop',
    isLive: false,
  },
  {
    id: 'drop_secret_circle',
    title: 'Found a Weird Door, Symbol, or Map Blip? Circle It Below',
    summary:
      'Snap a photo of any mysterious graffiti, locked keypad, or unfamiliar icon on your TV and circle it—Co-Pilot will inspect it and link you straight to community discoveries.',
    category: 'Secrets',
    sourceName: 'Vice Daily Drop',
    isLive: false,
  },
  {
    id: 'drop_tip_stage_car',
    title: 'Pre-Stage Your Getaway Car Facing the Exit Curb',
    summary:
      'Before kicking off any heist or store job, back your fastest ride into the curb pointing toward the nearest main road so you shave off 5 chaotic seconds under fire.',
    category: 'Tips',
    sourceName: 'Vice Daily Drop',
    isLive: false,
  },
];
