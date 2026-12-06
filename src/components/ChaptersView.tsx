import {
  AlertTriangle,
  ArrowUpRight,
  Check,
  ExternalLink,
  Lightbulb,
  ShieldAlert,
} from 'lucide-react';
import { useState } from 'react';
import { CHAPTER_GUIDES } from '../data/chapters';

const CHAPTER_CHECKS_KEY = 'gta6_copilot_chapter_checks_v1';
const ACTIVE_CHAPTER_KEY = 'gta6_copilot_active_chapter_v1';

function loadChecks(): Record<string, boolean> {
  try {
    const raw = localStorage.getItem(CHAPTER_CHECKS_KEY);
    return raw ? (JSON.parse(raw) as Record<string, boolean>) : {};
  } catch {
    return {};
  }
}

function loadActiveChapter(): number {
  try {
    const raw = localStorage.getItem(ACTIVE_CHAPTER_KEY);
    const n = raw ? Number(raw) : 1;
    return n >= 1 && n <= 5 ? n : 1;
  } catch {
    return 1;
  }
}

interface ChaptersViewProps {
  onAskCopilot: (prompt: string) => void;
}

export function ChaptersView({ onAskCopilot }: ChaptersViewProps) {
  const [chapterNum, setChapterNum] = useState<number>(() => loadActiveChapter());
  const [checks, setChecks] = useState<Record<string, boolean>>(() => loadChecks());

  const chapter = CHAPTER_GUIDES.find((c) => c.number === chapterNum) ?? CHAPTER_GUIDES[0];

  const handleSelectChapter = (num: number) => {
    setChapterNum(num);
    try {
      localStorage.setItem(ACTIVE_CHAPTER_KEY, String(num));
    } catch {
      // ignore
    }
  };

  const toggleItem = (id: string) => {
    setChecks((prev) => {
      const next = { ...prev, [id]: !prev[id] };
      try {
        localStorage.setItem(CHAPTER_CHECKS_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const completedInChapter = chapter.missables.filter((m) => checks[m.id]).length;

  return (
    <div className="single-column-wrap">
      {/* Chapter Selector Strip */}
      <div className="chapter-pill-bar" role="tablist" aria-label="Select GTA 6 Chapter">
        {CHAPTER_GUIDES.map((ch) => {
          const doneCount = ch.missables.filter((m) => checks[m.id]).length;
          const allDone = doneCount === ch.missables.length;
          return (
            <button
              key={ch.number}
              type="button"
              role="tab"
              id={`tab-chapter-${ch.number}`}
              aria-selected={chapterNum === ch.number}
              className={`chapter-pill ${chapterNum === ch.number ? 'active' : ''}`}
              onClick={() => handleSelectChapter(ch.number)}
            >
              <span>Ch. {ch.number}</span>
              <span className={`chapter-pill-count ${allDone ? 'done' : ''}`}>
                {doneCount}/{ch.missables.length}
              </span>
            </button>
          );
        })}
      </div>

      {/* Chapter Header + Point of No Return Warning */}
      <section className="card card-ink">
        <div className="brief-header">
          <div>
            <span className="field-label">
              Chapter {chapter.number} · {chapter.missionCount}
            </span>
            <h2 className="brief-title" style={{ marginTop: 4 }}>
              {chapter.title}
            </h2>
          </div>
          <a
            href={`https://www.google.com/search?q=${encodeURIComponent(chapter.guideSearchQuery)}`}
            target="_blank"
            rel="noreferrer"
            className="guide-link"
          >
            <ExternalLink size={12} />
            <span>Full Chapter Guide</span>
          </a>
        </div>

        {/* Highlighted Point of No Return Box */}
        <div className="ponr-banner" id="ponr-warning">
          <div className="ponr-top">
            <ShieldAlert size={18} color="var(--coral)" style={{ flexShrink: 0 }} />
            <strong>
              POINT OF NO RETURN: Stop before “{chapter.pointOfNoReturn}”
            </strong>
          </div>
          <p className="ponr-text">{chapter.ponrWarning}</p>
        </div>

        <div className="tip-box">
          <strong style={{ display: 'inline-flex', alignItems: 'center', gap: 5, color: 'var(--teal)' }}>
            <Lightbulb size={15} />
            Chapter Tip:
          </strong>{' '}
          {chapter.quickTip}
        </div>
      </section>

      {/* Highlighted MUST-DO Before Moving On Checklist */}
      <section className="card">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
          <span className="field-label" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: 'var(--coral)' }}>
            <AlertTriangle size={14} />
            Must-Do Before Leaving Chapter {chapter.number} ({completedInChapter}/{chapter.missables.length})
          </span>
        </div>

        <div className="missable-list">
          {chapter.missables.map((item) => {
            const done = Boolean(checks[item.id]);
            return (
              <div key={item.id} className={`missable-card ${done ? 'done' : ''}`}>
                <button
                  type="button"
                  className="missable-check-btn"
                  onClick={() => toggleItem(item.id)}
                  aria-label={`Mark ${item.title} as ${done ? 'incomplete' : 'complete'}`}
                >
                  <span className={`step-check ${done ? 'checked' : ''}`}>
                    {done ? <Check size={14} /> : ''}
                  </span>
                </button>

                <div style={{ minWidth: 0, flex: 1 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexWrap: 'wrap' }}>
                    <span
                      className={`missable-tag ${
                        item.tag === 'MUST DO' || item.tag === 'MISSABLE WEAPON'
                          ? 'urgent'
                          : item.tag === 'TROPHY WATCH'
                            ? 'gold'
                            : 'teal'
                      }`}
                    >
                      {item.tag}
                    </span>
                    <strong className={`missable-title ${done ? 'checked' : ''}`}>
                      {item.title}
                    </strong>
                  </div>

                  <div className="missable-when">When: {item.when}</div>
                  <p className="missable-detail">{item.detail}</p>
                  <div className="missable-lose">
                    <strong>If skipped:</strong> {item.whatYouLose}
                  </div>
                </div>

                <button
                  type="button"
                  className="btn btn-paper btn-sm"
                  onClick={() => onAskCopilot(item.copilotPrompt)}
                  title="Ask Co-Pilot for exact walkthrough"
                >
                  <span>Guide</span>
                  <ArrowUpRight size={14} />
                </button>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
