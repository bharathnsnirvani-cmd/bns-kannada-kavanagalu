import {
  GeminiChatError,
  generateBhavaSpandanaReply,
  type ChatHistoryTurn,
} from '../server/geminiChat.ts';
import { resolvePublishedCatalog } from '../server/poemCatalog.ts';

interface VercelRequestLike {
  method?: string;
  headers: Record<string, string | string[] | undefined>;
  body?: unknown;
  socket?: { remoteAddress?: string };
}

interface VercelResponseLike {
  setHeader(name: string, value: string): void;
  status(code: number): VercelResponseLike;
  json(body: unknown): void;
}

const MAX_MESSAGE_LENGTH = 1200;
const MAX_HISTORY_TURNS = 12;
const MAX_HISTORY_ITEM_LENGTH = 2000;
const SAFE_SLUG_PATTERN = /^[a-zA-Z0-9_-]{1,120}$/;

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

  if (rateLimitBuckets.size > 1000) {
    for (const [key, list] of rateLimitBuckets.entries()) {
      const fresh = list.filter((ts) => ts > oneHourAgo);
      if (fresh.length === 0) rateLimitBuckets.delete(key);
      else rateLimitBuckets.set(key, fresh);
    }
  }

  return { allowed: true };
}

function getClientIp(req: VercelRequestLike): string {
  const forwarded = req.headers['x-forwarded-for'];
  const headerVal = Array.isArray(forwarded) ? forwarded[0] : forwarded;
  if (typeof headerVal === 'string' && headerVal.trim()) {
    return headerVal.split(',')[0].trim();
  }
  return req.socket?.remoteAddress || 'unknown';
}

function validateHistory(rawHistory: unknown): ChatHistoryTurn[] {
  if (!Array.isArray(rawHistory)) return [];
  const valid: ChatHistoryTurn[] = [];

  for (const item of rawHistory.slice(-MAX_HISTORY_TURNS)) {
    if (!item || typeof item !== 'object') continue;
    const record = item as Record<string, unknown>;
    // Accept both 'assistant' (BhavaSpandana format) and 'model' (legacy format)
    const role =
      record.role === 'assistant' || record.role === 'model'
        ? 'assistant'
        : record.role === 'user'
        ? 'user'
        : null;
    if (!role || typeof record.text !== 'string') continue;
    const text = record.text.trim().slice(0, MAX_HISTORY_ITEM_LENGTH);
    if (!text) continue;
    valid.push({ role, text });
  }

  return valid;
}

function parseRequestBody(rawBody: unknown): Record<string, unknown> | null {
  if (rawBody && typeof rawBody === 'object' && !Array.isArray(rawBody)) {
    return rawBody as Record<string, unknown>;
  }
  if (typeof rawBody === 'string' && rawBody.trim().length > 0) {
    try {
      const parsed = JSON.parse(rawBody);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        return parsed as Record<string, unknown>;
      }
    } catch {
      return null;
    }
  }
  return null;
}

export default async function handler(req: VercelRequestLike, res: VercelResponseLike) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Cache-Control', 'no-store');

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({
      success: false,
      error: 'Method not allowed.',
      code: 'METHOD_NOT_ALLOWED',
    });
  }

  const clientIp = getClientIp(req);
  const rateCheck = checkRateLimit(clientIp);
  if (!rateCheck.allowed) {
    res.setHeader('Retry-After', String(rateCheck.retryAfterSec || 60));
    return res.status(429).json({
      success: false,
      error: 'Too many messages sent in a short time. Please pause briefly and try again.',
      code: 'RATE_LIMITED',
    });
  }

  const body = parseRequestBody(req.body);
  if (!body) {
    return res.status(400).json({
      success: false,
      error: 'Invalid request payload.',
      code: 'BAD_REQUEST',
    });
  }

  const rawMessage = typeof body.message === 'string' ? body.message.trim() : '';
  if (!rawMessage) {
    return res.status(400).json({
      success: false,
      error: 'Please write or speak a message before sending.',
      code: 'EMPTY_MESSAGE',
    });
  }

  if (rawMessage.length > MAX_MESSAGE_LENGTH) {
    return res.status(400).json({
      success: false,
      error: `Message is too long. Please keep it within ${MAX_MESSAGE_LENGTH} characters.`,
      code: 'MESSAGE_TOO_LONG',
    });
  }

  const history = validateHistory(body.history);
  const activePoemSlug =
    typeof body.activePoemSlug === 'string' && SAFE_SLUG_PATTERN.test(body.activePoemSlug.trim())
      ? body.activePoemSlug.trim()
      : undefined;

  try {
    const rawPublishedPoems = body.publishedPoems ?? body.poems;
    const catalog = await resolvePublishedCatalog(rawPublishedPoems, body.categories);
    const result = await generateBhavaSpandanaReply({
      message: rawMessage,
      history,
      poems: catalog.poems,
      categories: catalog.categories,
      activePoemSlug,
    });

    if (!result.reply || !result.reply.trim()) {
      return res.status(502).json({
        success: false,
        error: 'BhavaSpandana could not compose a reply right now. Please try again.',
        code: 'EMPTY_RESPONSE',
      });
    }

    return res.status(200).json({
      success: true,
      reply: result.reply,
      recommendedPoems: result.recommendedPoems,
      modelUsed: result.modelUsed,
      catalogCount: catalog.poems.length,
    });
  } catch (err) {
    if (err instanceof GeminiChatError) {
      return res.status(err.status).json({
        success: false,
        error: err.message,
        code: err.code,
      });
    }

    console.error(
      '[BhavaSpandana Vercel /api/chat] Unexpected error:',
      err instanceof Error ? err.message : 'Unknown error'
    );
    return res.status(500).json({
      success: false,
      error: 'BhavaSpandana could not respond right now. Please try again.',
      code: 'INTERNAL_ERROR',
    });
  }
}
