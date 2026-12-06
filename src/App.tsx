import {
  Award,
  BookMarked,
  Camera,
  Clock,
  Crosshair,
  Film,
  Flame,
  Loader2,
  Mic,
  MicOff,
  Monitor,
  Pin,
  Settings,
  Sparkles,
  Upload,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ChaptersView } from './components/ChaptersView';
import { FrameAnnotator } from './components/FrameAnnotator';
import { LatestTipsBanner } from './components/LatestTipsBanner';
import { SettingsModal } from './components/SettingsModal';
import { TacticalBriefCard } from './components/TacticalBriefCard';
import { TrophiesView } from './components/TrophiesView';
import { ViceToolkitCard } from './components/ViceToolkitCard';
import {
  analyzeGameplay,
  buildSampleBrief,
  checkServerStatus,
} from './engine/geminiClient';
import {
  captureLiveScreenFrame,
  compositeAnnotatedFrame,
  extractVideoKeyframes,
  makeSmallThumbnail,
  processImageFile,
  stripDataUrlPrefix,
} from './engine/mediaProcessor';
import {
  loadHistory,
  loadSettings,
  saveHistory,
  saveSettings,
} from './engine/storage';
import { voiceEngine } from './engine/voice';
import type {
  AnnotationStroke,
  CapturedFrame,
  CopilotSettings,
  Platform,
  SpoilerLevel,
  TacticalBrief,
} from './types/copilot';

type AppTab = 'copilot' | 'chapters' | 'trophies' | 'daily';

const QUICK_PROMPTS = [
  'What do I do next?',
  'Any missables or PS5 trophies here?',
  'Best stealth route?',
];

