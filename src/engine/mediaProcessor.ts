import type { AnnotationStroke, CapturedFrame } from '../types/copilot';

const MAX_DIMENSION = 1080;
const JPEG_QUALITY = 0.82;

function makeId(prefix: string): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 9)}`;
}

function formatSeconds(sec: number): string {
  const s = Math.max(0, Math.round(sec));
  const mins = Math.floor(s / 60);
  const rem = s % 60;
  return `${mins}:${rem.toString().padStart(2, '0')}`;
}

export function stripDataUrlPrefix(dataUrl: string): string {
  const idx = dataUrl.indexOf(',');
  return idx >= 0 ? dataUrl.slice(idx + 1) : dataUrl;
}

/**
 * Compresses an image File/Blob to a crisp max-1080px JPEG data URL so mobile
 * TV photos (often 4–8 MB) stay tiny (~140 KB) and fast to analyze.
 */
export async function processImageFile(file: Blob): Promise<CapturedFrame> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not decode this image file.'));
      el.src = objectUrl;
    });

    const scale = Math.min(1, MAX_DIMENSION / Math.max(img.naturalWidth, img.naturalHeight));
    const width = Math.max(1, Math.round(img.naturalWidth * scale));
    const height = Math.max(1, Math.round(img.naturalHeight * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D context unavailable.');
    ctx.drawImage(img, 0, 0, width, height);

    return {
      id: makeId('frm'),
      dataUrl: canvas.toDataURL('image/jpeg', JPEG_QUALITY),
      width,
      height,
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

/**
 * Extracts up to 5 evenly spaced keyframes from a gameplay video clip client-side
 * so even a 40 MB console capture uploads cleanly in ~450 KB.
 */
export async function extractVideoKeyframes(
  file: Blob,
  frameCount = 5
): Promise<CapturedFrame[]> {
  const objectUrl = URL.createObjectURL(file);
  const video = document.createElement('video');
  video.muted = true;
  video.playsInline = true;
  video.preload = 'auto';
  video.src = objectUrl;

  try {
    await new Promise<void>((resolve, reject) => {
      video.onloadedmetadata = () => resolve();
      video.onerror = () =>
        reject(new Error('Could not read this video format. Try MP4, MOV, or WebM.'));
    });

    const duration = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 1;
    const count = duration < 2 ? 2 : Math.min(frameCount, 5);
    const scale = Math.min(1, 960 / Math.max(video.videoWidth || 960, video.videoHeight || 540));
    const width = Math.max(1, Math.round((video.videoWidth || 960) * scale));
    const height = Math.max(1, Math.round((video.videoHeight || 540) * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D context unavailable.');

    const frames: CapturedFrame[] = [];
    for (let i = 0; i < count; i++) {
      const frac = count === 1 ? 0.5 : 0.08 + (0.84 * i) / (count - 1);
      const targetTime = Math.min(Math.max(0.05, duration * frac), Math.max(0.05, duration - 0.05));

      await new Promise<void>((resolve) => {
        const onSeeked = () => {
          video.removeEventListener('seeked', onSeeked);
          resolve();
        };
        video.addEventListener('seeked', onSeeked);
        video.currentTime = targetTime;
      });

      ctx.drawImage(video, 0, 0, width, height);
      frames.push({
        id: makeId('vfr'),
        dataUrl: canvas.toDataURL('image/jpeg', 0.78),
        timestampLabel: formatSeconds(targetTime),
        width,
        height,
      });
    }

    return frames;
  } finally {
    video.pause();
    video.removeAttribute('src');
    video.load();
    URL.revokeObjectURL(objectUrl);
  }
}

/**
 * Grabs a single frame from a desktop window or Remote Play / Xbox Cloud screen share.
 */
export async function captureLiveScreenFrame(): Promise<CapturedFrame> {
  if (!navigator.mediaDevices?.getDisplayMedia) {
    throw new Error('Screen capture is not supported in this browser.');
  }

  const stream = await navigator.mediaDevices.getDisplayMedia({
    video: { frameRate: { ideal: 15, max: 30 } },
    audio: false,
  });

  const video = document.createElement('video');
  video.muted = true;
  video.playsInline = true;
  video.srcObject = stream;

  try {
    await new Promise<void>((resolve) => {
      video.onloadedmetadata = () => {
        void video.play().then(() => resolve());
      };
    });
    // Wait one paint frame so the video frame is populated
    await new Promise((r) => window.setTimeout(r, 140));

    const scale = Math.min(1, MAX_DIMENSION / Math.max(video.videoWidth || 1280, video.videoHeight || 720));
    const width = Math.max(1, Math.round((video.videoWidth || 1280) * scale));
    const height = Math.max(1, Math.round((video.videoHeight || 720) * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas unavailable.');
    ctx.drawImage(video, 0, 0, width, height);

    return {
      id: makeId('scr'),
      dataUrl: canvas.toDataURL('image/jpeg', JPEG_QUALITY),
      width,
      height,
    };
  } finally {
    stream.getTracks().forEach((t) => t.stop());
  }
}

/**
 * Composites user-drawn coral circles/arrows directly onto the frame JPEG
 * so Gemini visually sees the exact spot the player circled.
 */
export async function compositeAnnotatedFrame(
  frame: CapturedFrame,
  strokes: AnnotationStroke[]
): Promise<string> {
  if (strokes.length === 0) return frame.dataUrl;

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Failed to load frame for annotation.'));
    el.src = frame.dataUrl;
  });

  const canvas = document.createElement('canvas');
  canvas.width = img.naturalWidth;
  canvas.height = img.naturalHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) return frame.dataUrl;

  ctx.drawImage(img, 0, 0);

  const lineW = Math.max(4, Math.round(canvas.width * 0.008));
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  for (const stroke of strokes) {
    if (stroke.points.length < 2) continue;

    // White halo for contrast over dark game shadows
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
    ctx.lineWidth = lineW + 4;
    ctx.beginPath();
    ctx.moveTo(stroke.points[0].x * canvas.width, stroke.points[0].y * canvas.height);
    for (let i = 1; i < stroke.points.length; i++) {
      ctx.lineTo(stroke.points[i].x * canvas.width, stroke.points[i].y * canvas.height);
    }
    ctx.stroke();

    // Bright Vice Coral inner stroke
    ctx.strokeStyle = '#FF3B22';
    ctx.lineWidth = lineW;
    ctx.stroke();
  }

  return canvas.toDataURL('image/jpeg', JPEG_QUALITY);
}

/** Creates a compact 240px thumbnail for localStorage mission history */
export async function makeSmallThumbnail(dataUrl: string): Promise<string> {
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('thumb fail'));
      el.src = dataUrl;
    });
    const scale = Math.min(1, 240 / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
    const ctx = canvas.getContext('2d');
    if (!ctx) return '';
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/jpeg', 0.65);
  } catch {
    return '';
  }
}
