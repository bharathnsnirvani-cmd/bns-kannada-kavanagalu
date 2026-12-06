const LIVE_VOICE_MODEL = 'gemini-4-live';
const LIVE_VOICE_WS_PATH = '/api/live-voice';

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

  // Vercel Serverless Functions do not support persistent inbound WebSocket upgrades.
  return res.status(200).json({
    success: true,
    available: false,
    model: LIVE_VOICE_MODEL,
    transport: 'websocket',
    path: LIVE_VOICE_WS_PATH,
    reason:
      'Real-time Live Voice WebSockets are not supported on Vercel Serverless Functions. Deploy server.ts on a WebSocket-capable Node.js host (such as Cloud Run, Render, or Railway) and configure VITE_LIVE_VOICE_WS_URL in Vercel, or use BhavaSpandana text chat and voice dictation.',
  });
}
