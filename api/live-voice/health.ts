import { isGeminiApiKeyConfigured } from '../../server/geminiChat.ts';

const LIVE_VOICE_MODEL = 'gemini-4-live';
const LIVE_VOICE_WS_PATH = '/api/live-voice';
const HOBBY_MAX_DURATION_SECONDS = 300;

interface VercelRequestLike {
  method?: string;
}

interface VercelResponseLike {
  setHeader(name: string, value: string): void;
  status(code: number): VercelResponseLike;
  json(body: unknown): void;
}

export default function handler(req: VercelRequestLike, res: VercelResponseLike) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cache-Control', 'no-store');

  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({
      success: false,
      error: 'Method not allowed.',
      code: 'METHOD_NOT_ALLOWED',
    });
  }

  const configured = isGeminiApiKeyConfigured();

  return res.status(200).json({
    success: true,
    available: configured,
    model: LIVE_VOICE_MODEL,
    transport: 'websocket',
    path: LIVE_VOICE_WS_PATH,
    fluidComputeRequired: true,
    maxDurationSeconds: HOBBY_MAX_DURATION_SECONDS,
    ...(configured
      ? {}
      : {
          reason:
            'Live Voice Mode is not configured because GEMINI_API_KEY is missing on the server.',
        }),
  });
}
