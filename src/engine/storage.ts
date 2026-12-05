import type { CopilotSettings, TacticalBrief } from '../types/copilot';

const SETTINGS_KEY = 'gta6_copilot_settings_v1';
const HISTORY_KEY = 'gta6_copilot_history_v1';

export const DEFAULT_SETTINGS: CopilotSettings = {
  platform: 'PS5',
  spoilerLevel: 'walkthrough',
  model: 'gemini-4-hydrogen',
  handsFreeVoice: true,
  enableSearchGrounding: false,
  userApiKey: '',
};

export function loadSettings(): CopilotSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<CopilotSettings>;
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings: CopilotSettings) {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // ignore quota errors
  }
}

export function loadHistory(): TacticalBrief[] {
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as TacticalBrief[]).slice(0, 12) : [];
  } catch {
    return [];
  }
}

export function saveHistory(items: TacticalBrief[]) {
  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(items.slice(0, 12)));
  } catch {
    // Trim thumbnails if storage is tight
    try {
      const lean = items.slice(0, 8).map((b) => ({ ...b, thumbnailDataUrl: undefined }));
      localStorage.setItem(HISTORY_KEY, JSON.stringify(lean));
    } catch {
      // ignore
    }
  }
}
