import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openStore } from '../../apps/web/src/db.mjs';
import { calculate } from '../../packages/financial-engine/index.mjs';

test('private management records, customer and vehicle relations and ownership', () => {
  const folder = mkdtempSync(join(tmpdir(), 'via-management-'));
  const store = openStore(join(folder, 'test.sqlite'));
  try {
    const a = store.register({
        name: 'Asesor A',
        email: 'a@example.test',
        password: 'Password123',
      }),
      b = store.register({ name: 'Asesor B', email: 'b@example.test', password: 'Password123' });
    const customer = store.record(a.id, 'customers', {
      first: 'Ana',
      last: 'Pérez',
      dni: '12345678',
      income: 2500,
    });
    assert.throws(() =>
      store.record(a.id, 'customers', { first: 'Otra', last: 'Persona', dni: '12345678' }),
    );
    assert.throws(() =>
      store.record(a.id, 'customers', { first: 'Otra', last: 'Persona', dni: '123' }),
    );
    assert.equal(store.records(b.id, 'customers').length, 0);
    assert.throws(() => store.record(b.id, 'customers', { ...customer, first: 'Editado' }));
    assert.equal(store.deleteRecord(b.id, 'customers', customer.id), false);
    const car = store.record(a.id, 'inventory', {
      brand: 'Toyota',
      name: 'Yaris',
      year: 2024,
      price: 65000,
      currency: 'PEN',
      plate: 'AAA123',
    });
    assert.equal(store.records(b.id, 'inventory').length, 0);
    assert.equal(
      store.vehicles().some((x) => x.id === car.id),
      false,
    );
    assert.equal(store.hasCar(car.id, b.id), false);
    assert.throws(() => store.record(b.id, 'inventory', { ...car, price: 1 }));
    const result = calculate({ price: 65000, term: 36, balloon: 40 });
    assert.throws(() => store.save(b.id, { car: car.id, customer: customer.id }, result));
    assert.throws(() => store.save(b.id, { car: 'spark', customer: customer.id }, result));
    assert.throws(() => store.save(b.id, { car: car.id }, result));
    const quote = store.save(a.id, { car: car.id, customer: customer.id }, result);
    assert.equal(store.detail(a.id, quote.id).customer, customer.id);
    assert.equal(store.detail(a.id, quote.id).car, car.id);
    assert.equal(store.detail(b.id, quote.id), null);
    assert.throws(() => store.deleteRecord(a.id, 'inventory', car.id));
    store.record(a.id, 'inventory', { ...car, available: false });
    assert.equal(store.records(a.id, 'inventory')[0].available, false);
    store.record(a.id, 'customers', { ...customer, first: 'Ana María' });
    assert.equal(store.records(a.id, 'customers')[0].first, 'Ana María');
    assert.equal(store.deleteRecord(a.id, 'customers', customer.id), true);
    assert.equal(store.detail(a.id, quote.id).customer, '');
    store.remove(a.id, quote.id);
    assert.equal(store.deleteRecord(a.id, 'inventory', car.id), true);
  } finally {
    store.close();
    rmSync(folder, { recursive: true, force: true });
  }
});
