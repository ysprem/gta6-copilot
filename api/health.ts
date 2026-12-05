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
  res.status(200).json({
    ok: true,
    serverKeyConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
    defaultModel: 'gemini-4-hydrogen',
  });
}
