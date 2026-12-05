import { describe, expect, it } from 'vitest';
import {
  formatRelativeTime,
  inferTipCategory,
  orderTipsForVisit,
  parseRssItems,
  rssItemsToFallbackTips,
} from './tipsParser';

describe('tipsParser', () => {
  it('parses Google News RSS items cleanly and extracts source names', () => {
    const sampleXml = `<?xml version="1.0"?>
      <rss><channel>
        <item>
          <title>GTA 6 Best Early Money Making Tips &amp; Heist Secrets - IGN</title>
          <link>https://example.com/gta6-money</link>
          <pubDate>Fri, 04 Dec 2026 16:00:00 GMT</pubDate>
        </item>
        <item>
          <title><![CDATA[GTA 6 Hidden Coastal Map Locations - GameSpot]]></title>
          <link>https://example.com/gta6-secrets</link>
          <pubDate>Fri, 04 Dec 2026 12:00:00 GMT</pubDate>
        </item>
      </channel></rss>`;

    const items = parseRssItems(sampleXml);
    expect(items).toHaveLength(2);
    expect(items[0].title).toBe('GTA 6 Best Early Money Making Tips & Heist Secrets');
    expect(items[0].source).toBe('IGN');
    expect(inferTipCategory(items[0].title)).toBe('Money');
    expect(inferTipCategory(items[1].title)).toBe('Secrets');

    const tips = rssItemsToFallbackTips(items);
    expect(tips[0].isLive).toBe(true);
    expect(tips[0].sourceUrl).toBe('https://example.com/gta6-money');
  });

  it('prioritizes unseen tips first on each new visit', () => {
    const tips = [
      { id: 't1', title: 'A', summary: 'A', category: 'Combat' as const, sourceName: 'S', isLive: true },
      { id: 't2', title: 'B', summary: 'B', category: 'Money' as const, sourceName: 'S', isLive: true },
      { id: 't3', title: 'C', summary: 'C', category: 'Driving' as const, sourceName: 'S', isLive: true },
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
