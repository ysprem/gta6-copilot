import { describe, expect, it } from 'vitest';
import {
  buildAnalyzeUserPrompt,
  buildSystemPrompt,
  extractJsonFromModelText,
  normalizeBriefPayload,
} from './promptBuilder';

describe('GTA 6 Co-Pilot promptBuilder', () => {
  it('injects platform controls and spoiler shield into system prompt', () => {
    const ps5Nudge = buildSystemPrompt('PS5', 'nudge');
    expect(ps5Nudge).toContain('DualSense');
    expect(ps5Nudge).toContain('NUDGE ONLY');

    const pcGold = buildSystemPrompt('PC', 'gold');
    expect(pcGold).toContain('WASD');
    expect(pcGold).toContain('100% / GOLD MEDAL');
  });

  it('calls out circled annotations and video keyframes in user prompt', () => {
    const prompt = buildAnalyzeUserPrompt({
      framesBase64: ['a', 'b', 'c'],
      frameLabels: ['0:01', '0:05', '0:09'],
      hasCircleAnnotation: true,
      question: 'How do I get onto that roof?',
      platform: 'PS5',
      spoilerLevel: 'walkthrough',
      model: 'gemini-4-hydrogen',
      enableSearchGrounding: false,
    });
    expect(prompt).toContain('3 images are chronological keyframes');
    expect(prompt).toContain('bright CORAL/RED circle');
    expect(prompt).toContain('How do I get onto that roof?');
  });

  it('extracts JSON cleanly even when wrapped in markdown fences', () => {
    const raw = '```json\n{"missionTitle":"Harbor Run","immediateAction":"Take cover."}\n```';
    const parsed = extractJsonFromModelText(raw);
    expect(parsed.missionTitle).toBe('Harbor Run');
  });

  it('normalizes partial model output safely into a valid TacticalBrief', () => {
    const brief = normalizeBriefPayload(
      {
        missionTitle: 'Keys Escape',
        hudReadout: 'Lose the cops',
        immediateAction: 'Cut into the alley on the right.',
        steps: [{ title: 'Break Line of Sight', detail: 'Turn right', controls: ['R2', '○'] }],
      },
      {
        platform: 'PS5',
        spoilerLevel: 'walkthrough',
        modelUsed: 'gemini-4-hydrogen',
        userQuestion: 'How do I lose 3 stars?',
      }
    );

    expect(brief.missionTitle).toBe('Keys Escape');
    expect(brief.steps).toHaveLength(1);
    expect(brief.steps[0].controls).toEqual(['R2', '○']);
    expect(brief.searchQuery).toContain('Keys Escape');
  });

  it('recovers structured fields from truncated JSON without leaking raw braces', () => {
    const truncated = `{ "missionTitle": "Lose 3-Star Wanted Level", "locationHint": "Vice City streets", "hudReadout": "Text-only tactical query", "immediateAction": "Turn into alleys to break cop line of sight fast.", "steps": [ { "title": "Break line of sight", "detail": "Duck into parking garages.", "controls": ["L2", "R2"] }, { "title": "Leave search`;
    const parsed = extractJsonFromModelText(truncated);
    expect(parsed.missionTitle).toBe('Lose 3-Star Wanted Level');
    expect(parsed.immediateAction).toContain('break cop line of sight');
    expect(Array.isArray(parsed.steps)).toBe(true);
    expect((parsed.steps as Array<{ title: string }>)[0].title).toBe('Break line of sight');
  });
});
