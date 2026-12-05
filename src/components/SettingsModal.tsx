import { ExternalLink, KeyRound, X } from 'lucide-react';
import type { CopilotSettings, GeminiModelId } from '../types/copilot';

interface SettingsModalProps {
  settings: CopilotSettings;
  serverKeyConfigured: boolean;
  onUpdate: (partial: Partial<CopilotSettings>) => void;
  onClose: () => void;
}

export function SettingsModal({
  settings,
  serverKeyConfigured,
  onUpdate,
  onClose,
}: SettingsModalProps) {
  return (
    <div
      className="modal-backdrop"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-title"
    >
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h2 className="section-heading" id="settings-title">
            Co-Pilot Engine &amp; API Key
          </h2>
          <button
            type="button"
            className="icon-btn"
            onClick={onClose}
            aria-label="Close settings"
          >
            <X size={16} />
          </button>
        </div>

        {/* Model Picker */}
        <label style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <span className="field-label">Gemini Free-Tier Model</span>
          <select
            id="select-model"
            className="select-input"
            value={settings.model}
            onChange={(e) => onUpdate({ model: e.target.value as GeminiModelId })}
          >
            <option value="gemini-4-hydrogen">
              Gemini 4 Hydrogen (Recommended · Free Tier)
            </option>
            <option value="gemini-3.8-flash">
              Gemini 3.8 Flash (Fast Free Tier)
            </option>
            <option value="gemini-3.5-flash-lite">
              Gemini 3.5 Flash-Lite (Ultra-Fast Free Tier)
            </option>
          </select>
        </label>

        {/* API Key Box */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
            <span className="field-label" style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
              <KeyRound size={13} />
              Google AI Studio Key
            </span>
            <a
              href="https://aistudio.google.com/apikey"
              target="_blank"
              rel="noreferrer"
              style={{
                fontSize: '0.78rem',
                fontWeight: 700,
                color: 'var(--teal)',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 4,
                whiteSpace: 'nowrap',
                flexShrink: 0,
              }}
            >
              Get Free Key <ExternalLink size={12} />
            </a>
          </div>
          <input
            id="input-api-key"
            type="password"
            className="text-input"
            placeholder={
              serverKeyConfigured
                ? 'Using Vercel server key (paste here to override)'
                : 'AIza... (stored only in your browser localStorage)'
            }
            value={settings.userApiKey}
            onChange={(e) => onUpdate({ userApiKey: e.target.value })}
          />
          <p style={{ fontSize: '0.78rem', color: 'var(--ink-secondary)', lineHeight: 1.45 }}>
            {serverKeyConfigured ? (
              <>
                <strong>Server key active!</strong> Friends using this URL don’t need to enter a
                key.
              </>
            ) : (
              <>
                <strong>Share with friends effortlessly:</strong> In Vercel → Project Settings →
                Environment Variables, add <code>GEMINI_API_KEY</code> and redeploy so nobody
                needs to enter a key.
              </>
            )}
          </p>
        </div>

        {/* Hands-Free Voice Toggle */}
        <label className="toggle-row" style={{ cursor: 'pointer' }}>
          <div>
            <strong style={{ fontSize: '0.9rem', display: 'block' }}>
              Hands-Free Voice Callout
            </strong>
            <span style={{ fontSize: '0.8rem', color: 'var(--ink-secondary)' }}>
              Automatically speak the immediate next move aloud when analysis finishes.
            </span>
          </div>
          <input
            type="checkbox"
            checked={settings.handsFreeVoice}
            onChange={(e) => onUpdate({ handsFreeVoice: e.target.checked })}
            style={{ width: 20, height: 20, accentColor: 'var(--teal)', flexShrink: 0 }}
          />
        </label>

        {/* Live Search Grounding Toggle */}
        <label className="toggle-row" style={{ cursor: 'pointer' }}>
          <div>
            <strong style={{ fontSize: '0.9rem', display: 'block' }}>
              Live Google Search Grounding
            </strong>
            <span style={{ fontSize: '0.8rem', color: 'var(--ink-secondary)' }}>
              Requires a billed Google AI Studio project (includes 5,000 free grounded searches/mo).
              Leave off for $0 no-card Free Tier.
            </span>
          </div>
          <input
            type="checkbox"
            checked={settings.enableSearchGrounding}
            onChange={(e) => onUpdate({ enableSearchGrounding: e.target.checked })}
            style={{ width: 20, height: 20, accentColor: 'var(--teal)', flexShrink: 0 }}
          />
        </label>

        <button type="button" className="btn btn-ink btn-block" onClick={onClose}>
          Save &amp; Return to Co-Pilot
        </button>
      </div>
    </div>
  );
}
