import type {
  ChatHealthStatus,
  ChatRequestPayload,
  ChatResponsePayload,
} from '../types/chat';

export class ChatApiError extends Error {
  status: number;
  code: string;

  constructor(message: string, status = 500, code = 'CHAT_ERROR') {
    super(message);
    this.name = 'ChatApiError';
    this.status = status;
    this.code = code;
  }
}

const CLIENT_TIMEOUT_MS = 30_000;

export async function fetchChatHealth(): Promise<ChatHealthStatus | null> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 5000);
  try {
    const res = await fetch('/api/chat/health', {
      method: 'GET',
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    });
    const contentType = res.headers.get('content-type') || '';
    if (!res.ok || !contentType.includes('application/json')) return null;

    const data = (await res.json()) as Partial<ChatHealthStatus>;
    return {
      success: data.success !== false,
      ok: Boolean(data.ok),
      configured: Boolean(data.configured),
      model: typeof data.model === 'string' ? data.model : 'gemini-3.1-flash-lite',
      liveVoiceAvailable:
        typeof data.liveVoiceAvailable === 'boolean' ? data.liveVoiceAvailable : undefined,
      liveVoiceModel: typeof data.liveVoiceModel === 'string' ? data.liveVoiceModel : undefined,
    };
  } catch {
    return null;
  } finally {
    window.clearTimeout(timer);
  }
}

export async function sendBhavaSpandanaMessage(
  payload: ChatRequestPayload
): Promise<ChatResponsePayload> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    throw new ChatApiError(
      'You appear to be offline. Please check your internet connection and try again.',
      0,
      'OFFLINE'
    );
  }

  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), CLIENT_TIMEOUT_MS);

  try {
    const response = await fetch('/api/chat', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });

    const contentType = response.headers.get('content-type') || '';
    const isJsonResponse = contentType.includes('application/json');

    if (!isJsonResponse) {
      if (response.status === 404 || response.ok) {
        throw new ChatApiError(
          'The BhavaSpandana AI backend (/api/chat) is unavailable on this host. Ensure the Node.js server is running.',
          response.status || 503,
          'BACKEND_UNAVAILABLE'
        );
      }
      throw new ChatApiError(
        'BhavaSpandana received an unexpected response from the server. Please try again.',
        response.status,
        'NON_JSON_RESPONSE'
      );
    }

    let parsed: Record<string, unknown>;
    try {
      parsed = (await response.json()) as Record<string, unknown>;
    } catch {
      throw new ChatApiError(
        'BhavaSpandana received malformed data from the server. Please try again.',
        502,
        'INVALID_JSON'
      );
    }

    const explicitFailure = parsed.success === false;
    if (!response.ok || explicitFailure) {
      const serverMessage =
        typeof parsed.error === 'string' && parsed.error.trim().length > 0
          ? parsed.error.trim()
          : response.status === 429
          ? 'Too many requests right now. Please pause briefly and try again.'
          : response.status === 404
          ? 'The BhavaSpandana AI backend (/api/chat) is not available.'
          : 'BhavaSpandana could not respond right now. Please try again.';

      const serverCode =
        typeof parsed.code === 'string' && parsed.code.trim().length > 0
          ? parsed.code.trim()
          : `HTTP_${response.status}`;

      throw new ChatApiError(serverMessage, response.status, serverCode);
    }

    const reply = typeof parsed.reply === 'string' ? parsed.reply.trim() : '';
    if (!reply) {
      throw new ChatApiError(
        'BhavaSpandana could not generate text for this prompt. Please try again.',
        502,
        'EMPTY_RESPONSE'
      );
    }

    const recommendedPoems = Array.isArray(parsed.recommendedPoems)
      ? (parsed.recommendedPoems as ChatResponsePayload['recommendedPoems'])
      : [];

    return {
      success: true,
      reply,
      recommendedPoems,
      modelUsed: typeof parsed.modelUsed === 'string' ? parsed.modelUsed : undefined,
      catalogCount: typeof parsed.catalogCount === 'number' ? parsed.catalogCount : undefined,
    };
  } catch (err) {
    if (err instanceof ChatApiError) {
      throw err;
    }
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new ChatApiError(
        'The request timed out while waiting for BhavaSpandana. Please try again.',
        504,
        'TIMEOUT'
      );
    }
    throw new ChatApiError(
      'Unable to reach BhavaSpandana right now. Please check your connection and try again.',
      0,
      'NETWORK_ERROR'
    );
  } finally {
    window.clearTimeout(timer);
  }
}
