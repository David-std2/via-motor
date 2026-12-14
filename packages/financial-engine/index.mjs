import { validate } from '../financial-rules-pe/index.mjs';
/**
 * Método francés vencido con cuota final, en base 30/360.
 *
 * Entrada: tasas y porcentajes en puntos porcentuales (15 = 15%).
 * price, initialCosts, gps, postage y admin son importes en currency.
 * life es la tasa mensual de desgravamen; risk y cok son tasas anuales.
 * term incluye los meses de gracia, pero no el período adicional del balón.
 *
 * Salida: tasas decimales; gastos, intereses y pagos como importes positivos.
 * El flujo del deudor tiene signo positivo al recibir el préstamo (t=0)
 * y signo negativo al pagar. No se redondean los cálculos internos.
 * La política académica financia los gastos iniciales y los incluye en F0.
 * @param {object} input Condiciones de crédito.
 * @returns {object} Tasas, capitales, cronograma, flujos e indicadores.
 */
export function calculate(input) {
  const p = {
    currency: 'PEN',
    price: 0,
    down: 20,
    term: 36,
    kind: 'TEA',
    rate: 15,
    capitalization: 360,
    balloon: 40,
    graceTotal: 0,
    gracePartial: 0,
    initialCosts: 0,
    life: 0.049,
    risk: 0.3,
    gps: 0,
    postage: 0,
    admin: 0,
    cok: 15,
    ...input,
  };
  validate(p);
  // 1. TNA -> TEA = (1 + TNA/m)^m - 1. TEA directa si corresponde.
  // log1p/expm1 conservan precisión para tasas pequeñas.
  const ea =
    p.kind === 'TNA'
      ? Math.expm1(p.capitalization * Math.log1p(p.rate / 100 / p.capitalization))
      : p.rate / 100;
  // 2. TEM = (1 + TEA)^(30/360) - 1; j = TEM + desgravamen.
  // CI y CF son porcentajes del precio; P = precio - CI + gastos iniciales.
  // VP(CF) = CF/(1+j)^(N+1). Sin balón no hay pago adicional.
  const em = Math.expm1(Math.log1p(ea) / 12),
    s = p.life / 100,
    j = em + s,
    initial = (p.price * p.down) / 100,
    final = (p.price * p.balloon) / 100,
    principal = p.price - initial + p.initialCosts,
    last = p.term + (final > 0 ? 1 : 0),
    vp = final * Math.exp(-last * Math.log1p(j));
  // Dos saldos independientes: capital regular y valor presente del balón.
  let reg = principal - vp,
    bal = vp;
  // Seguro vehicular sobre precio de venta: tasa anual / 12.
  // GPS, portes y gastos administrativos son importes por período.
  // F0 = préstamo según la convención del modelo de referencia.
  const risk = (p.price * p.risk) / 1200,
    extras = risk + p.gps + p.postage + p.admin,
    rows = [],
    flows = [principal];
  let regularPayment = 0;
  // 3. Cronograma: T=gracia total, P=parcial, S=ordinaria, B=balón.
  for (let t = 1; t <= last; t++) {
    let type =
      t <= p.graceTotal ? 'T' : t <= p.graceTotal + p.gracePartial ? 'P' : t <= p.term ? 'S' : 'B';
    // Interés = saldo inicial * TEM; desgravamen = saldo inicial * s.
    // Se calculan por separado para el saldo regular y el balón.
    const a = reg,
      b = bal,
      i = a * em,
      insurance = a * s,
      bi = b * em,
      bs = b * s;
    let amort = 0,
      interestCash = i,
      lifeCash = insurance,
      balloonPayment = 0;
    // Gracia total: capitaliza únicamente interés regular; cobra seguro y gastos.
    // Gracia parcial: paga interés y seguro, no amortiza el saldo.
    if (type === 'T') {
      reg += i;
      interestCash = 0;
    } else if (type === 'S') {
      let n = p.term - t + 1;
      // PMT vencida: R = S*j/[1-(1+j)^(-n)]. Si j=0, R=S/n.
      // Se fija R al comenzar la amortización, después de las gracias.
      if (!regularPayment)
        regularPayment = j === 0 ? a / n : (a * j) / -Math.expm1(-n * Math.log1p(j));
      // A = R - interés - desgravamen. La última cuota regular cierra
      // el saldo exactamente, evitando residuos de punto flotante.
      amort = n === 1 ? a : regularPayment - i - insurance;
      reg -= amort;
    } else if (type === 'B') {
      interestCash = 0;
      lifeCash = 0;
    }
    // El saldo del balón capitaliza interés y desgravamen en cada período.
    // En N+1 se paga su saldo acumulado; no hay balón cuando CF=0.
    bal += bi + bs;
    if (type === 'B') {
      balloonPayment = bal;
      bal = 0;
    }
    // Salida de caja: capital + interés cobrado + seguro regular + balón + gastos.
    // No se suma otra vez el interés capitalizado ni el seguro del balón.
    let payment = amort + interestCash + lifeCash + balloonPayment + extras;
    flows.push(-payment);
    rows.push({
      t,
      type,
      opening: a,
      interest: i,
      interestCash,
      insurance,
      amort,
      closing: reg,
      balloonOpening: b,
      balloonInterest: bi,
      balloonInsurance: bs,
      balloonClosing: bal,
      balloonPayment,
      risk,
      gps: p.gps,
      postage: p.postage,
      admin: p.admin,
      payment,
      flow: -payment,
    });
  }
  // 4. VAN(r) = suma de F_t/(1+r)^t, incluido F0.
  const npv = (r, f = flows) => f.reduce((v, x, i) => v + x * Math.exp(-i * Math.log1p(r)), 0);
  // TIR por bisección. Con F0 positivo y pagos posteriores negativos,
  // VAN(r) es creciente y la raíz económicamente relevante es única.
  const irr = (f) => {
    if (!f.some((x) => x < 0)) throw Error('Flujo sin pagos');
    let l = -0.99,
      h = 1;
    while (npv(h, f) < 0 && h < 1e9) h *= 2;
    if (npv(h, f) < 0 || npv(l, f) > 0) throw Error('TIR sin raíz acotada');
    for (let k = 0; k < 160; k++) {
      let m = (l + h) / 2;
      if (npv(m, f) < 0) l = m;
      else h = m;
    }
    return (l + h) / 2;
  };
  // 5. TCEA = (1 + TIR mensual)^12 - 1. El COK se convierte a TEM
  // para calcular VAN desde la perspectiva del deudor.
  const tir = irr(flows),
    tcea = Math.expm1(12 * Math.log1p(tir)),
    total = rows.reduce((v, r) => v + r.payment, 0),
    interest = rows.reduce((v, r) => v + r.interest + r.balloonInterest, 0),
    insurance = rows.reduce((v, r) => v + r.insurance + r.balloonInsurance, 0);
  // Conciliación económica: P + intereses generados + seguros + gastos.
  // No incluye CI; esta se suma exclusivamente en outOfPocket.
  const reconciliation = total - (principal + interest + insurance + extras * last);
  return {
    p,
    ea,
    em,
    initial,
    final,
    principal,
    vp,
    regularCapital: principal - vp,
    regularPayment,
    monthly: regularPayment + extras,
    lastPayment: rows.at(-1).payment,
    tir,
    tcea,
    van: npv(Math.expm1(Math.log1p(p.cok / 100) / 12)),
    total,
    outOfPocket: total + initial,
    interest,
    insurance,
    extras: extras * last,
    reconciliation,
    rows,
    flows,
  };
}
