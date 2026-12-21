// @vitest-environment node
import { createServer } from 'node:http';
import { once } from 'node:events';
import { afterAll, beforeAll, it, expect } from 'vitest';
import { withCors } from '../server/cors.mjs';

const origin = 'https://an-4ik.github.io';
const app = createServer((req, res) => res.end(req.method));
const server = withCors(app);
let base;
beforeAll(async () => {
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  base = 'http://127.0.0.1:' + server.address().port;
});
afterAll(() => server.close());

it('разрешает preflight с сайта GitHub Pages для локального API', async () => {
  const r = await fetch(base + '/bookings', {
    method: 'OPTIONS',
    headers: {
      Origin: origin,
      'Access-Control-Request-Method': 'POST',
      'Access-Control-Request-Headers': 'content-type',
      'Access-Control-Request-Private-Network': 'true',
    },
  });
  expect(r.status).toBe(204);
  expect(r.headers.get('access-control-allow-origin')).toBe(origin);
  expect(r.headers.get('access-control-allow-methods')).toContain('DELETE');
  expect(r.headers.get('access-control-allow-headers')).toContain('Content-Type');
  expect(r.headers.get('access-control-allow-private-network')).toBe('true');
});
it('не разрешает чужим сайтам чтение ответов и preflight', async () => {
  const headers = { Origin: 'https://an-4ik.github.io.example.com' };
  expect((await fetch(base, { headers })).headers.has('access-control-allow-origin')).toBe(false);
  expect((await fetch(base, { method: 'OPTIONS', headers })).status).toBe(403);
});
it.each(['GET', 'POST', 'DELETE'])('передаёт %s приложению ЛР6', async (method) => {
  const r = await fetch(base, { method, headers: { Origin: origin } });
  expect(r.headers.get('access-control-allow-origin')).toBe(origin);
  expect(await r.text()).toBe(method);
});
