// Academic policy; not a regulatory compliance engine.
export const ACADEMIC_POLICY = Object.freeze({
  id: 'upc-30-360-v1',
  daysPerYear: 360,
  daysPerPeriod: 30,
  periodsPerYear: 12,
  capitalizations: [12, 360],
  maxTerm: 120,
  maxInputRate: 100,
  maxLife: 10,
  maxRisk: 100,
  maxCok: 1000,
  balloonExtraPeriod: true,
});
export function validate(p) {
  const policy = ACADEMIC_POLICY;
  for (const k of [
    'price',
    'down',
    'term',
    'rate',
    'capitalization',
    'balloon',
    'graceTotal',
    'gracePartial',
    'initialCosts',
    'life',
    'risk',
    'gps',
    'postage',
    'admin',
    'cok',
  ])
    if (typeof p[k] !== 'number' || !Number.isFinite(p[k]) || p[k] < 0)
      throw Error('Valor inválido: ' + k);
  if (!['PEN', 'USD'].includes(p.currency) || !['TEA', 'TNA'].includes(p.kind))
    throw Error('Moneda o tasa inválida');
  if (
    p.price <= 0 ||
    p.price > 1e8 ||
    !Number.isInteger(p.term) ||
    p.term < 1 ||
    p.term > policy.maxTerm
  )
    throw Error('Precio o plazo inválido (1-120 meses).');
  if (
    ![p.graceTotal, p.gracePartial].every(Number.isInteger) ||
    p.graceTotal + p.gracePartial >= p.term
  )
    throw Error('La gracia debe ser menor al plazo.');
  if (
    p.down + p.balloon >= 100 ||
    p.rate > policy.maxInputRate ||
    p.life > policy.maxLife ||
    p.risk > policy.maxRisk ||
    p.cok > policy.maxCok ||
    (p.kind === 'TNA' && !policy.capitalizations.includes(p.capitalization))
  )
    throw Error('Porcentajes o capitalización fuera del rango permitido.');
}
