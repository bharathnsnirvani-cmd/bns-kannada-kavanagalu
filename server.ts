import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  GeminiChatError,
  generateBhavaSpandanaReply,
  isGeminiApiKeyConfigured,
  resolvePrimaryGeminiModel,
  type ChatHistoryTurn,
} from './server/geminiChat.ts';
import {
  LIVE_VOICE_MODEL,
  LIVE_VOICE_WS_PATH,
  attachLiveVoiceWebSocket,
} from './server/liveVoice.ts';
import { resolvePublishedCatalog } from './server/poemCatalog.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PRODUCTION = process.env.NODE_ENV === 'production';

const MAX_MESSAGE_LENGTH = 1200;
const MAX_HISTORY_TURNS = 12;
const MAX_HISTORY_ITEM_LENGTH = 2000;
const SAFE_SLUG_PATTERN = /^[a-zA-Z0-9_-]{1,120}$/;

// In-memory sliding-window rate limiter per client IP
const RATE_LIMIT_MINUTE_MAX = 20;
const RATE_LIMIT_HOUR_MAX = 120;
const rateLimitBuckets = new Map<string, number[]>();

function checkRateLimit(clientKey: string): { allowed: boolean; retryAfterSec?: number } {
  const now = Date.now();
  const oneHourAgo = now - 60 * 60 * 1000;
  const oneMinuteAgo = now - 60 * 1000;

  const timestamps = (rateLimitBuckets.get(clientKey) || []).filter((ts) => ts > oneHourAgo);

  if (timestamps.length >= RATE_LIMIT_HOUR_MAX) {
    const oldest = timestamps[0] || now;
    const retryAfterSec = Math.max(1, Math.ceil((oldest + 60 * 60 * 1000 - now) / 1000));
    rateLimitBuckets.set(clientKey, timestamps);
    return { allowed: false, retryAfterSec };
  }

  const lastMinute = timestamps.filter((ts) => ts > oneMinuteAgo);
  if (lastMinute.length >= RATE_LIMIT_MINUTE_MAX) {
    const oldestInMin = lastMinute[0] || now;
    const retryAfterSec = Math.max(1, Math.ceil((oldestInMin + 60 * 1000 - now) / 1000));
    rateLimitBuckets.set(clientKey, timestamps);
    return { allowed: false, retryAfterSec };
  }

  timestamps.push(now);
  rateLimitBuckets.set(clientKey, timestamps);

  // Periodic cleanup to keep memory bounded
  if (rateLimitBuckets.size > 2000) {
    for (const [key, list] of rateLimitBuckets.entries()) {
      const fresh = list.filter((ts) => ts > oneHourAgo);
      if (fresh.length === 0) rateLimitBuckets.delete(key);
      else rateLimitBuckets.set(key, fresh);
    }
  }

  return { allowed: true };
}

function getClientIp(req: express.Request): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) {
    return forwarded.split(',')[0].trim();
  }
  return req.socket.remoteAddress || 'unknown';
}

