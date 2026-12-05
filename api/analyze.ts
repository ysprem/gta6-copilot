import {
  buildAnalyzeUserPrompt,
  buildSystemPrompt,
  extractJsonFromModelText,
  normalizeBriefPayload,
} from '../src/engine/promptBuilder';
import type {
  AnalyzeApiResponse,
  AnalyzeRequestPayload,
  GeminiModelId,
  GroundingSource,
} from '../src/types/copilot';

interface ApiRequest {
  method?: string;
  body?: unknown;
}

interface ApiResponse {
  status: (code: number) => ApiResponse;
  json: (data: unknown) => void;
  setHeader: (name: string, value: string) => void;
}

const FALLBACK_CHAIN: Record<GeminiModelId, GeminiModelId[]> = {
  'gemini-4-hydrogen': ['gemini-4-hydrogen', 'gemini-3.8-flash', 'gemini-3.5-flash-lite'],
  'gemini-3.8-flash': ['gemini-3.8-flash', 'gemini-4-hydrogen', 'gemini-3.5-flash-lite'],
  'gemini-3.5-flash-lite': ['gemini-3.5-flash-lite', 'gemini-3.8-flash'],
};

interface GeminiRawResponse {
  candidates?: Array<{
    content?: { parts?: Array<{ text?: string }> };
    groundingMetadata?: {
      groundingChunks?: Array<{ web?: { title?: string; uri?: string } }>;
    };
  }>;
  error?: { message?: string };
}

export default async function handler(req: ApiRequest, res: ApiResponse) {
  res.setHeader('Cache-Control', 'no-store');

  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    res.status(503).json({
      error:
        'Server GEMINI_API_KEY is not set yet. Add it in Vercel Project Settings → Environment Variables, or paste a free Google AI Studio key in the app Settings drawer.',
    });
    return;
  }

  const payload = (
    typeof req.body === 'string' ? JSON.parse(req.body) : req.body
  ) as AnalyzeRequestPayload;

  if (!payload || !Array.isArray(payload.framesBase64) || payload.framesBase64.length === 0) {
    res.status(400).json({ error: 'At least one screenshot or video keyframe is required.' });
    return;
  }

  if (payload.framesBase64.length > 6) {
    res.status(400).json({ error: 'Maximum 6 keyframes per request.' });
    return;
  }

  const requestedModel: GeminiModelId = payload.model || 'gemini-4-hydrogen';
  const models = FALLBACK_CHAIN[requestedModel] ?? ['gemini-4-hydrogen', 'gemini-3.8-flash'];
  const systemInstruction = buildSystemPrompt(payload.platform || 'PS5', payload.spoilerLevel || 'walkthrough');
  const userText = buildAnalyzeUserPrompt(payload);

  const imageParts = payload.framesBase64.map((b64) => ({
    inline_data: { mime_type: 'image/jpeg', data: b64 },
  }));

  let lastError = 'Gemini API request failed.';

  for (const modelId of models) {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      modelId
    )}:generateContent?key=${encodeURIComponent(apiKey)}`;

    const body: Record<string, unknown> = {
      system_instruction: { parts: [{ text: systemInstruction }] },
      contents: [
        {
          role: 'user',
          parts: [...imageParts, { text: userText }],
        },
      ],
      generationConfig: {
        temperature: 0.35,
        maxOutputTokens: payload.followUpContext ? 512 : 1200,
      },
    };

    if (payload.enableSearchGrounding) {
      body.tools = [{ google_search: {} }];
    }

    try {
      const upstream = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });

      const data = (await upstream.json().catch(() => ({}))) as GeminiRawResponse;

      if (!upstream.ok) {
        lastError = data.error?.message || `HTTP ${upstream.status} from ${modelId}`;
        if (upstream.status === 429 || upstream.status === 503 || upstream.status === 404) {
          continue;
        }
        res.status(upstream.status).json({ error: lastError });
        return;
      }

      const candidate = data.candidates?.[0];
      const text =
        candidate?.content?.parts
          ?.map((p) => p.text ?? '')
          .join('')
          .trim() ?? '';

      if (!text) {
        lastError = `Empty response from ${modelId}`;
        continue;
      }

      const sources: GroundingSource[] = (
        candidate?.groundingMetadata?.groundingChunks ?? []
      )
        .map((c) => c.web)
        .filter((w): w is { title: string; uri: string } => Boolean(w?.uri))
        .map((w) => ({ title: w.title || w.uri, uri: w.uri }))
        .slice(0, 5);

      if (payload.followUpContext) {
        const out: AnalyzeApiResponse = {
          followUpAnswer: text,
          modelUsed: modelId,
          sources: sources.length > 0 ? sources : undefined,
        };
        res.status(200).json(out);
        return;
      }

      const parsed = extractJsonFromModelText(text);
      const brief = normalizeBriefPayload(parsed, {
        platform: payload.platform || 'PS5',
        spoilerLevel: payload.spoilerLevel || 'walkthrough',
        modelUsed: modelId,
        userQuestion: payload.question || '',
      });

      const out: AnalyzeApiResponse = {
        brief: { ...brief, sources: sources.length > 0 ? sources : undefined },
        modelUsed: modelId,
        sources: sources.length > 0 ? sources : undefined,
      };
      res.status(200).json(out);
      return;
    } catch (err) {
      lastError = err instanceof Error ? err.message : 'Network error reaching Gemini.';
    }
  }

  res.status(502).json({ error: lastError });
}
