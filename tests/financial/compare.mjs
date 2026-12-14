import assert from 'node:assert/strict';
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
import { calculate } from '../../packages/financial-engine/index.mjs';
const base = {
  currency: 'PEN',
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
const cases = [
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
  { ...base, term: 1, graceTotal: 0, gracePartial: 0, rate: 0, life: 0, balloon: 0 },
  { ...base, term: 12, graceTotal: 0, gracePartial: 0, rate: 0, life: 0, balloon: 40 },
  { ...base, term: 120, graceTotal: 119, gracePartial: 0, rate: 1, balloon: 0 },
  { ...base, term: 12, graceTotal: 0, gracePartial: 11, balloon: 40 },
  {
    ...base,
    term: 12,
    kind: 'TEA',
    rate: 0,
    life: 0,
    balloon: 0,
    graceTotal: 0,
    gracePartial: 0,
    initialCosts: 0,
    risk: 0,
    gps: 0,
    postage: 0,
    admin: 0,
    cok: 0,
  },
];
let seed = 12345;
const rng = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
for (let k = 0; k < 120; k++) {
  let term = 1 + Math.floor(rng() * 120),
    gt = Math.floor(rng() * Math.min(term, 6)),
    gp = Math.floor(rng() * Math.min(term - gt, 6));
  cases.push({
    ...base,
    price: 5000 + Math.floor(rng() * 150000),
    down: Math.floor(rng() * 40),
    term,
    kind: k % 2 ? 'TEA' : 'TNA',
    rate: rng() * 55,
    capitalization: k % 3 ? 360 : 12,
    balloon: k % 4 ? Math.floor(rng() * 50) : 0,
    graceTotal: gt,
    gracePartial: gp,
    life: rng() * 0.1,
    risk: rng() * 4,
    initialCosts: rng() * 500,
    gps: rng() * 50,
    cok: rng() * 60,
  });
}
const source = process.argv[2];
if (!source) throw Error('Uso: npm run compare -- RUTA_AL_MOTOR_ORIGINAL.mjs (fuera del proyecto)');
const { calcularCredito } = await import(pathToFileURL(source).href);
let report = {
  reference: 'K3VB0/motor-credito-vehicular@d0246cb76740cc4c8a81d949bcd0359b8c5004f3',
  tolerance: { absolute: 1e-6, relative: 1e-9 },
  cases: [],
  cells: 0,
  maxMoneyDifference: 0,
  maxRateDifference: 0,
  failures: [],
};
for (let n = 0; n < cases.length; n++) {
  let p = cases[n],
    a = calculate(p),
    b = calcularCredito({
      precioVenta: p.price,
      plazo: p.term,
      pctCuotaInicial: p.down / 100,
      pctCuotaFinal: p.balloon / 100,
      tipoTasa: p.kind,
      tasa: p.rate / 100,
      capPorAnio: p.capitalization,
      graciaTotal: p.graceTotal,
      graciaParcial: p.gracePartial,
      costesIniciales: p.initialCosts,
      pctSegDesgravamen: p.life / 100,
      pctSegRiesgo: p.risk / 100,
      gpsPorPeriodo: p.gps,
      portesPorPeriodo: p.postage,
      gastosAdmPorPeriodo: p.admin,
      cok: p.cok / 100,
    });
  let c = {
    case: n + 1,
    periods: a.rows.length,
    checks: 0,
    maxMoneyDifference: 0,
    maxRateDifference: 0,
  };
  const check = (label, x, y, rate = false) => {
    let delta = Math.abs(x - y);
    c.checks++;
    report.cells++;
    let k = rate ? 'maxRateDifference' : 'maxMoneyDifference';
    c[k] = Math.max(c[k], delta);
    report[k] = Math.max(report[k], delta);
    if (!Number.isFinite(delta) || delta > Math.max(1e-6, Math.abs(y) * 1e-9))
      report.failures.push({ case: n + 1, label, x, y, delta });
  };
  for (const [k, x, y, rate] of [
    ['tea', a.ea, b.tasas.TEA, true],
    ['tem', a.em, b.tasas.TEM, true],
    ['tir', a.tir, b.tasas.TIR_mensual, true],
    ['tcea', a.tcea, b.tasas.TCEA, true],
    ['van', a.van, b.indicadores.VAN],
    ['principal', a.principal, b.capital.montoPrestamo],
    ['vp', a.vp, b.capital.vpCuotaFinal],
    ['regularCapital', a.regularCapital, b.capital.saldoFinanciar],
    ['regularPayment', a.regularPayment, b.cuotaOrdinaria],
    ['total', a.total, b.indicadores.totalCuotas],
    ['interest', a.interest, b.totales.intereses],
    ['insurance', a.insurance, b.totales.segDesgravamen],
    ['flow0', a.flows[0], b.cronograma[0].flujo],
  ])
    check(k, x, y, rate);
  assert.equal(a.rows.length, b.cronograma.length - 1);
  for (let i = 0; i < a.rows.length; i++) {
    let x = a.rows[i],
      y = b.cronograma[i + 1];
    let vals = [
      ['t', x.t, y.numeroCuota],
      ['opening', x.opening, y.saldoInicial],
      ['interest', x.interest, -y.interes],
      ['insurance', x.insurance, -y.segDes],
      ['amort', x.amort, -y.amortizacion],
      ['closing', x.closing, y.saldoFinal],
      ['balloonOpening', x.balloonOpening, y.saldoInicialCF],
      ['balloonInterest', x.balloonInterest, -y.interesCF],
      ['balloonInsurance', x.balloonInsurance, -y.segDesCF],
      ['balloonPayment', x.balloonPayment, -y.amortCF],
      ['balloonClosing', x.balloonClosing, y.saldoFinalCF],
      ['risk', x.risk, -y.segRie],
      ['gps', x.gps, -y.gps],
      ['postage', x.postage, -y.portes],
      ['admin', x.admin, -y.gasAdm],
      ['payment', x.payment, -y.flujo],
      ['flow', x.flow, y.flujo],
      ['regularPayment', x.amort + x.interestCash + (x.type === 'S' ? x.insurance : 0), -y.cuota],
    ];
    for (const [k, v, w] of vals) check('row' + x.t + '.' + k, v, w);
    if ((x.type === 'B' ? 'S' : x.type) !== y.tipoPG)
      report.failures.push({ case: n + 1, row: x.t, label: 'type' });
  }
  if (n < 4)
    c.demo = {
      input: p,
      original: {
        monthly: b.cuotaOrdinaria + (p.price * p.risk) / 1200 + p.gps + p.postage + p.admin,
        tcea: b.tasas.TCEA,
        van: b.indicadores.VAN,
        total: b.indicadores.totalCuotas,
      },
      new: { monthly: a.monthly, tcea: a.tcea, van: a.van, total: a.total },
    };
  report.cases.push(c);
}
fs.writeFileSync(
  new URL('./comparison-results.json', import.meta.url),
  JSON.stringify(report, null, 2),
);
console.log(
  JSON.stringify(
    { ...report, cases: report.cases.slice(0, 4), failures: report.failures.slice(0, 10) },
    null,
    2,
  ),
);
assert.equal(report.failures.length, 0, 'Financial differences');
