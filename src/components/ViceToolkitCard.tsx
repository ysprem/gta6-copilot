import { Dice5, Gamepad2, Pause, Play, RotateCcw, Timer } from 'lucide-react';
import { useEffect, useState } from 'react';
import { CONTROL_CHEATSHEET, SQUAD_DARES } from '../engine/squadTools';
import type { Platform } from '../types/copilot';

interface ViceToolkitCardProps {
  platform: Platform;
}

type ToolkitTab = 'dares' | 'controls';

function formatStopwatch(ms: number): string {
  const totalSec = Math.floor(ms / 1000);
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  const tenths = Math.floor((ms % 1000) / 100);
  return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}.${tenths}`;
}

export function ViceToolkitCard({ platform }: ViceToolkitCardProps) {
  const [tab, setTab] = useState<ToolkitTab>('dares');
  const [dareIndex, setDareIndex] = useState<number>(0);
  const [running, setRunning] = useState<boolean>(false);
  const [elapsedMs, setElapsedMs] = useState<number>(0);

  useEffect(() => {
    if (!running) return;
    const startedAt = Date.now() - elapsedMs;
    const id = window.setInterval(() => {
      setElapsedMs(Date.now() - startedAt);
    }, 100);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running]);

  const currentDare = SQUAD_DARES[dareIndex] ?? SQUAD_DARES[0];

  const handleSpinDare = () => {
    const next = (dareIndex + 1 + Math.floor(Math.random() * (SQUAD_DARES.length - 1))) % SQUAD_DARES.length;
    setDareIndex(next);
    setRunning(false);
    setElapsedMs(0);
  };

  return (
    <div className="card" id="vice-toolkit-card">
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
        <span className="field-label" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          <Gamepad2 size={14} />
          Couch Toolkit
        </span>
        <div className="seg-group" style={{ width: 'auto' }}>
          <button
            type="button"
            id="tab-squad-dares"
            className={`seg-option ${tab === 'dares' ? 'active' : ''}`}
            onClick={() => setTab('dares')}
            style={{ padding: '5px 11px' }}
          >
            Squad Dares
          </button>
          <button
            type="button"
            id="tab-controls"
            className={`seg-option ${tab === 'controls' ? 'active' : ''}`}
            onClick={() => setTab('controls')}
            style={{ padding: '5px 11px' }}
          >
            {platform} Controls
          </button>
        </div>
      </div>

      {tab === 'dares' ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <span className="meta-pill teal">{currentDare.vibe}</span>
              <span className="meta-pill">{currentDare.difficulty}</span>
            </div>
            <button
              type="button"
              id="btn-spin-dare"
              className="btn btn-paper btn-sm"
              onClick={handleSpinDare}
            >
              <Dice5 size={15} />
              <span>Spin New Dare</span>
            </button>
          </div>

          <div>
            <h3 style={{ fontFamily: 'var(--font-display)', fontSize: '1.12rem', fontWeight: 700 }}>
              {currentDare.title}
            </h3>
            <p style={{ fontSize: '0.88rem', color: 'var(--ink-secondary)', lineHeight: 1.5, marginTop: 4 }}>
              {currentDare.brief}
            </p>
            <p style={{ fontSize: '0.82rem', color: 'var(--teal)', fontWeight: 600, marginTop: 6 }}>
              Win Condition: {currentDare.winCondition}
            </p>
          </div>

          {/* Built-in Squad Stopwatch */}
          <div className="stopwatch-bar">
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
              <Timer size={16} color="var(--coral)" />
              <span className="stopwatch-readout">{formatStopwatch(elapsedMs)}</span>
            </div>
            <div style={{ display: 'flex', gap: 6 }}>
              <button
                type="button"
                className="btn btn-ink btn-sm"
                onClick={() => setRunning((r) => !r)}
              >
                {running ? <Pause size={14} /> : <Play size={14} />}
                <span>{running ? 'Pause' : elapsedMs > 0 ? 'Resume' : 'Start'}</span>
              </button>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => {
                  setRunning(false);
                  setElapsedMs(0);
                }}
                aria-label="Reset stopwatch"
              >
                <RotateCcw size={14} />
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className="controls-grid">
          {CONTROL_CHEATSHEET.map((item) => (
            <div key={item.action} className="control-row">
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: '0.85rem', fontWeight: 700 }}>{item.action}</div>
                <div style={{ fontSize: '0.72rem', color: 'var(--ink-muted)' }}>{item.category}</div>
              </div>
              <div style={{ display: 'flex', gap: 4, flexShrink: 0 }}>
                {item.keys[platform].map((k) => (
                  <span key={k} className="ctrl-key">
                    {k}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
