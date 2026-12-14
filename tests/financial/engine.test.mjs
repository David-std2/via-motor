import test from 'node:test';
import assert from 'node:assert/strict';
import { calculate } from '../../packages/financial-engine/index.mjs';
const near = (a, b, e = 1e-7) => assert.ok(Math.abs(a - b) < e, `${a} != ${b}`);
const base = {
  price: 16000,
  down: 20,
  term: 36,
  kind: 'TNA',
  rate: 15,
  capitalization: 360,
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
test('academic demo: cash and capital reconcile', () => {
  let r = calculate(base);
  near(r.principal, 12975);
  near(r.final, 6400);
  near(r.rows.at(-1).balloonPayment, 6400);
  near(r.reconciliation, 0);
  near(r.rows.at(-1).closing, 0);
  assert.equal(r.rows.length, 37);
  assert.equal(r.rows.filter((x) => x.type === 'T').length, 3);
  assert.equal(r.rows.filter((x) => x.type === 'P').length, 3);
  assert.equal(r.rows.filter((x) => x.type === 'S').length, 30);
  near(
    r.flows.reduce((a, f, i) => a + f / (1 + r.tir) ** i, 0),
    0,
  );
  console.log(
    JSON.stringify({
      tea: r.ea,
      tem: r.em,
      cuota: r.regularPayment,
      pago: r.monthly,
      tcea: r.tcea,
      van: r.van,
      total: r.total,
    }),
  );
});
test('zero rate, no charges', () => {
  let r = calculate({ price: 1200, down: 0, term: 12, rate: 0, balloon: 0, life: 0, risk: 0 });
  near(r.monthly, 100);
  near(r.tcea, 0);
  near(r.total, 1200);
  assert.equal(r.rows.length, 12);
});
test('conventional no phantom payment', () => {
  let r = calculate({ ...base, balloon: 0 });
  assert.equal(r.rows.length, 36);
  near(r.reconciliation, 0);
});
test('grace total capitalizes only interest', () => {
  let r = calculate(base),
    x = r.rows[0];
  near(x.closing, x.opening + x.interest);
  near(x.amort, 0);
  near(x.payment, x.insurance + x.risk + x.gps + x.postage + x.admin);
});
test('validation', () => {
  assert.throws(() => calculate({ ...base, term: 6 }));
  assert.throws(() => calculate({ ...base, rate: NaN }));
  assert.throws(() => calculate({ ...base, down: 60 }));
});
test('all four source scenarios', () => {
  for (const p of [
    base,
    { ...base, term: 24, balloon: 50, graceTotal: 2, gracePartial: 2 },
    {
      ...base,
      currency: 'USD',
      price: 25000,
      down: 25,
      term: 48,
      kind: 'TEA',
      rate: 12.5,
      graceTotal: 0,
      gracePartial: 0,
      balloon: 35,
      initialCosts: 300,
      gps: 15,
      postage: 3,
      admin: 3,
      cok: 20,
    },
    {
      ...base,
      price: 45000,
      down: 15,
      term: 60,
      rate: 14,
      capitalization: 12,
      graceTotal: 0,
      gracePartial: 2,
      balloon: 0,
      initialCosts: 250,
      cok: 25,
    },
  ]) {
    let r = calculate(p);
    near(r.reconciliation, 0);
    near(r.rows.at(-1).closing, 0);
    near(r.rows.at(-1).balloonClosing, 0);
    console.log(p.price, p.term, r.regularPayment, r.tcea, r.van, r.total);
  }
});
