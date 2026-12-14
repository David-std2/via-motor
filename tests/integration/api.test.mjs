import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createServer } from '../../apps/web/src/server.mjs';
import { DatabaseSync } from 'node:sqlite';
test('registration, login, sessions, isolated persistence, recalculation and restart', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'via-test-')),
    file = path.join(dir, 'db.sqlite');
  let server;
  const start = async () => {
    server = createServer({ file });
    await new Promise((r) => server.listen(0, '127.0.0.1', r));
    return 'http://127.0.0.1:' + server.address().port;
  };
  let url = await start();
  const call = async (route, method = 'GET', data, cookie) => {
    let r = await fetch(url + route, {
      method,
      headers: {
        ...(data ? { 'Content-Type': 'application/json' } : {}),
        ...(cookie ? { Cookie: cookie } : {}),
      },
      ...(data ? { body: JSON.stringify(data) } : {}),
    });
    return {
      status: r.status,
      data: await r.json(),
      cookie: r.headers.get('set-cookie')?.split(';')[0],
    };
  };
  try {
    assert.equal((await call('/api/quotes')).status, 401);
    let a = await call('/api/register', 'POST', {
      name: 'Ana',
      email: 'ana@example.test',
      password: 'StrongTest123',
    });
    assert.equal(a.status, 200);
    assert.ok(a.cookie);
    assert.equal(
      (
        await call('/api/register', 'POST', {
          name: 'Ana',
          email: 'ana@example.test',
          password: 'StrongTest123',
        })
      ).status,
      400,
    );
    assert.equal(
      (await call('/api/login', 'POST', { email: 'ana@example.test', password: 'wrong' })).status,
      400,
    );
    let b = await call('/api/register', 'POST', {
      name: 'Luis',
      email: 'luis@example.test',
      password: 'OtherTest123',
    });
    assert.equal(b.status, 200);
    let input = {
      price: 16000,
      down: 20,
      term: 36,
      rate: 15,
      kind: 'TNA',
      balloon: 40,
      graceTotal: 3,
      gracePartial: 3,
      initialCosts: 175,
      life: 0.049,
      risk: 0.3,
      gps: 20,
      postage: 3.5,
      admin: 3.5,
      cok: 50,
    };
    let sim = await call('/api/quote', 'POST', input);
    assert.equal(sim.status, 200);
    assert.ok(Math.abs(sim.data.total - 19302.079103929) < 1e-6);
    let q = await call(
      '/api/quotes',
      'POST',
      { car: 'spark', p: input, total: 1, monthly: 1, tcea: 0 },
      a.cookie,
    );
    assert.equal(q.status, 200);
    assert.equal(q.data.total, sim.data.total);
    assert.equal((await call('/api/quotes', 'GET', null, b.cookie)).data.length, 0);
    assert.equal((await call('/api/quotes/' + q.data.id, 'DELETE', null, b.cookie)).status, 404);
    assert.equal(
      (await call('/api/quotes', 'POST', { id: q.data.id, car: 'spark', p: input }, b.cookie))
        .status,
      400,
    );
    assert.equal(
      (await call('/api/favorites', 'POST', { car: 'spark', on: true }, a.cookie)).data[0],
      'spark',
    );
    assert.equal((await call('/api/favorites', 'GET', null, b.cookie)).data.length, 0);
    assert.equal((await call('/api/quote', 'POST', { ...input, term: 0 })).status, 400);
    await new Promise((r) => server.close(r));
    url = await start();
    assert.equal(
      (await call('/api/me', 'GET', null, a.cookie)).data.user.email,
      'ana@example.test',
    );
    assert.equal((await call('/api/quotes', 'GET', null, a.cookie)).data[0].id, q.data.id);
    let db = new DatabaseSync(file);
    let row = db.prepare('SELECT password FROM users WHERE email=?').get('ana@example.test');
    assert.notEqual(row.password, 'StrongTest123');
    assert.match(row.password, /^[a-f0-9]{32}:[a-f0-9]{128}$/);
    db.close();
    let l = await call('/api/login', 'POST', {
      email: 'ana@example.test',
      password: 'StrongTest123',
    });
    assert.equal(l.status, 200);
    await call('/api/logout', 'POST', {}, l.cookie);
    assert.equal((await call('/api/quotes', 'GET', null, l.cookie)).status, 401);
    assert.equal((await call('/api/quotes/' + q.data.id, 'DELETE', null, a.cookie)).status, 200);
    assert.equal((await call('/api/quotes', 'GET', null, a.cookie)).data.length, 0);
  } finally {
    if (server?.listening) await new Promise((r) => server.close(r));
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
