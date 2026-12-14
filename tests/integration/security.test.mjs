import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { createServer } from '../../apps/web/src/server.mjs';
test('relational integrity, immutable stored result, atomic schedule and session revocation', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'via-security-')),
    file = path.join(dir, 'db.sqlite'),
    server = createServer({ file });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const url = 'http://127.0.0.1:' + server.address().port;
  async function call(route, method = 'GET', body, cookie, headers = {}) {
    let res = await fetch(url + route, {
      method,
      headers: {
        ...(body ? { 'Content-Type': 'application/json' } : {}),
        ...(cookie ? { Cookie: cookie } : {}),
        ...headers,
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    return {
      status: res.status,
      data: await res.json(),
      cookie: res.headers.get('set-cookie')?.split(';')[0],
      headers: res.headers,
    };
  }
  try {
    let a = await call('/api/register', 'POST', {
        name: 'Test',
        email: 'a@example.test',
        password: 'InitialPass123',
      }),
      b = await call('/api/register', 'POST', {
        name: 'Other',
        email: 'b@example.test',
        password: 'OtherPass123',
      });
    assert.equal(a.status, 200);
    assert.match(a.headers.get('set-cookie'), /HttpOnly; SameSite=Strict/);
    assert.ok(a.headers.get('content-security-policy').includes("frame-ancestors 'none'"));
    let p = {
      price: 16000,
      term: 36,
      balloon: 40,
      graceTotal: 3,
      gracePartial: 3,
      rate: 15,
      kind: 'TNA',
      initialCosts: 175,
      life: 0.049,
      risk: 0.3,
      gps: 20,
      postage: 3.5,
      admin: 3.5,
      cok: 50,
    };
    let q = await call(
      '/api/quotes',
      'POST',
      { car: 'spark', p: { ...p, unknown: 'discard' }, monthly: 0 },
      a.cookie,
    );
    assert.equal(q.status, 200);
    assert.equal(q.data.p.unknown, undefined);
    let id = q.data.id;
    assert.equal((await call('/api/quotes/' + id, 'GET', null, b.cookie)).status, 404);
    let detail = await call('/api/quotes/' + id, 'GET', null, a.cookie);
    assert.equal(detail.data.result.rows.length, 37);
    assert.ok(Math.abs(detail.data.result.monthly - 410.15843387798964) < 1e-8);
    let db = new DatabaseSync(file);
    db.exec('PRAGMA foreign_keys=ON');
    assert.equal(db.prepare('PRAGMA foreign_key_check').all().length, 0);
    assert.equal(
      db.prepare('SELECT count(*) AS n FROM installments WHERE quote_id=?').get(id).n,
      37,
    );
    assert.throws(() => db.prepare('UPDATE quotes SET car=? WHERE id=?').run('fake-car', id));
    assert.throws(() =>
      db.prepare('INSERT INTO favorites VALUES(?,?)').run(a.data.user.id, 'fake-car'),
    );
    db.close();
    let updated = await call(
      '/api/quotes',
      'POST',
      { id, car: 'spark', p: { ...p, term: 24 } },
      a.cookie,
    );
    assert.equal(updated.status, 200);
    assert.equal(
      (await call('/api/quotes/' + id, 'GET', null, a.cookie)).data.result.rows.length,
      25,
    );
    assert.equal(
      (await call('/api/quotes', 'POST', { id, car: 'spark', p: { ...p, term: 0 } }, a.cookie))
        .status,
      400,
    );
    assert.equal(
      (await call('/api/quotes/' + id, 'GET', null, a.cookie)).data.result.rows.length,
      25,
    );
    assert.equal(
      (
        await call('/api/quotes', 'POST', { car: 'spark', p }, a.cookie, {
          Origin: 'https://example.com',
        })
      ).status,
      403,
    );
    let old = await call('/api/login', 'POST', {
      email: 'a@example.test',
      password: 'InitialPass123',
    });
    let changed = await call(
      '/api/account/password',
      'POST',
      { current: 'InitialPass123', password: 'ChangedPass456' },
      old.cookie,
    );
    assert.equal(changed.status, 200);
    assert.equal((await call('/api/me', 'GET', null, a.cookie)).data.user, null);
    assert.equal((await call('/api/me', 'GET', null, old.cookie)).data.user, null);
    assert.equal(
      (await call('/api/login', 'POST', { email: 'a@example.test', password: 'InitialPass123' }))
        .status,
      400,
    );
    assert.equal(
      (await call('/api/me', 'GET', null, changed.cookie)).data.user.email,
      'a@example.test',
    );
    assert.equal((await call('/api/quotes/' + id, 'DELETE', null, changed.cookie)).status, 200);
    db = new DatabaseSync(file);
    assert.equal(
      db.prepare('SELECT count(*) AS n FROM installments WHERE quote_id=?').get(id).n,
      0,
    );
    db.close();
  } finally {
    await new Promise((r) => server.close(r));
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
