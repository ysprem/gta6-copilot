import {
  ChevronDown,
  ChevronRight,
  ChevronUp,
  ExternalLink,
  Flame,
  Loader2,
  RefreshCw,
  Volume2,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import {
  formatRelativeTime,
  OFFLINE_FIELD_TIPS,
  orderTipsForVisit,
} from '../engine/tipsParser';
import { voiceEngine } from '../engine/voice';
import type { GameTip, LiveTipsResponse, Platform } from '../types/copilot';

const SEEN_TIPS_KEY = 'gta6_copilot_seen_tips_v1';

function loadSeenTipIds(): string[] {
  try {
    const raw = localStorage.getItem(SEEN_TIPS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as string[]) : [];
  } catch {
    return [];
  }
}

function markTipSeen(id: string) {
  try {
    const existing = loadSeenTipIds().filter((x) => x !== id);
    const next = [id, ...existing].slice(0, 40);
    localStorage.setItem(SEEN_TIPS_KEY, JSON.stringify(next));
  } catch {
    // ignore storage quota errors
  }
}

interface LatestTipsBannerProps {
  platform: Platform;
}

export function LatestTipsBanner({ platform }: LatestTipsBannerProps) {
  const [tips, setTips] = useState<GameTip[]>(() =>
    orderTipsForVisit(OFFLINE_FIELD_TIPS, loadSeenTipIds())
  );
  const [activeIndex, setActiveIndex] = useState<number>(0);
  const [poweredBy, setPoweredBy] = useState<string>('Loading latest GTA 6 intel…');
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [expanded, setExpanded] = useState<boolean>(false);

  const loadFromServer = useCallback(
    async (forceRefresh: boolean): Promise<{
      tips: GameTip[];
      poweredBy: string;
    }> => {
      try {
        const params = new URLSearchParams({ platform });
        if (forceRefresh) params.set('refresh', '1');
        const res = await fetch(`/api/tips?${params.toString()}`);
        if (!res.ok) throw new Error('local-dev');
        const data = (await res.json()) as LiveTipsResponse;
        if (Array.isArray(data.tips) && data.tips.length > 0) {
          return {
            tips: orderTipsForVisit(data.tips, loadSeenTipIds()),
            poweredBy: data.poweredBy || 'Live GTA 6 Guide Feed',
          };
        }
        throw new Error('empty');
      } catch {
        return {
          tips: orderTipsForVisit(OFFLINE_FIELD_TIPS, loadSeenTipIds()),
          poweredBy: 'Vice Field Manual · Live feed activates on Vercel',
        };
      }
    },
    [platform]
  );

  useEffect(() => {
    let active = true;
    void loadFromServer(false).then((result) => {
      if (!active) return;
      setTips(result.tips);
      setActiveIndex(0);
      setPoweredBy(result.poweredBy);
      if (result.tips[0]) markTipSeen(result.tips[0].id);
      setIsLoading(false);
    });
    return () => {
      active = false;
    };
  }, [loadFromServer]);

  const handleManualRefresh = async () => {
    setIsLoading(true);
    const result = await loadFromServer(true);
    setTips(result.tips);
    setActiveIndex(0);
    setPoweredBy(result.poweredBy);
    if (result.tips[0]) markTipSeen(result.tips[0].id);
    setIsLoading(false);
  };

  const currentTip = tips[activeIndex] ?? tips[0];
  if (!currentTip) return null;

  const handleNextTip = () => {
    const nextIdx = (activeIndex + 1) % tips.length;
    setActiveIndex(nextIdx);
    if (tips[nextIdx]) markTipSeen(tips[nextIdx].id);
  };

  return (
    <section className="intel-strip-wrap" aria-label="Latest GTA 6 Tips">
      <div className="intel-card" id="latest-tips-banner">
        <div className="intel-top-row">
          <div className="intel-badge-group">
            <span className="intel-live-pill">
              <Flame size={13} />
              <span>LATEST GTA 6 INTEL</span>
            </span>
            <span className="meta-pill teal">{currentTip.category}</span>
            <span className="intel-source-meta">
              {currentTip.sourceName}
              {currentTip.publishedAt ? ` · ${formatRelativeTime(currentTip.publishedAt)}` : ''}
            </span>
          </div>

          <div className="intel-actions">
            {voiceEngine.isSupported() && (
              <button
                type="button"
                className="intel-mini-btn"
                onClick={() => voiceEngine.speak(`${currentTip.title}. ${currentTip.summary}`)}
                title="Read tip aloud"
                aria-label="Read latest tip aloud"
              >
                <Volume2 size={14} />
              </button>
            )}
            <button
              type="button"
              id="btn-next-tip"
              className="intel-mini-btn"
              onClick={handleNextTip}
              title="Next tip"
            >
              <span>
                Next ({activeIndex + 1}/{tips.length})
              </span>
              <ChevronRight size={14} />
            </button>
            <button
              type="button"
              id="btn-refresh-tips"
              className="intel-mini-btn"
              disabled={isLoading}
              onClick={() => void handleManualRefresh()}
              title="Fetch latest live tips"
              aria-label="Refresh live tips"
            >
              {isLoading ? (
                <Loader2 size={14} className="spinner" />
              ) : (
                <RefreshCw size={14} />
              )}
            </button>
            <button
              type="button"
              id="btn-expand-tips"
              className="intel-mini-btn"
              onClick={() => setExpanded((v) => !v)}
              aria-expanded={expanded}
            >
              <span>{expanded ? 'Hide All' : `All (${tips.length})`}</span>
              {expanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
            </button>
          </div>
        </div>

        <div className="intel-body">
          <div style={{ minWidth: 0 }}>
            <h2 className="intel-headline" id="latest-tip-title">
              {currentTip.title}
            </h2>
            <p className="intel-summary">{currentTip.summary}</p>
          </div>

          {currentTip.sourceUrl && (
            <a
              href={currentTip.sourceUrl}
              target="_blank"
              rel="noreferrer"
              className="guide-link"
              style={{ flexShrink: 0 }}
            >
              <ExternalLink size={12} />
              <span>Full Guide</span>
            </a>
          )}
        </div>

        {expanded && (
          <div className="intel-all-list">
            {tips.map((tip, idx) => (
              <div
                key={tip.id}
                className={`intel-list-item ${idx === activeIndex ? 'active' : ''}`}
                onClick={() => {
                  setActiveIndex(idx);
                  markTipSeen(tip.id);
                }}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    setActiveIndex(idx);
                    markTipSeen(tip.id);
                  }
                }}
              >
                <div style={{ minWidth: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                    <span className="meta-pill teal">{tip.category}</span>
                    <strong style={{ fontSize: '0.88rem' }}>{tip.title}</strong>
                  </div>
                  <p style={{ fontSize: '0.82rem', color: 'var(--ink-secondary)', marginTop: 4, lineHeight: 1.45 }}>
                    {tip.summary}
                  </p>
                </div>
                {tip.sourceUrl && (
                  <a
                    href={tip.sourceUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="intel-mini-btn"
                    onClick={(e) => e.stopPropagation()}
                    title={`Open ${tip.sourceName}`}
                  >
                    <ExternalLink size={13} />
                  </a>
                )}
              </div>
            ))}
            <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.7rem', color: 'var(--ink-muted)' }}>
              Source: {poweredBy}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
