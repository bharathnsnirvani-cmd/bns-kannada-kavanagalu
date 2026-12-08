import http from 'node:http';
import { attachLiveVoiceWebSocket } from '../server/liveVoice.ts';

/**
 * Vercel Fluid Compute WebSocket Function duration cap.
 * Hobby plan allows up to 300 seconds (5 minutes) per connection;
 * Pro/Enterprise plans can increase this limit in vercel.json.
 */
export const maxDuration = 300;

const server = http.createServer((_req, res) => {
  res.writeHead(426, {
    'Content-Type': 'application/json',
    Upgrade: 'websocket',
    'X-Content-Type-Options': 'nosniff',
    'Cache-Control': 'no-store',
  });
  res.end(
    JSON.stringify({
      success: false,
      error: 'Upgrade Required. Connect via WebSocket (wss://) to /api/live-voice.',
      code: 'UPGRADE_REQUIRED',
    })
  );
});

attachLiveVoiceWebSocket(server, { matchPath: null });

export default server;
