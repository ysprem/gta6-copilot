import { ExternalLink, KeyRound, X } from 'lucide-react';
import type { CopilotSettings, GeminiModelId } from '../types/copilot';

interface SettingsModalProps {
  settings: CopilotSettings;
  serverKeyConfigured: boolean;
  serverProviders: { openrouter: boolean; gemini: boolean };
  onUpdate: (partial: Partial<CopilotSettings>) => void;
  onClose: () => void;
}

export function SettingsModal({
  settings,
  serverKeyConfigured,
  serverProviders,
  onUpdate,
  onClose,
}: SettingsModalProps) {
  const activeProvidersLabel = [
    serverProviders.openrouter ? 'OpenRouter' : null,
    serverProviders.gemini ? 'Gemini' : null,
  ]
    .filter(Boolean)
    .join(' + ');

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
          <span className="field-label">Free-Tier AI Model</span>
          <select
            id="select-model"
            className="select-input"
            value={settings.model}
            onChange={(e) => onUpdate({ model: e.target.value as GeminiModelId })}
          >
            <optgroup label="OpenRouter Free (No Credit Card)">
              <option value="openrouter/free">
                OpenRouter Free Auto-Router (Vision + Text)
              </option>
              <option value="nvidia/nemotron-3.5-super-vl:free">
                Nemotron 3.5 Super VL (Free Vision)
              </option>
              <option value="google/gemma-4-31b-it:free">
                Gemma 4 31B Vision (Free)
              </option>
            </optgroup>
            <optgroup label="Google AI Studio Free Tier">
              <option value="gemini-4-hydrogen">
                Gemini 4 Hydrogen (Free Tier)
              </option>
              <option value="gemini-3.8-flash">
                Gemini 3.8 Flash (Free Tier)
              </option>
              <option value="gemini-3.5-flash-lite">
                Gemini 3.5 Flash-Lite (Free Tier)
              </option>
            </optgroup>
          </select>
        </label>

        {/* API Key Box */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
            <span className="field-label" style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
              <KeyRound size={13} />
              OpenRouter or Gemini Key
            </span>
            <div style={{ display: 'flex', gap: 10, flexShrink: 0 }}>
              <a
                href="https://openrouter.ai/keys"
                target="_blank"
                rel="noreferrer"
                style={{
                  fontSize: '0.76rem',
                  fontWeight: 700,
                  color: 'var(--teal)',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 3,
                  whiteSpace: 'nowrap',
                }}
              >
                OpenRouter <ExternalLink size={11} />
              </a>
              <a
                href="https://aistudio.google.com/apikey"
                target="_blank"
                rel="noreferrer"
                style={{
                  fontSize: '0.76rem',
                  fontWeight: 700,
                  color: 'var(--ink-secondary)',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 3,
                  whiteSpace: 'nowrap',
                }}
              >
                AI Studio <ExternalLink size={11} />
              </a>
            </div>
          </div>
          <input
            id="input-api-key"
            type="password"
            className="text-input"
            placeholder={
              serverKeyConfigured
                ? `Using Vercel server key (${activeProvidersLabel}) — leave blank`
                : 'sk-or-v1-... (OpenRouter) or AIza... (Gemini)'
            }
            value={settings.userApiKey}
            onChange={(e) => onUpdate({ userApiKey: e.target.value })}
          />
          {serverKeyConfigured && settings.userApiKey.trim().length > 0 && (
            <div className="alert setup" style={{ padding: '8px 10px' }}>
              <span style={{ fontSize: '0.78rem' }}>
                A saved browser key is overriding your Vercel server key.
              </span>
              <button
                type="button"
                id="btn-clear-browser-key"
                className="btn btn-paper btn-sm"
                onClick={() => onUpdate({ userApiKey: '' })}
              >
                Use Server Key
              </button>
            </div>
          )}
          <p style={{ fontSize: '0.78rem', color: 'var(--ink-secondary)', lineHeight: 1.45 }}>
            {serverKeyConfigured ? (
              <>
                <strong>Server key active ({activeProvidersLabel})!</strong> Leave this box blank
                to use your Vercel keys automatically.
              </>
            ) : (
              <>
                <strong>Zero setup for friends:</strong> In Vercel → Settings → Environment
                Variables, add <code>OPENROUTER_API_KEY</code> (free, no card at openrouter.ai/keys)
                or <code>GEMINI_API_KEY</code> and Redeploy.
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

        {/* Live Search Grounding Toggle (Gemini paid tier only) */}
        <label className="toggle-row" style={{ cursor: 'pointer' }}>
          <div>
            <strong style={{ fontSize: '0.9rem', display: 'block' }}>
              Gemini Built-In Google Search
            </strong>
            <span style={{ fontSize: '0.8rem', color: 'var(--ink-secondary)' }}>
              Optional for billed Gemini keys only. Leave off for $0 Free Tier (free live guide
              context runs automatically on the server!).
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