function validateHistory(rawHistory: unknown): ChatHistoryTurn[] {
  if (!Array.isArray(rawHistory)) return [];
  const valid: ChatHistoryTurn[] = [];

  for (const item of rawHistory.slice(-MAX_HISTORY_TURNS)) {
    if (!item || typeof item !== 'object') continue;
    const record = item as Record<string, unknown>;
    const role = record.role === 'assistant' ? 'assistant' : record.role === 'user' ? 'user' : null;
    if (!role || typeof record.text !== 'string') continue;
    const text = record.text.trim().slice(0, MAX_HISTORY_ITEM_LENGTH);
    if (!text) continue;
    valid.push({ role, text });
  }

  return valid;
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  // Baseline security headers
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  app.use(express.json({ limit: '150kb' }));

  app.get('/api/chat/health', (_req, res) => {
    res.json({
      success: true,
      ok: true,
      configured: isGeminiApiKeyConfigured(),
      model: resolvePrimaryGeminiModel(),
      liveVoiceAvailable: isGeminiApiKeyConfigured(),
      liveVoiceModel: LIVE_VOICE_MODEL,
    });
  });

  app.get('/api/live-voice/health', (_req, res) => {
    res.json({
      success: true,
      available: isGeminiApiKeyConfigured(),
      model: LIVE_VOICE_MODEL,
      transport: 'websocket',
      path: LIVE_VOICE_WS_PATH,
    });
  });

  app.post('/api/chat', async (req, res) => {
    const clientIp = getClientIp(req);
    const rateCheck = checkRateLimit(clientIp);
    if (!rateCheck.allowed) {
      res.setHeader('Retry-After', String(rateCheck.retryAfterSec || 60));
      res.status(429).json({
        success: false,
        error: 'Too many messages sent in a short time. Please pause briefly and try again.',
        code: 'RATE_LIMITED',
      });
      return;
    }

    const body = req.body as Record<string, unknown> | undefined;
    if (!body || typeof body !== 'object') {
      res.status(400).json({
        success: false,
        error: 'Invalid request payload.',
        code: 'BAD_REQUEST',
      });
      return;
    }

    const rawMessage = typeof body.message === 'string' ? body.message.trim() : '';
    if (!rawMessage) {
      res.status(400).json({
        success: false,
        error: 'Please write or speak a message before sending.',
        code: 'EMPTY_MESSAGE',
      });
      return;
    }

    if (rawMessage.length > MAX_MESSAGE_LENGTH) {
      res.status(400).json({
        success: false,
        error: `Message is too long. Please keep it within ${MAX_MESSAGE_LENGTH} characters.`,
        code: 'MESSAGE_TOO_LONG',
      });
      return;
    }

    const history = validateHistory(body.history);
    const activePoemSlug =
      typeof body.activePoemSlug === 'string' && SAFE_SLUG_PATTERN.test(body.activePoemSlug.trim())
        ? body.activePoemSlug.trim()
        : undefined;

    try {
      const catalog = await resolvePublishedCatalog(body.publishedPoems, body.categories);
      const result = await generateBhavaSpandanaReply({
        message: rawMessage,
        history,
        poems: catalog.poems,
        categories: catalog.categories,
        activePoemSlug,
      });

      if (!result.reply || !result.reply.trim()) {
        res.status(502).json({
          success: false,
          error: 'BhavaSpandana could not compose a reply right now. Please try again.',
          code: 'EMPTY_RESPONSE',
        });
        return;
      }

      res.json({
        success: true,
        reply: result.reply,
        recommendedPoems: result.recommendedPoems,
        modelUsed: result.modelUsed,
        catalogCount: catalog.poems.length,
      });
    } catch (err) {
      if (err instanceof GeminiChatError) {
        res.status(err.status).json({
          success: false,
          error: err.message,
          code: err.code,
        });
        return;
      }

      console.error('[BhavaSpandana /api/chat] Unexpected error:', err instanceof Error ? err.message : err);
      res.status(500).json({
        success: false,
        error: 'BhavaSpandana could not respond right now. Please try again.',
        code: 'INTERNAL_ERROR',
      });
    }
  });

  // Return clean 404 JSON for any unknown /api route
  app.use('/api', (_req, res) => {
    res.status(404).json({
      success: false,
      error: 'API endpoint not found.',
      code: 'NOT_FOUND',
    });
  });

  if (!IS_PRODUCTION) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(
      express.static(distDir, {
        maxAge: '1y',
        setHeaders(res, filePath) {
          if (filePath.endsWith('index.html')) {
            res.setHeader('Cache-Control', 'no-cache');
          }
        },
      })
    );

    app.get('*', (_req, res) => {
      const indexFile = path.resolve(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.setHeader('Cache-Control', 'no-cache');
        res.sendFile(indexFile);
      } else {
        res.status(503).send('Application build not found. Run npm run build first.');
      }
    });
  }

  const httpServer = http.createServer(app);
  attachLiveVoiceWebSocket(httpServer);

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(
      `[BNS Kannada Kavanagalu] Server listening on http://0.0.0.0:${PORT} (${
        IS_PRODUCTION ? 'production' : 'development'
      }) — Live Voice WS ready at ${LIVE_VOICE_WS_PATH}`
    );
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
