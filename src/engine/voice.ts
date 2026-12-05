/**
 * Hands-free browser speech synthesis for reading immediate tactical callouts
 * aloud while you hold a controller.
 */
class TacticalVoiceEngine {
  isSupported(): boolean {
    return typeof window !== 'undefined' && 'speechSynthesis' in window;
  }

  speak(text: string, onEnd?: () => void) {
    if (!this.isSupported() || !text.trim()) return;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.rate = 1.06;
    utter.pitch = 1.0;
    utter.onend = () => onEnd?.();
    utter.onerror = () => onEnd?.();
    window.speechSynthesis.speak(utter);
  }

  stop() {
    if (!this.isSupported()) return;
    window.speechSynthesis.cancel();
  }
}

export const voiceEngine = new TacticalVoiceEngine();
