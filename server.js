import http from 'node:http';
import { config } from './config.js';

export function startHealthServer(getState) {
  const server = http.createServer((req, res) => {
    const url = req.url?.split('?')[0] || '/';

    if (url === '/' || url === '/health') {
      const state = getState ? getState() : {};
      const payload = {
        status: 'ok',
        service: 'robrun-discord-bot',
        uptimeSeconds: Math.floor(process.uptime()),
        timestamp: new Date().toISOString(),
        ...state,
      };
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify(payload));
      return;
    }

    res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ error: 'Not Found' }));
  });

  server.listen(config.port, '0.0.0.0', () => {
    console.log(`[HTTP] Health server listening on port ${config.port}`);
  });

  return server;
}
