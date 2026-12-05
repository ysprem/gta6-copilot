import { Eraser, RotateCcw, Trash2 } from 'lucide-react';
import { useRef, useState } from 'react';
import type { AnnotationStroke, CapturedFrame } from '../types/copilot';

interface FrameAnnotatorProps {
  frames: CapturedFrame[];
  activeFrameIndex: number;
  strokes: AnnotationStroke[];
  onSelectFrame: (index: number) => void;
  onChangeStrokes: (next: AnnotationStroke[]) => void;
  onClearMedia: () => void;
}

export function FrameAnnotator({
  frames,
  activeFrameIndex,
  strokes,
  onSelectFrame,
  onChangeStrokes,
  onClearMedia,
}: FrameAnnotatorProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [draftPoints, setDraftPoints] = useState<Array<{ x: number; y: number }>>([]);
  const drawingRef = useRef(false);

  const activeFrame = frames[activeFrameIndex] ?? frames[0];
  if (!activeFrame) return null;

  const getNormPoint = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: Math.min(0.995, Math.max(0.005, (e.clientX - rect.left) / rect.width)),
      y: Math.min(0.995, Math.max(0.005, (e.clientY - rect.top) / rect.height)),
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    drawingRef.current = true;
    setDraftPoints([getNormPoint(e)]);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!drawingRef.current) return;
    e.preventDefault();
    const pt = getNormPoint(e);
    setDraftPoints((prev) => {
      const last = prev[prev.length - 1];
      if (last && Math.hypot(pt.x - last.x, pt.y - last.y) < 0.006) return prev;
      return [...prev, pt];
    });
  };

  const handlePointerUp = () => {
    if (!drawingRef.current) return;
    drawingRef.current = false;
    if (draftPoints.length >= 2) {
      onChangeStrokes([
        ...strokes,
        { id: `ann_${Date.now()}`, points: draftPoints },
      ]);
    }
    setDraftPoints([]);
  };

  const toPolyline = (pts: Array<{ x: number; y: number }>) =>
    pts.map((p) => `${(p.x * 100).toFixed(2)},${(p.y * 100).toFixed(2)}`).join(' ');

  return (
    <div className="annotator-shell">
      <div
        ref={containerRef}
        id="annotator-frame"
        className="annotator-frame"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
      >
        <img
          src={activeFrame.dataUrl}
          alt="Captured GTA 6 gameplay frame"
          className="annotator-img"
        />
        <svg
          className="annotator-svg"
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          {strokes.map((stk) => (
            <g key={stk.id}>
              <polyline
                points={toPolyline(stk.points)}
                fill="none"
                stroke="rgba(255,255,255,0.9)"
                strokeWidth="1.7"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <polyline
                points={toPolyline(stk.points)}
                fill="none"
                stroke="#FF3B22"
                strokeWidth="1.05"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </g>
          ))}
          {draftPoints.length >= 2 && (
            <polyline
              points={toPolyline(draftPoints)}
              fill="none"
              stroke="#FF3B22"
              strokeWidth="1.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}
        </svg>
      </div>

      <div className="annotator-bar">
        <span>
          <strong>Circle anything on screen</strong> to ask about a specific icon, door, or route.
        </span>
        <div style={{ display: 'flex', gap: 6 }}>
          {strokes.length > 0 && (
            <>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => onChangeStrokes(strokes.slice(0, -1))}
                title="Undo last circle"
              >
                <RotateCcw size={14} />
                <span>Undo</span>
              </button>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => onChangeStrokes([])}
                title="Clear circles"
              >
                <Eraser size={14} />
                <span>Clear</span>
              </button>
            </>
          )}
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={onClearMedia}
            title="Remove media"
          >
            <Trash2 size={14} />
            <span>Replace</span>
          </button>
        </div>
      </div>

      {frames.length > 1 && (
        <div>
          <span className="field-label" style={{ display: 'block', marginBottom: 6 }}>
            Video Keyframes ({frames.length} sent to Gemini · tap one to circle)
          </span>
          <div className="filmstrip">
            {frames.map((frm, idx) => (
              <button
                key={frm.id}
                type="button"
                className={`filmstrip-thumb ${idx === activeFrameIndex ? 'selected' : ''}`}
                onClick={() => onSelectFrame(idx)}
                title={`Select frame at ${frm.timestampLabel ?? idx + 1}`}
              >
                <img src={frm.dataUrl} alt={`Keyframe ${idx + 1}`} />
                {frm.timestampLabel && (
                  <span className="filmstrip-time">{frm.timestampLabel}</span>
                )}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
