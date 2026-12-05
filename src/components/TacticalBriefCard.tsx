import {
  Award,
  Check,
  Copy,
  ExternalLink,
  Lightbulb,
  Loader2,
  Send,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useState } from 'react';
import { voiceEngine } from '../engine/voice';
import type { TacticalBrief } from '../types/copilot';

interface TacticalBriefCardProps {
  brief: TacticalBrief;
  isAskingFollowUp: boolean;
  canAskFollowUp: boolean;
  onAskFollowUp: (question: string) => void;
}

export function TacticalBriefCard({
  brief,
  isAskingFollowUp,
  canAskFollowUp,
  onAskFollowUp,
}: TacticalBriefCardProps) {
  const [checkedSteps, setCheckedSteps] = useState<Record<number, boolean>>({});
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [copied, setCopied] = useState(false);
  const [followUpText, setFollowUpText] = useState('');

  const handleToggleSpeak = () => {
    if (isSpeaking) {
      voiceEngine.stop();
      setIsSpeaking(false);
      return;
    }
    setIsSpeaking(true);
    voiceEngine.speak(brief.immediateAction, () => setIsSpeaking(false));
  };

  const handleCopySquad = async () => {
    const lines = [
      `GTA 6 Co-Pilot — ${brief.missionTitle} (${brief.platform})`,
      `Next Move: ${brief.immediateAction}`,
      '',
      ...brief.steps.map(
        (s, i) =>
          `${i + 1}. ${s.title}: ${s.detail}${s.controls?.length ? ` [${s.controls.join(' + ')}]` : ''}`
      ),
      '',
      `Pro Tip: ${brief.proTip}`,
    ];
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleSubmitFollowUp = (e: React.FormEvent) => {
    e.preventDefault();
    const q = followUpText.trim();
    if (!q || isAskingFollowUp) return;
    onAskFollowUp(q);
    setFollowUpText('');
  };

  const encodedQuery = encodeURIComponent(brief.searchQuery);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 15 }}>
      <div className="brief-header">
        <div>
          <h2 className="brief-title" id="brief-mission-title">
            {brief.missionTitle}
          </h2>
          <div className="brief-meta">
            <span>{brief.locationHint}</span>
            <span className="meta-pill">{brief.platform}</span>
            <span className="meta-pill teal">{brief.spoilerLevel}</span>
          </div>
        </div>
        <button
          type="button"
          id="btn-copy-squad"
          className="btn btn-paper btn-sm"
          onClick={handleCopySquad}
          title="Copy summary for group chat"
        >
          {copied ? <Check size={14} /> : <Copy size={14} />}
          <span>{copied ? 'Copied' : 'Squad Copy'}</span>
        </button>
      </div>

      {/* HUD Readout */}
      <div className="hud-strip">
        <strong style={{ color: 'var(--ink-primary)' }}>HUD READOUT:</strong> {brief.hudReadout}
      </div>

      {/* Immediate Next Move (High-Contrast + Hands-Free Voice) */}
      <div className="immediate-callout">
        <div className="immediate-top">
          <span className="immediate-label">Do This Right Now</span>
          {voiceEngine.isSupported() && (
            <button
              type="button"
              id="btn-speak-callout"
              className="speak-btn"
              onClick={handleToggleSpeak}
            >
              {isSpeaking ? <VolumeX size={14} /> : <Volume2 size={14} />}
              <span>{isSpeaking ? 'Stop Audio' : 'Read Aloud'}</span>
            </button>
          )}
        </div>
        <p className="immediate-text" id="brief-immediate-action">
          {brief.immediateAction}
        </p>
      </div>

      {/* Interactive Tactical Step Checklist */}
      <div>
        <span className="field-label" style={{ display: 'block', marginBottom: 8 }}>
          Tactical Steps · Tap to Check Off
        </span>
        <div className="step-list">
          {brief.steps.map((step, idx) => {
            const done = Boolean(checkedSteps[idx]);
            return (
              <button
                key={`${step.title}-${idx}`}
                type="button"
                className={`step-card ${done ? 'checked' : ''}`}
                onClick={() =>
                  setCheckedSteps((prev) => ({ ...prev, [idx]: !prev[idx] }))
                }
              >
                <span className="step-check">
                  {done ? <Check size={14} /> : idx + 1}
                </span>
                <div style={{ minWidth: 0 }}>
                  <div className="step-title">{step.title}</div>
                  <p className="step-detail">{step.detail}</p>
                  {step.controls && step.controls.length > 0 && (
                    <div className="control-badges">
                      {step.controls.map((c, i) => (
                        <span key={`${c}-${i}`} className="ctrl-key">
                          {c}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Pro Tip */}
      <div className="tip-box">
        <strong style={{ display: 'inline-flex', alignItems: 'center', gap: 5, color: 'var(--teal)' }}>
          <Lightbulb size={15} />
          Pro Tip:
        </strong>{' '}
        {brief.proTip}
      </div>

      {/* Gold / 100% Note */}
      {brief.goldRequirement && (
        <div className="gold-box">
          <strong style={{ display: 'inline-flex', alignItems: 'center', gap: 5, color: 'var(--amber)' }}>
            <Award size={15} />
            100% / Gold Note:
          </strong>{' '}
          {brief.goldRequirement}
        </div>
      )}

      {/* Grounded Sources or Live Guide Deep Links */}
      <div>
        <span className="field-label" style={{ display: 'block', marginBottom: 7 }}>
          {brief.sources?.length ? 'Verified Guide Sources' : 'Verify Live Guides'}
        </span>
        <div className="guide-links">
          {brief.sources?.map((src) => (
            <a
              key={src.uri}
              href={src.uri}
              target="_blank"
              rel="noreferrer"
              className="guide-link"
            >
              <ExternalLink size={12} />
              <span>{src.title.slice(0, 36)}</span>
            </a>
          ))}
          <a
            href={`https://www.google.com/search?q=${encodedQuery}`}
            target="_blank"
            rel="noreferrer"
            className="guide-link"
          >
            <ExternalLink size={12} />
            <span>Google Guides</span>
          </a>
          <a
            href={`https://www.reddit.com/search/?q=${encodedQuery}`}
            target="_blank"
            rel="noreferrer"
            className="guide-link"
          >
            <ExternalLink size={12} />
            <span>Reddit Tips</span>
          </a>
          <a
            href={`https://www.youtube.com/results?search_query=${encodedQuery}`}
            target="_blank"
            rel="noreferrer"
            className="guide-link"
          >
            <ExternalLink size={12} />
            <span>YouTube Clip</span>
          </a>
        </div>
      </div>

      {/* Follow-up Question Loop */}
      {brief.followUps && brief.followUps.length > 0 && (
        <div className="followup-list">
          {brief.followUps.map((f) => (
            <div key={f.id} className="followup-item">
              <strong style={{ display: 'block', marginBottom: 4 }}>
                Q: {f.question}
              </strong>
              <span style={{ color: 'var(--ink-secondary)' }}>{f.answer}</span>
            </div>
          ))}
        </div>
      )}

      {canAskFollowUp && (
        <form onSubmit={handleSubmitFollowUp} className="followup-form">
          <input
            type="text"
            id="input-followup"
            className="text-input"
            placeholder="Ask a follow-up (e.g. 'What if the alarm trips?')"
            value={followUpText}
            onChange={(e) => setFollowUpText(e.target.value)}
          />
          <button
            type="submit"
            id="btn-send-followup"
            className="btn btn-ink"
            disabled={isAskingFollowUp || !followUpText.trim()}
          >
            {isAskingFollowUp ? <Loader2 size={16} className="spinner" /> : <Send size={16} />}
            <span>Ask</span>
          </button>
        </form>
      )}

      <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.7rem', color: 'var(--ink-muted)' }}>
        Analyzed via {brief.modelUsed}
      </span>
    </div>
  );
}
