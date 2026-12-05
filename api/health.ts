interface ApiRequest {
  method?: string;
}

interface ApiResponse {
  status: (code: number) => ApiResponse;
  json: (data: unknown) => void;
  setHeader: (name: string, value: string) => void;
}

export default function handler(_req: ApiRequest, res: ApiResponse) {
  res.setHeader('Cache-Control', 'no-store');
  const openrouter = Boolean(process.env.OPENROUTER_API_KEY?.trim());
  const gemini = Boolean(process.env.GEMINI_API_KEY?.trim());

  res.status(200).json({
    ok: true,
    serverKeyConfigured: openrouter || gemini,
    providers: { openrouter, gemini },
    defaultModel: openrouter ? 'openrouter/free' : 'gemini-4-hydrogen',
  });
}
