import {
  AlertTriangle,
  ArrowUpRight,
  Award,
  Check,
  Eye,
  EyeOff,
  Search,
} from 'lucide-react';
import { useState } from 'react';
import { PS5_TROPHIES, type TrophyGrade, type TrophyGroup } from '../data/trophies';

const TROPHY_CHECKS_KEY = 'gta6_copilot_ps5_trophies_v1';

function loadUnlocked(): Record<string, boolean> {
  try {
    const raw = localStorage.getItem(TROPHY_CHECKS_KEY);
    return raw ? (JSON.parse(raw) as Record<string, boolean>) : {};
  } catch {
    return {};
  }
}

interface TrophiesViewProps {
  onAskCopilot: (prompt: string) => void;
}

const GROUPS: Array<TrophyGroup | 'All'> = [
  'All',
  'Watch-Out & Partner',
  'Crime & Money',
  'Activities & Combat',
  'Side Strands',
  'Story',
];

function gradeClass(grade: TrophyGrade): string {
  switch (grade) {
    case 'Platinum':
      return 'grade-plat';
    case 'Gold':
      return 'grade-gold';
    case 'Silver':
      return 'grade-silver';
    default:
      return 'grade-bronze';
  }
}

export function TrophiesView({ onAskCopilot }: TrophiesViewProps) {
  const [unlocked, setUnlocked] = useState<Record<string, boolean>>(() => loadUnlocked());
  const [group, setGroup] = useState<TrophyGroup | 'All'>('All');
  const [search, setSearch] = useState<string>('');
  const [revealHidden, setRevealHidden] = useState<boolean>(false);

  const toggleTrophy = (id: string) => {
    setUnlocked((prev) => {
      const next = { ...prev, [id]: !prev[id] };
      try {
        localStorage.setItem(TROPHY_CHECKS_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const unlockedCount = PS5_TROPHIES.filter((t) => unlocked[t.id]).length;
  const pct = Math.round((unlockedCount / PS5_TROPHIES.length) * 100);

  const filtered = PS5_TROPHIES.filter((t) => {
    if (group !== 'All' && t.group !== group) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      return (
        t.name.toLowerCase().includes(q) ||
        t.description.toLowerCase().includes(q) ||
        t.tip.toLowerCase().includes(q)
      );
    }
    return true;
  });

  return (
    <div className="single-column-wrap">
      {/* PS5 Platinum Roadmap Summary */}
      <section className="card card-ink">
        <div className="brief-header">
          <div>
            <span className="field-label" style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
              <Award size={14} color="var(--amber)" />
              PS5 Platinum Roadmap · 55 Total Trophies (0 Online)
            </span>
            <h2 className="brief-title" style={{ marginTop: 4 }}>
              Vice Got a Price!
            </h2>
          </div>
          <div style={{ textAlign: 'right' }}>
            <div style={{ fontFamily: 'var(--font-mono)', fontWeight: 700, fontSize: '1.15rem' }}>
              {unlockedCount} / {PS5_TROPHIES.length}
            </div>
            <span style={{ fontSize: '0.74rem', color: 'var(--ink-secondary)' }}>
              {pct}% key trophies
            </span>
          </div>
        </div>

        <div className="progress-track">
          <div className="progress-fill" style={{ width: `${Math.max(2, pct)}%` }} />
        </div>

        <div className="ponr-banner" style={{ padding: '11px 13px' }}>
          <div className="ponr-top">
            <AlertTriangle size={16} color="var(--coral)" style={{ flexShrink: 0 }} />
            <strong style={{ fontSize: '0.86rem' }}>
              Platinum Golden Rules: Zero Cheat Codes · Do Chapter 1 Balcony Meditation
            </strong>
          </div>
          <p className="ponr-text" style={{ fontSize: '0.82rem' }}>
            Cheats disable PS5 trophies and saving. Only <strong>Positive Mental Attitude</strong> has a
            Chapter 1 watch-out (Lucia’s balcony meditation after “Down to Earth”). Every other trophy
            stays unlockable post-game!
          </p>
        </div>
      </section>

      {/* Filters & Trophy List */}
      <section className="card">
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
          <div style={{ position: 'relative', flex: '1 1 220px' }}>
            <Search
              size={15}
              color="var(--ink-muted)"
              style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)' }}
            />
            <input
              id="input-trophy-search"
              type="text"
              className="text-input"
              style={{ paddingLeft: 34 }}
              placeholder="Search PS5 trophies (e.g. Hot Together, Stunts, Bank)..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <button
            type="button"
            className="btn btn-paper btn-sm"
            onClick={() => setRevealHidden((v) => !v)}
          >
            {revealHidden ? <EyeOff size={14} /> : <Eye size={14} />}
            <span>{revealHidden ? 'Hide Story Trophies' : 'Show Story Trophies'}</span>
          </button>
        </div>

        <div className="chip-row">
          {GROUPS.map((g) => (
            <button
              key={g}
              type="button"
              className="prompt-chip"
              style={
                group === g
                  ? {
                      background: 'var(--bg-ink)',
                      color: 'var(--ink-on-dark)',
                      borderColor: 'var(--bg-ink)',
                    }
                  : undefined
              }
              onClick={() => setGroup(g)}
            >
              {g}
            </button>
          ))}
        </div>

        <div className="missable-list">
          {filtered.map((trophy) => {
            const done = Boolean(unlocked[trophy.id]);
            const masked = Boolean(trophy.isHidden && !revealHidden);

            return (
              <div
                key={trophy.id}
                className={`missable-card ${done ? 'done' : ''} ${
                  trophy.isWatchOut ? 'watchout' : ''
                }`}
              >
                <button
                  type="button"
                  className="missable-check-btn"
                  onClick={() => toggleTrophy(trophy.id)}
                  aria-label={`Toggle ${trophy.name}`}
                >
                  <span className={`step-check ${done ? 'checked' : ''}`}>
                    {done ? <Check size={14} /> : ''}
                  </span>
                </button>

                <div style={{ minWidth: 0, flex: 1 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexWrap: 'wrap' }}>
                    <span className={`grade-pill ${gradeClass(trophy.grade)}`}>
                      {trophy.grade}
                    </span>
                    <strong className={`missable-title ${done ? 'checked' : ''}`}>
                      {trophy.name}
                    </strong>
                    {trophy.isWatchOut && (
                      <span className="missable-tag urgent">CH. 1 WATCH-OUT</span>
                    )}
                    {trophy.chapterHint && !trophy.isWatchOut && (
                      <span className="meta-pill">{trophy.chapterHint}</span>
                    )}
                  </div>

                  <p className="missable-detail" style={{ marginTop: 4 }}>
                    {masked ? 'Hidden story trophy — tap “Show Story Trophies” to reveal.' : trophy.description}
                  </p>
                  {!masked && (
                    <p style={{ fontSize: '0.8rem', color: 'var(--teal)', marginTop: 4, lineHeight: 1.45 }}>
                      <strong>PS5 Tip:</strong> {trophy.tip}
                    </p>
                  )}
                </div>

                {!masked && (
                  <button
                    type="button"
                    className="btn btn-paper btn-sm"
                    onClick={() =>
                      onAskCopilot(
                        `Best fastest step-by-step PS5 guide to unlock the "${trophy.name}" trophy (${trophy.description}) in GTA 6?`
                      )
                    }
                    title="Ask Co-Pilot how to unlock this trophy"
                  >
                    <span>How</span>
                    <ArrowUpRight size={14} />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
