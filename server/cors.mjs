import { createServer } from 'node:http';

const trusted = new Set([
  'https://an-4ik.github.io',
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'http://localhost:4173',
  'http://127.0.0.1:4173',
]);

// Обрабатываем браузерные запросы OPTIONS до передачи управления серверу ЛР6.
export function withCors(app) {
  const server = createServer((req, res) => {
    const origin = req.headers.origin;
    res.setHeader('Vary', 'Origin');
    if (trusted.has(origin)) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      if (req.method === 'OPTIONS') {
        res.setHeader('Access-Control-Allow-Methods', 'GET, POST, DELETE');
        res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
        res.setHeader('Access-Control-Max-Age', '600');
        if (req.headers['access-control-request-private-network'] === 'true') {
          res.setHeader('Access-Control-Allow-Private-Network', 'true');
        }
        res.writeHead(204);
        res.end();
        return;
      }
    } else if (req.method === 'OPTIONS') {
      res.writeHead(403);
      res.end();
      return;
    }
    app.emit('request', req, res);
  });
  server.on('close', () => app.close());
  return server;
}