export function App() {
  const [activeTab, setActiveTab] = useState<AppTab>('copilot');
  const [settings, setSettings] = useState<CopilotSettings>(() => loadSettings());
  const [serverKeyConfigured, setServerKeyConfigured] = useState<boolean>(false);
  const [serverProviders, setServerProviders] = useState<{ openrouter: boolean; gemini: boolean }>({
    openrouter: false,
    gemini: false,
  });
  const [statusChecked, setStatusChecked] = useState<boolean>(false);

  const [frames, setFrames] = useState<CapturedFrame[]>([]);
  const [activeFrameIndex, setActiveFrameIndex] = useState<number>(0);
  const [strokes, setStrokes] = useState<AnnotationStroke[]>([]);
  const [question, setQuestion] = useState<string>('');
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [isProcessingMedia, setIsProcessingMedia] = useState<boolean>(false);
  const [isAnalyzing, setIsAnalyzing] = useState<boolean>(false);
  const [isAskingFollowUp, setIsAskingFollowUp] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [history, setHistory] = useState<TacticalBrief[]>(() => loadHistory());
  const [activeBriefId, setActiveBriefId] = useState<string | null>(
    () => loadHistory()[0]?.id ?? null
  );
  const [settingsOpen, setSettingsOpen] = useState<boolean>(false);
  const [isListening, setIsListening] = useState<boolean>(false);

  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const recognitionRef = useRef<{ stop: () => void } | null>(null);

  useEffect(() => {
    checkServerStatus().then((res) => {
      setServerKeyConfigured(res.serverKeyConfigured);
      setServerProviders(res.providers);
      setStatusChecked(true);
      if (res.providers.openrouter) {
        setSettings((prev) => {
          if (prev.userApiKey.trim()) return prev;
          if (prev.model.includes('/')) return prev;
          const next = { ...prev, model: res.defaultModel };
          saveSettings(next);
          return next;
        });
      }
    });
  }, []);

  const updateSettings = useCallback((partial: Partial<CopilotSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...partial };
      saveSettings(next);
      return next;
    });
  }, []);

  const handleIncomingFiles = useCallback(async (fileList: FileList | File[]) => {
    const file = Array.from(fileList)[0];
    if (!file) return;
    setErrorMessage(null);
    setIsProcessingMedia(true);
    setActiveTab('copilot');

    try {
      if (file.type.startsWith('video/')) {
        const extracted = await extractVideoKeyframes(file, 5);
        setFrames(extracted);
        setActiveFrameIndex(Math.floor(extracted.length / 2));
        setStrokes([]);
      } else if (file.type.startsWith('image/')) {
        const frame = await processImageFile(file);
        setFrames([frame]);
        setActiveFrameIndex(0);
        setStrokes([]);
      } else {
        setErrorMessage('Please upload a screenshot (PNG/JPG/WebP) or gameplay clip (MP4/MOV/WebM).');
      }
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to process media file.');
    } finally {
      setIsProcessingMedia(false);
    }
  }, []);

  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of Array.from(items)) {
        if (item.type.startsWith('image/')) {
          const blob = item.getAsFile();
          if (blob) {
            e.preventDefault();
            void handleIncomingFiles([blob]);
            return;
          }
        }
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [handleIncomingFiles]);

  const handleLiveScreenGrab = async () => {
    setErrorMessage(null);
    setIsProcessingMedia(true);
    try {
      const frame = await captureLiveScreenFrame();
      setFrames([frame]);
      setActiveFrameIndex(0);
      setStrokes([]);
    } catch (err) {
      if (!(err instanceof DOMException && err.name === 'NotAllowedError')) {
        setErrorMessage(err instanceof Error ? err.message : 'Screen capture failed.');
      }
    } finally {
      setIsProcessingMedia(false);
    }
  };

  const supportsSpeechInput =
    typeof window !== 'undefined' &&
    Boolean(
      (window as unknown as { SpeechRecognition?: unknown; webkitSpeechRecognition?: unknown })
        .SpeechRecognition ||
        (window as unknown as { webkitSpeechRecognition?: unknown }).webkitSpeechRecognition
    );

  const handleToggleMic = () => {
    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      return;
    }

    type RecInstance = {
      lang: string;
      interimResults: boolean;
      onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
      onend: () => void;
      onerror: () => void;
      start: () => void;
      stop: () => void;
    };

    const win = window as unknown as {
      SpeechRecognition?: new () => RecInstance;
      webkitSpeechRecognition?: new () => RecInstance;
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SpeechRec) return;

    const rec = new SpeechRec();
    rec.lang = 'en-US';
    rec.interimResults = false;
    rec.onresult = (e) => {
      const transcript = e.results[0]?.[0]?.transcript?.trim();
      if (transcript) setQuestion(transcript);
    };
    rec.onend = () => setIsListening(false);
    rec.onerror = () => setIsListening(false);
    recognitionRef.current = rec;
    setIsListening(true);
    rec.start();
  };

  const runAnalysis = useCallback(
    async (overrideQuestion?: string, ignoreFrames = false) => {
      const cleanedQuestion = (overrideQuestion ?? question).trim();
      const activeFrames = ignoreFrames ? [] : frames;
      if ((activeFrames.length === 0 && !cleanedQuestion) || isAnalyzing) return;

      setErrorMessage(null);
      setIsAnalyzing(true);

      try {
        const preparedDataUrls =
          activeFrames.length > 0
            ? await Promise.all(
                activeFrames.map((frm, idx) =>
                  idx === activeFrameIndex && strokes.length > 0
                    ? compositeAnnotatedFrame(frm, strokes)
                    : Promise.resolve(frm.dataUrl)
                )
              )
            : [];

        const result = await analyzeGameplay(
          {
            framesBase64: preparedDataUrls.map(stripDataUrlPrefix),
            frameLabels: activeFrames
              .map((f) => f.timestampLabel)
              .filter((t): t is string => Boolean(t)),
            hasCircleAnnotation: activeFrames.length > 0 && strokes.length > 0,
            question: cleanedQuestion || 'What should I do next right here?',
            platform: settings.platform,
            spoilerLevel: settings.spoilerLevel,
            model: settings.model,
            enableSearchGrounding: settings.enableSearchGrounding,
          },
          settings.userApiKey,
          serverKeyConfigured
        );

        if (!result.brief) {
          throw new Error('No tactical briefing returned. Please try again.');
        }

        const thumb =
          preparedDataUrls.length > 0
            ? await makeSmallThumbnail(preparedDataUrls[activeFrameIndex] ?? preparedDataUrls[0])
            : '';

        const fullBrief: TacticalBrief = {
          ...result.brief,
          id: `brief_${Date.now()}`,
          createdAt: Date.now(),
          thumbnailDataUrl: thumb || undefined,
          followUps: [],
        };

        setHistory((prev) => {
          const nextHistory = [fullBrief, ...prev].slice(0, 14);
          saveHistory(nextHistory);
          return nextHistory;
        });
        setActiveBriefId(fullBrief.id);

        if (settings.handsFreeVoice) {
          voiceEngine.speak(fullBrief.immediateAction);
        }
      } catch (err) {
        setErrorMessage(err instanceof Error ? err.message : 'Analysis failed.');
      } finally {
        setIsAnalyzing(false);
      }
    },
    [activeFrameIndex, frames, isAnalyzing, question, serverKeyConfigured, settings, strokes]
  );

  const handleAnalyzeForm = (e: React.FormEvent) => {
    e.preventDefault();
    void runAnalysis();
  };

  /** Jump from Chapters or PS5 Trophies straight into Co-Pilot and auto-ask */
  const handleAskFromGuide = (prompt: string) => {
    setQuestion(prompt);
    setActiveTab('copilot');
    window.scrollTo({ top: 0, behavior: 'smooth' });
    void runAnalysis(prompt, true);
  };

  const activeBrief = history.find((b) => b.id === activeBriefId) ?? null;

  const handleTogglePin = (id: string) => {
    const updated = history.map((b) => (b.id === id ? { ...b, pinned: !b.pinned } : b));
    setHistory(updated);
    saveHistory(updated);
  };

  const handleAskFollowUp = async (followUpQ: string) => {
    if (!activeBrief || isAskingFollowUp) return;
    setIsAskingFollowUp(true);
    setErrorMessage(null);

    try {
      const preparedFrames =
        frames.length > 0
          ? [
              stripDataUrlPrefix(
                await compositeAnnotatedFrame(frames[activeFrameIndex] ?? frames[0], strokes)
              ),
            ]
          : [];
      const res = await analyzeGameplay(
        {
          framesBase64: preparedFrames,
          hasCircleAnnotation: frames.length > 0 && strokes.length > 0,
          question: followUpQ,
          platform: settings.platform,
          spoilerLevel: settings.spoilerLevel,
          model: settings.model,
          enableSearchGrounding: settings.enableSearchGrounding,
          followUpContext: {
            missionTitle: activeBrief.missionTitle,
            hudReadout: activeBrief.hudReadout,
            immediateAction: activeBrief.immediateAction,
          },
        },
        settings.userApiKey,
        serverKeyConfigured
      );

      if (res.followUpAnswer) {
        const updated = history.map((b) =>
          b.id === activeBrief.id
            ? {
                ...b,
                followUps: [
                  ...(b.followUps ?? []),
                  {
                    id: `fu_${Date.now()}`,
                    question: followUpQ,
                    answer: res.followUpAnswer!,
                    createdAt: Date.now(),
                  },
                ],
              }
            : b
        );
        setHistory(updated);
        saveHistory(updated);

        if (settings.handsFreeVoice) {
          voiceEngine.speak(res.followUpAnswer);
        }
      }
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Follow-up request failed.');
    } finally {
      setIsAskingFollowUp(false);
    }
  };

  const handleLoadSample = () => {
    setErrorMessage(null);
    const sample = buildSampleBrief(settings.platform, settings.spoilerLevel);
    const nextHistory = [sample, ...history.filter((b) => !b.id.startsWith('sample_'))].slice(
      0,
      14
    );
    setHistory(nextHistory);
    saveHistory(nextHistory);
    setActiveBriefId(sample.id);
    if (settings.handsFreeVoice) {
      voiceEngine.speak(sample.immediateAction);
    }
  };

  const hasAnyKey = serverKeyConfigured || settings.userApiKey.trim().length > 0;
  const supportsScreenCapture =
    typeof navigator !== 'undefined' && Boolean(navigator.mediaDevices?.getDisplayMedia);

  return (
    <div className="app-shell">
      {/* Minimal Uncluttered Header */}
      <header className="topbar">
        <div className="brand-lockup">
          <div className="brand-icon" aria-hidden="true">
            <Crosshair size={18} color="var(--coral)" strokeWidth={2.5} />
          </div>
          <div>
            <h1 className="brand-name">GTA 6 Co-Pilot</h1>
            <span className="brand-tagline">PS5 Trophies · Chapters · Tactical AI</span>
          </div>
        </div>

        <div className="topbar-controls">
          <button
            type="button"
            id="btn-toggle-voice"
            className={`icon-btn ${settings.handsFreeVoice ? 'active' : ''}`}
            onClick={() => {
              const next = !settings.handsFreeVoice;
              if (!next) voiceEngine.stop();
              updateSettings({ handsFreeVoice: next });
            }}
            title={
              settings.handsFreeVoice
                ? 'Hands-Free Voice ON'
                : 'Hands-Free Voice OFF'
            }
            aria-label="Toggle hands-free voice"
          >
            {settings.handsFreeVoice ? <Volume2 size={16} /> : <VolumeX size={16} />}
            <span className="btn-label">Voice</span>
          </button>

          <button
            type="button"
            id="btn-open-settings"
            className="icon-btn"
            onClick={() => setSettingsOpen(true)}
            aria-label="AI model and settings"
            title="AI Engine & API Key"
          >
            <Settings size={16} />
            <span className="btn-label">Settings</span>
          </button>
        </div>
      </header>

      {/* Clean 4-Tab Primary Navigation */}
      <nav className="primary-nav-wrap" aria-label="Main sections">
        <div className="primary-nav" role="tablist">
          <button
            type="button"
            role="tab"
            id="nav-copilot"
            aria-selected={activeTab === 'copilot'}
            className={`nav-tab ${activeTab === 'copilot' ? 'active' : ''}`}
            onClick={() => setActiveTab('copilot')}
          >
            <Crosshair size={15} />
            <span>Co-Pilot</span>
          </button>
          <button
            type="button"
            role="tab"
            id="nav-chapters"
            aria-selected={activeTab === 'chapters'}
            className={`nav-tab ${activeTab === 'chapters' ? 'active' : ''}`}
            onClick={() => setActiveTab('chapters')}
          >
            <BookMarked size={15} />
            <span>Chapters</span>
          </button>
          <button
            type="button"
            role="tab"
            id="nav-trophies"
            aria-selected={activeTab === 'trophies'}
            className={`nav-tab ${activeTab === 'trophies' ? 'active' : ''}`}
            onClick={() => setActiveTab('trophies')}
          >
            <Award size={15} />
            <span>Trophies</span>
          </button>
          <button
            type="button"
            role="tab"
            id="nav-daily"
            aria-selected={activeTab === 'daily'}
            className={`nav-tab ${activeTab === 'daily' ? 'active' : ''}`}
            onClick={() => setActiveTab('daily')}
          >
            <Flame size={15} />
            <span>Daily</span>
          </button>
        </div>
      </nav>

      {/* TAB 1: FOCUSED CO-PILOT (Capture / Ask + Tactical Brief) */}
      {activeTab === 'copilot' && (
        <main className="workspace">
          <section className="card card-ink">
            {statusChecked && !hasAnyKey && (
              <div className="alert setup">
                <span>
                  <strong>Setup:</strong> Add a free OpenRouter or Gemini key in Settings.
                </span>
                <button
                  type="button"
                  id="btn-setup-key"
                  className="btn btn-paper btn-sm"
                  onClick={() => setSettingsOpen(true)}
                >
                  Open Settings
                </button>
              </div>
            )}

            {/* Compact Platform & Spoiler Strip */}
            <div className="control-strip">
              <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                <span className="field-label">Platform</span>
                <div className="seg-group" role="group" aria-label="Gaming platform">
                  {(['PS5', 'Xbox', 'PC'] as Platform[]).map((p) => (
                    <button
                      key={p}
                      type="button"
                      className={`seg-option ${settings.platform === p ? 'active' : ''}`}
                      onClick={() => updateSettings({ platform: p })}
                    >
                      {p}
                    </button>
                  ))}
                </div>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                <span className="field-label">Spoiler Shield</span>
                <div className="seg-group" role="group" aria-label="Spoiler shield level">
                  {(
                    [
                      { id: 'nudge', label: 'Nudge', cls: 'shield-nudge' },
                      { id: 'walkthrough', label: 'Steps', cls: '' },
                      { id: 'gold', label: '100% Gold', cls: 'shield-gold' },
                    ] as Array<{ id: SpoilerLevel; label: string; cls: string }>
                  ).map((lvl) => (
                    <button
                      key={lvl.id}
                      type="button"
                      className={`seg-option ${
                        settings.spoilerLevel === lvl.id ? `active ${lvl.cls}` : ''
                      }`}
                      onClick={() => updateSettings({ spoilerLevel: lvl.id })}
                    >
                      {lvl.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <input
              ref={cameraInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              hidden
              onChange={(e) => {
                if (e.target.files) void handleIncomingFiles(e.target.files);
                e.target.value = '';
              }}
            />
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*,video/*"
              hidden
              onChange={(e) => {
                if (e.target.files) void handleIncomingFiles(e.target.files);
                e.target.value = '';
              }}
            />

            {frames.length === 0 ? (
              <div
                className={`capture-dropzone ${isDragging ? 'dragging' : ''}`}
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setIsDragging(false);
                  if (e.dataTransfer.files) void handleIncomingFiles(e.dataTransfer.files);
                }}
              >
                {isProcessingMedia ? (
                  <>
                    <Loader2 size={28} className="spinner" color="var(--coral)" />
                    <strong>Extracting keyframes…</strong>
                  </>
                ) : (
                  <>
                    <Film size={28} color="var(--ink-secondary)" strokeWidth={1.7} />
                    <div>
                      <strong style={{ fontSize: '0.98rem', display: 'block', marginBottom: 3 }}>
                        Snap your TV or drop a clip
                      </strong>
                      <span style={{ fontSize: '0.82rem', color: 'var(--ink-secondary)' }}>
                        Optional — or just ask a question below.
                      </span>
                    </div>

                    <div className="capture-actions">
                      <button
                        type="button"
                        id="btn-snap-tv"
                        className="btn btn-coral btn-sm"
                        onClick={() => cameraInputRef.current?.click()}
                      >
                        <Camera size={16} />
                        <span>Snap TV</span>
                      </button>

                      <button
                        type="button"
                        id="btn-upload-media"
                        className="btn btn-paper btn-sm"
                        onClick={() => fileInputRef.current?.click()}
                      >
                        <Upload size={16} />
                        <span>Photo / Video</span>
                      </button>

                      {supportsScreenCapture && (
                        <button
                          type="button"
                          id="btn-grab-screen"
                          className="btn btn-ghost btn-sm"
                          onClick={handleLiveScreenGrab}
                        >
                          <Monitor size={15} />
                          <span>Window</span>
                        </button>
                      )}
                    </div>
                  </>
                )}
              </div>
            ) : (
              <FrameAnnotator
                frames={frames}
                activeFrameIndex={activeFrameIndex}
                strokes={strokes}
                onSelectFrame={(idx) => {
                  setActiveFrameIndex(idx);
                  setStrokes([]);
                }}
                onChangeStrokes={setStrokes}
                onClearMedia={() => {
                  setFrames([]);
                  setStrokes([]);
                  setActiveFrameIndex(0);
                }}
              />
            )}

            <form onSubmit={handleAnalyzeForm} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ display: 'flex', gap: 8 }}>
                <input
                  id="input-question"
                  type="text"
                  className="text-input"
                  placeholder="Ask about a mission, trophy, or circled spot..."
                  value={question}
                  onChange={(e) => setQuestion(e.target.value)}
                />
                {supportsSpeechInput && (
                  <button
                    type="button"
                    id="btn-voice-input"
                    className={`icon-btn ${isListening ? 'active' : ''}`}
                    style={{ height: 44, width: 44, padding: 0 }}
                    onClick={handleToggleMic}
                    title={isListening ? 'Stop listening' : 'Speak question'}
                    aria-label="Speak your question"
                  >
                    {isListening ? <MicOff size={18} /> : <Mic size={18} />}
                  </button>
                )}
              </div>

              <div className="chip-row">
                {QUICK_PROMPTS.map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    className="prompt-chip"
                    onClick={() => setQuestion(chip)}
                  >
                    {chip}
                  </button>
                ))}
              </div>

              {errorMessage && (
                <div className="alert error" role="alert">
                  {errorMessage}
                </div>
              )}

              <button
                type="submit"
                id="btn-analyze"
                className="btn btn-coral btn-block"
                disabled={(frames.length === 0 && !question.trim()) || isAnalyzing || isProcessingMedia}
              >
                {isAnalyzing ? (
                  <>
                    <Loader2 size={18} className="spinner" />
                    <span>Thinking…</span>
                  </>
                ) : (
                  <>
                    <Sparkles size={18} />
                    <span>
                      {frames.length > 1
                        ? `Analyze ${frames.length} Keyframes`
                        : frames.length === 1 && strokes.length > 0
                          ? 'Analyze Circled Spot'
                          : frames.length === 1
                            ? 'Get Mission Tactics'
                            : 'Ask Co-Pilot'}
                    </span>
                  </>
                )}
              </button>
            </form>
          </section>

          {/* Right Column: Tactical Brief + Compact Mission Log */}
          <section style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div className="card">
              {activeBrief ? (
                <TacticalBriefCard
                  key={activeBrief.id}
                  brief={activeBrief}
                  isAskingFollowUp={isAskingFollowUp}
                  canAskFollowUp={!activeBrief.id.startsWith('sample_')}
                  onAskFollowUp={handleAskFollowUp}
                />
              ) : (
                <div className="empty-brief">
                  <Crosshair size={34} color="var(--teal)" strokeWidth={1.6} />
                  <div>
                    <h2 className="section-heading">Ready on Second Screen</h2>
                    <p
                      style={{
                        color: 'var(--ink-secondary)',
                        fontSize: '0.88rem',
                        lineHeight: 1.55,
                        maxWidth: '36ch',
                        marginTop: 6,
                      }}
                    >
                      Snap your TV, ask a question, or tap any item in <strong>Chapters</strong> or{' '}
                      <strong>PS5 Trophies</strong> for instant spoiler-safe help.
                    </p>
                  </div>
                  <button
                    type="button"
                    id="btn-preview-sample"
                    className="btn btn-paper btn-sm"
                    onClick={handleLoadSample}
                  >
                    <Sparkles size={15} />
                    <span>Preview Sample Brief</span>
                  </button>
                </div>
              )}
            </div>

            {history.length > 0 && (
              <div className="card">
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <span className="field-label" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    <Clock size={13} />
                    Saved Log ({history.length})
                  </span>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => {
                      const pinnedOnly = history.filter((h) => h.pinned);
                      setHistory(pinnedOnly);
                      saveHistory(pinnedOnly);
                      setActiveBriefId(pinnedOnly[0]?.id ?? null);
                    }}
                  >
                    Clear Unpinned
                  </button>
                </div>
                <div className="history-strip">
                  {[...history]
                    .sort((a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)))
                    .map((item) => (
                      <div
                        key={item.id}
                        className={`history-row ${item.id === activeBriefId ? 'active' : ''}`}
                        onClick={() => setActiveBriefId(item.id)}
                        role="button"
                        tabIndex={0}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') setActiveBriefId(item.id);
                        }}
                        style={{ cursor: 'pointer' }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0, flex: 1 }}>
                          {item.thumbnailDataUrl && (
                            <img src={item.thumbnailDataUrl} alt="" className="history-thumb" />
                          )}
                          <div style={{ minWidth: 0 }}>
                            <div
                              style={{
                                fontWeight: 700,
                                fontSize: '0.86rem',
                                whiteSpace: 'nowrap',
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                              }}
                            >
                              {item.missionTitle}
                            </div>
                            <div
                              style={{
                                fontSize: '0.75rem',
                                color: 'var(--ink-secondary)',
                                whiteSpace: 'nowrap',
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                              }}
                            >
                              {item.userQuestion}
                            </div>
                          </div>
                        </div>
                        <button
                          type="button"
                          className="intel-mini-btn"
                          style={
                            item.pinned
                              ? { background: 'var(--coral-soft)', color: 'var(--coral)', borderColor: 'var(--coral)' }
                              : undefined
                          }
                          onClick={(e) => {
                            e.stopPropagation();
                            handleTogglePin(item.id);
                          }}
                          title={item.pinned ? 'Unpin' : 'Pin'}
                          aria-label={item.pinned ? 'Unpin brief' : 'Pin brief'}
                        >
                          <Pin size={12} />
                        </button>
                      </div>
                    ))}
                </div>
              </div>
            )}
          </section>
        </main>
      )}

      {/* TAB 2: CHAPTERS & MISSABLES GUARDIAN */}
      {activeTab === 'chapters' && (
        <main className="tab-main">
          <ChaptersView onAskCopilot={handleAskFromGuide} />
        </main>
      )}

      {/* TAB 3: PS5 TROPHIES & PLATINUM ROADMAP */}
      {activeTab === 'trophies' && (
        <main className="tab-main">
          <TrophiesView onAskCopilot={handleAskFromGuide} />
        </main>
      )}

      {/* TAB 4: DAILY VICE DROP & SQUAD DARES / CONTROLS */}
      {activeTab === 'daily' && (
        <main className="tab-main">
          <div className="single-column-wrap">
            <LatestTipsBanner platform={settings.platform} />
            <ViceToolkitCard platform={settings.platform} />
          </div>
        </main>
      )}

      {settingsOpen && (
        <SettingsModal
          settings={settings}
          serverKeyConfigured={serverKeyConfigured}
          serverProviders={serverProviders}
          onUpdate={updateSettings}
          onClose={() => setSettingsOpen(false)}
        />
      )}
    </div>
  );
}

export default App;
