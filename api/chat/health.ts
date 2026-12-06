import { isGeminiApiKeyConfigured, resolvePrimaryGeminiModel } from '../../server/geminiChat.ts';

const LIVE_VOICE_MODEL = 'gemini-4-live';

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

  const externalWsUrl = (process.env.VITE_LIVE_VOICE_WS_URL || '').trim();
  const hasExternalVoiceRelay = /^wss?:\/\//i.test(externalWsUrl);

  return res.status(200).json({
    success: true,
    ok: true,
    configured: isGeminiApiKeyConfigured(),
    model: resolvePrimaryGeminiModel(),
    liveVoiceAvailable: hasExternalVoiceRelay,
    liveVoiceModel: LIVE_VOICE_MODEL,
  });
}
