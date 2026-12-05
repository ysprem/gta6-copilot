import { describe, expect, it } from 'vitest';
import {
  formatRelativeTime,
  inferTipCategory,
  orderTipsForVisit,
  parseRssItems,
  rssItemsToFallbackTips,
} from './tipsParser';

describe('tipsParser', () => {
  it('parses RSS items cleanly and categorizes diverse GTA 6 content', () => {
    const sampleXml = `<?xml version="1.0"?>
      <rss><channel>
        <item>
          <title>10 Wild Side Missions &amp; Stranger Encounters in GTA 6 - IGN</title>
          <link>https://example.com/gta6-side</link>
          <pubDate>Fri, 04 Dec 2026 16:00:00 GMT</pubDate>
        </item>
        <item>
          <title><![CDATA[15 Insane Obscure Details You Missed in Vice City - GameSpot]]></title>
          <link>https://example.com/gta6-details</link>
          <pubDate>Fri, 04 Dec 2026 12:00:00 GMT</pubDate>
        </item>
        <item>
          <title>Fast Money Trick &amp; Police Escape Hack in GTA 6 - Kotaku</title>
          <link>https://example.com/gta6-hack</link>
          <pubDate>Fri, 04 Dec 2026 10:00:00 GMT</pubDate>
        </item>
      </channel></rss>`;

    const items = parseRssItems(sampleXml);
    expect(items).toHaveLength(3);
    expect(items[0].source).toBe('IGN');
    expect(inferTipCategory(items[0].title)).toBe('Side Missions');
    expect(inferTipCategory(items[1].title)).toBe('Obscure Facts');
    expect(inferTipCategory(items[2].title)).toBe('Hacks & Tricks');

    const tips = rssItemsToFallbackTips(items);
    expect(tips[0].isLive).toBe(true);
    expect(tips[0].sourceUrl).toBe('https://example.com/gta6-side');
  });

  it('prioritizes unseen drops first on each new visit', () => {
    const tips = [
      { id: 't1', title: 'A', summary: 'A', category: 'Things to Do' as const, sourceName: 'S', isLive: true },
      { id: 't2', title: 'B', summary: 'B', category: 'Side Missions' as const, sourceName: 'S', isLive: true },
      { id: 't3', title: 'C', summary: 'C', category: 'Obscure Facts' as const, sourceName: 'S', isLive: true },
    ];
    const ordered = orderTipsForVisit(tips, ['t1', 't2']);
    expect(ordered[0].id).toBe('t3');
  });

  it('formats relative publication dates concisely', () => {
    const now = Date.parse('Fri, 04 Dec 2026 18:00:00 GMT');
    expect(formatRelativeTime('Fri, 04 Dec 2026 16:00:00 GMT', now)).toBe('2h ago');
    expect(formatRelativeTime('Thu, 03 Dec 2026 18:00:00 GMT', now)).toBe('Yesterday');
  });
});
