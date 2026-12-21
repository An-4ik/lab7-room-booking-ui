import assert from 'node:assert/strict';
const base = 'http://127.0.0.1:3000';
const origin = 'https://an-4ik.github.io';

async function send(path, method, status, headers = {}, body) {
  const res = await fetch(base + path, { method, headers: { Origin: origin, ...headers }, body });
  assert.equal(res.headers.get('Access-Control-Allow-Origin'), origin);
  assert.equal(res.status, status, method + ' ' + path);
  console.log(method, path, res.status);
  return res;
}
const post = () =>
  send(
    '/bookings',
    'POST',
    201,
    { 'Content-Type': 'application/json' },
    JSON.stringify({
      room: 'A101',
      date: '2027-03-15',
      title: 'Тест CI',
      start: '09:00',
      end: '10:30',
    }),
  );
await send('/health', 'GET', 200);
await send('/bookings', 'OPTIONS', 204, {
  'Access-Control-Request-Method': 'POST',
  'Access-Control-Request-Headers': 'content-type',
});
const row = await (await post()).json();
const path = '/bookings/' + row.id;
try {
  assert.deepEqual(await (await send(path, 'GET', 200)).json(), row);
  const list = await (await send('/bookings?room=A101&date=2027-03-15', 'GET', 200)).json();
  assert.ok(list.some((b) => b.id === row.id));
  await send(
    '/bookings',
    'POST',
    409,
    { 'Content-Type': 'application/json' },
    JSON.stringify({
      room: row.room,
      date: row.date,
      title: row.title,
      start: row.start,
      end: row.end,
    }),
  );
  await send(path, 'OPTIONS', 204, { 'Access-Control-Request-Method': 'DELETE' });
} finally {
  await send(path, 'DELETE', 204);
}
await send(path, 'GET', 404);
