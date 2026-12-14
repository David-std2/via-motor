import { renderLanding } from './landing.mjs';
import { helpMarkup, activateHelp } from './help.mjs';
import { createManagement } from './management.mjs';
let customers = [],
  inventory = [];
let cars = [];
const $ = (s, root = document) => root.querySelector(s),
  main = $('#main'),
  fmt = (v, c = 'PEN') =>
    new Intl.NumberFormat('es-PE', {
      style: 'currency',
      currency: c,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(v),
  pct = (x) => (x * 100).toFixed(4) + '%',
  esc = (x) =>
    String(x ?? '').replace(
      /[&<>"']/g,
      (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
    );
const stored = (key, fall) => {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? fall;
  } catch {
    return fall;
  }
};
let user = null,
  favorites = stored('via-guest-favs', []),
  saved = [],
  filter = 'Todos',
  search = '',
  order = 'featured',
  result = null,
  request = 0,
  timer;
let pendingQuote = null,
  authMode = 'login',
  saveBusy = false,
  comparison = new Set(),
  viewSnapshot = null;
async function api(url, method = 'GET', data) {
  let r = await fetch(url, {
    method,
    headers: data ? { 'Content-Type': 'application/json' } : {},
    ...(data ? { body: JSON.stringify(data) } : {}),
  });
  let b = await r.json();
  if (!r.ok) throw Error(b.error || 'No se pudo completar la solicitud.');
  return b;
}
async function loadAccount() {
  let a = await api('/api/me');
  user = a.user;
  if (user) {
    [saved, favorites, customers, inventory] = await Promise.all([
      api('/api/quotes'),
      api('/api/favorites'),
      api('/api/customers'),
      api('/api/inventory'),
    ]);
  } else {
    saved = [];
    customers = [];
    inventory = [];
    comparison.clear();
    favorites = stored('via-guest-favs', []);
  }
  updateAccount();
  count();
}
function updateAccount() {
  let el = $('#accountLink');
  if (el) el.textContent = user ? 'Hola, ' + user.name.split(' ')[0] : 'Iniciar sesión';
  const link = $('#managementLink');
  if (link) link.hidden = !user;
}
const management = createManagement({
  main,
  api,
  esc,
  fmt,
  notify: notice,
  refresh: loadAccount,
  authenticated: () => !!user,
});
let sources = [];
fetch('/assets/sources.json')
  .then((r) => (r.ok ? r.json() : []))
  .then((a) => (sources = a))
  .catch(() => {});
const getCar = (id) => [...cars, ...inventory].find((c) => c.id === id),
  photo = (id, alt, loading = 'lazy') =>
    '<img src="/assets/' +
    id +
    '.jpg" alt="' +
    esc(alt) +
    '" loading="' +
    loading +
    '" decoding="async" data-photo="' +
    id +
    '">';
function notice(msg) {
  let t = $('#toast');
  t.textContent = msg;
  t.style.display = 'block';
  clearTimeout(timer);
  timer = setTimeout(() => (t.style.display = 'none'), 2800);
}
function count() {
  $('#savedCount').textContent = saved.length ? '(' + saved.length + ')' : '';
}
function card(c) {
  return (
    '<article class="vehicle"><div class="vehicle-image"><a href="#vehiculo/' +
    c.id +
    '">' +
    photo(c.id, c.photo) +
    '</a><button class="fav ' +
    (favorites.includes(c.id) ? 'on' : '') +
    '" data-fav="' +
    c.id +
    '" aria-label="' +
    (favorites.includes(c.id) ? 'Quitar de favoritos' : 'Guardar favorito') +
    '" aria-pressed="' +
    favorites.includes(c.id) +
    '">' +
    (favorites.includes(c.id) ? 'Guardado' : 'Guardar') +
    '</button></div><div class="vehicle-body"><div class="meta"><span>' +
    c.brand +
    ' / ' +
    c.type +
    '</span><span>' +
    c.year +
    '</span></div><a href="#vehiculo/' +
    c.id +
    '"><h3>' +
    c.name +
    '</h3></a><div class="specs"><span>' +
    c.trans +
    '</span><span>' +
    c.fuel +
    '</span></div><div class="price-row"><div><small>Precio referencial</small><strong>' +
    fmt(c.price, c.currency) +
    '</strong></div><a class="arrow" href="#vehiculo/' +
    c.id +
    '" aria-label="Ver ' +
    c.name +
    '">Ver modelo</a></div></div></article>'
  );
}
let landingDraft = null;
function home() {
  renderLanding({
    main,
    cars,
    card,
    photo,
    fmt,
    pct,
    api,
    esc,
    onConfigure: (car, p) => {
      landingDraft = { car: car.id, p };
      location.hash = 'financiamiento/' + car.id;
    },
  });
}
function catalog() {
  main.innerHTML =
    '<section class="wrap section"><div class="section-head"><div><div class="eyebrow">Catálogo de vehículos</div><h1 style="font-size:clamp(42px,5vw,70px)">Explora nuestros vehículos</h1><p>Filtra por carrocería, busca un modelo o guarda tus favoritos.</p></div></div><div class="filters"><div class="filter-tabs">' +
    ['Todos', 'SUV', 'Sedán', 'Hatchback', 'Favoritos']
      .map(
        (t) =>
          '<button data-filter="' +
          t +
          '" class="' +
          (filter === t ? 'active' : '') +
          '">' +
          t +
          '</button>',
      )
      .join('') +
    '</div><div class="filters-right"><input id="search" type="search" placeholder="Buscar marca o modelo" aria-label="Buscar vehículo" value="' +
    esc(search) +
    '"><select id="sort" aria-label="Ordenar"><option value="featured">Destacados</option><option value="name">Nombre A-Z</option><option value="year">Más recientes</option></select></div></div><p id="catalogCount" class="fine" style="margin-bottom:16px"></p><div id="vehicles" class="catalog-grid"></div></section>';
  $('#sort').value = order;
  $('#search').addEventListener('input', (e) => {
    search = e.target.value;
    showCars();
  });
  $('#sort').addEventListener('change', (e) => {
    order = e.target.value;
    showCars();
  });
  showCars();
}
function showCars() {
  let list = cars.filter(
    (c) =>
      (filter === 'Todos' ||
        filter === c.type ||
        (filter === 'Favoritos' && favorites.includes(c.id))) &&
      (c.brand + ' ' + c.name).toLowerCase().includes(search.toLowerCase().trim()),
  );
  if (order === 'name') list.sort((a, b) => (a.brand + a.name).localeCompare(b.brand + b.name));
  if (order === 'year') list.sort((a, b) => b.year - a.year);
  $('#catalogCount').textContent = list.length + ' modelos encontrados';
  $('#vehicles').innerHTML = list.length
    ? list.map(card).join('')
    : '<p class="empty">No encontramos vehículos con esos filtros.</p>';
}
function detail(c) {
  if (!c) {
    location.hash = 'catalogo';
    return;
  }
  main.innerHTML =
    '<div class="wrap"><div class="breadcrumb"><a href="#catalogo">Vehículos</a> / ' +
    c.brand +
    ' / ' +
    c.name +
    '</div><section class="detail"><div><div class="gallery" id="gallery">' +
    photo(c.id, c.photo, 'eager') +
    '<div class="gallery-caption">' +
    c.photo +
    '</div></div><div class="thumbs">' +
    c.gallery
      .map(
        (g, i) =>
          '<button class="' +
          (!i ? 'active' : '') +
          '" data-gallery="' +
          g +
          '" aria-label="' +
          (g === 'interior' ? 'Interior' : g === 'mazda-rear' ? 'Vista posterior' : 'Exterior') +
          '">' +
          photo(
            g,
            g === 'interior'
              ? 'Interior del modelo'
              : g === 'mazda-rear'
                ? 'Vista posterior del Mazda CX-30'
                : c.photo,
          ) +
          '</button>',
      )
      .join('') +
    '</div></div><div class="detail-info"><div class="eyebrow">' +
    c.type +
    ' / ' +
    c.year +
    '</div><h1>' +
    c.brand +
    ' ' +
    c.name +
    '</h1><p class="lead">' +
    c.desc +
    '</p><small>Precio de referencia</small><p class="detail-price">' +
    fmt(c.price, c.currency) +
    '</p><div class="detail-specs"><div><small>Carrocería</small><strong>' +
    c.type +
    '</strong></div><div><small>Año del modelo</small><strong>' +
    c.year +
    '</strong></div><div><small>Transmisión</small><strong>' +
    c.trans +
    '</strong></div><div><small>Combustible</small><strong>' +
    c.fuel +
    '</strong></div></div><a class="btn" href="#financiamiento/' +
    c.id +
    '">Configurar financiamiento</a><button class="btn outline" data-fav="' +
    c.id +
    '">' +
    (favorites.includes(c.id) ? 'Quitar favorito' : 'Guardar favorito') +
    '</button><p class="fine" style="margin-top:15px">Las especificaciones pueden variar según la versión.</p></div></section></div>';
}
const defaults = {
  price: 16000,
  currency: 'PEN',
  down: 20,
  term: 36,
  kind: 'TNA',
  rate: 15,
  capitalization: 360,
  balloon: 40,
  graceTotal: 0,
  gracePartial: 0,
  initialCosts: 175,
  life: 0.049,
  risk: 0.3,
  gps: 0,
  postage: 0,
  admin: 0,
  cok: 15,
};
const demo = {
  ...defaults,
  graceTotal: 3,
  gracePartial: 3,
  gps: 20,
  postage: 3.5,
  admin: 3.5,
  cok: 50,
};
const examplePlans = [
  { car: 'spark', label: '36 meses / PEN', input: demo },
  {
    car: 'spark',
    label: '24 meses / PEN',
    input: { ...demo, term: 24, balloon: 50, graceTotal: 2, gracePartial: 2 },
  },
  {
    car: 'mazda',
    label: '48 meses / USD',
    input: {
      ...demo,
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
  },
  {
    car: 'kia',
    label: '60 meses / PEN',
    input: {
      ...demo,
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
  },
];
let activeCar = null,
  quoteId = null;
function field(k, label, value, step = '1', help = '') {
  return (
    '<label class="field">' +
    label +
    '<input name="' +
    k +
    '" type="number" min="0" step="' +
    step +
    '" value="' +
    esc(value) +
    '" required>' +
    (help ? '<small>' + help + '</small>' : '') +
    '</label>'
  );
}
function select(k, label, value, choices) {
  return (
    '<label class="field">' +
    label +
    '<select name="' +
    k +
    '">' +
    choices
      .map(
        ([v, t]) =>
          '<option value="' +
          v +
          '" ' +
          (String(v) === String(value) ? 'selected' : '') +
          '>' +
          t +
          '</option>',
      )
      .join('') +
    '</select></label>'
  );
}
function finance(c, override, existing, snapshot, customer = '') {
  activeCar = c || null;
  quoteId = existing || null;
  result = null;
  viewSnapshot = snapshot || null;
  let p = { ...defaults, ...(c ? { price: c.price, currency: c.currency } : {}), ...override };
  let smart = p.balloon > 0;
  main.innerHTML =
    '<div class="wrap"><div class="finance-hero"><div class="eyebrow">Crédito vehicular</div><h1>Configura tu financiamiento.</h1><p>Ajusta las condiciones del préstamo y revisa los pagos, seguros, costo efectivo y el cronograma completo.</p></div><div class="finance-layout"><form class="form-panel" id="quote"><div class="section-head" style="margin-bottom:0"><h2>Condiciones del crédito</h2><div class="example-picker"><label class="fine" for="example-plan">Ejemplos de cálculo</label><select id="example-plan"><option value="0">36 meses / PEN</option><option value="1">24 meses / PEN</option><option value="2">48 meses / USD</option><option value="3">60 meses / PEN</option></select><button class="btn text" type="button" data-demo>Cargar ejemplo</button></div></div><fieldset><legend>01. El vehículo</legend><div class="fields">' +
    select('vehicle', 'Modelo', c?.id || '', [
      ['', 'Ingresar precio manualmente'],
      ...[...cars, ...inventory.filter((x) => x.available || x.id === c?.id)].map((x) => [
        x.id,
        esc(x.brand + ' ' + x.name),
      ]),
    ]) +
    select('currency', 'Moneda', p.currency, [
      ['PEN', 'Soles (PEN)'],
      ['USD', 'Dólares (USD)'],
    ]) +
    field('price', 'Precio del vehículo', p.price, '.01') +
    field('down', 'Cuota inicial (%)', p.down, '.01') +
    (user
      ? select('customer', 'Cliente asociado', customer, [
          ['', 'Sin cliente asociado'],
          ...customers.map((x) => [x.id, esc(x.first + ' ' + x.last)]),
        ])
      : '') +
    '</div></fieldset><fieldset><legend>02. Modalidad</legend><div class="plan-select"><label><input type="radio" name="plan" value="smart" ' +
    (smart ? 'checked' : '') +
    '><b>Compra inteligente</b><small>Cuotas mensuales y un pago final</small></label><label><input type="radio" name="plan" value="normal" ' +
    (!smart ? 'checked' : '') +
    '><b>Crédito convencional</b><small>Sin cuota final</small></label></div><div class="fields" style="margin-top:16px">' +
    field('term', 'Períodos mensuales', p.term) +
    field('balloon', 'Cuota final (%)', p.balloon, '.01') +
    '</div></fieldset><fieldset><legend>03. Tasas y seguros</legend><div class="fields">' +
    select('kind', 'Tipo de tasa', p.kind, [
      ['TEA', 'TEA efectiva anual'],
      ['TNA', 'TNA nominal anual'],
    ]) +
    field('rate', 'Tasa anual (%)', p.rate, '.0001') +
    select('capitalization', 'Capitalización TNA', p.capitalization, [
      [360, 'Diaria (360)'],
      [12, 'Mensual (12)'],
    ]) +
    field('life', 'Desgravamen mensual (%)', p.life, '.0001') +
    field('risk', 'Seguro vehicular anual (%)', p.risk, '.0001') +
    field('initialCosts', 'Costos iniciales financiados', p.initialCosts, '.01') +
    '</div></fieldset><div class="advanced"><button type="button" class="advanced-toggle" aria-expanded="false" aria-controls="advanced-fields"><span><strong>Seguros, gastos y períodos de gracia</strong><small>Configura condiciones adicionales del crédito.</small></span><span class="expand-mark" aria-hidden="true"></span></button><div id="advanced-fields" hidden><div class="fields">' +
    field('graceTotal', 'Gracia total (meses)', p.graceTotal) +
    field('gracePartial', 'Gracia parcial (meses)', p.gracePartial) +
    field('gps', 'GPS por período', p.gps, '.01') +
    field('postage', 'Portes por período', p.postage, '.01') +
    field('admin', 'Gastos administrativos por período', p.admin, '.01') +
    field('cok', 'COK anual (%)', p.cok, '.01') +
    '</div><p class="fine" style="margin-top:12px">Ingresa únicamente los gastos aplicables a las condiciones de tu crédito.</p></div></div><div id="error" role="alert"></div><button class="btn" type="submit" style="width:100%">Actualizar cotización</button></form><aside class="result-panel" id="result" aria-live="polite"><p>Calculando...</p></aside></div><section class="schedule" id="schedule"></section></div>';
  let f = $('#quote');
  function sync() {
    let isSmart = f.elements.plan.value === 'smart';
    f.elements.balloon.disabled = !isSmart;
    if (!isSmart) f.elements.balloon.value = 0;
    else if (+f.elements.balloon.value === 0) f.elements.balloon.value = 40;
    f.elements.capitalization.disabled = f.elements.kind.value !== 'TNA';
  }
  sync();
  f.addEventListener('submit', (e) => {
    e.preventDefault();
    compute();
  });
  f.addEventListener('change', (e) => {
    if (e.target.name === 'vehicle') {
      let next = getCar(e.target.value);
      activeCar = next || null;
      if (next) {
        f.elements.price.value = next.price;
        f.elements.currency.value = next.currency;
      }
    }
    if (e.target.name === 'plan' || e.target.name === 'kind') sync();
    compute();
  });
  f.addEventListener('input', (e) => {
    if (e.target.type === 'number') {
      invalidateResult();
      clearTimeout(timer);
      timer = setTimeout(compute, 250);
    }
  });
  if (viewSnapshot) {
    result = viewSnapshot;
    renderResult(result);
  } else compute();
}
function invalidateResult() {
  request++;
  result = null;
  let b = $('[data-save]');
  if (b) b.disabled = true;
  let p = $('.result-panel');
  if (p) p.setAttribute('aria-busy', 'true');
}
async function compute() {
  const f = $('#quote');
  if (!f) return;
  invalidateResult();
  let id = ++request;
  let p = {};
  for (let k of Object.keys(defaults)) {
    let v = f.elements[k].value;
    p[k] = ['kind', 'currency'].includes(k) ? v : v === '' ? NaN : Number(v);
  }
  if (f.elements.plan.value === 'normal') p.balloon = 0;
  let error = $('#error');
  try {
    if (
      !f.checkValidity() ||
      Object.values(p).some((x) => typeof x === 'number' && !Number.isFinite(x))
    )
      throw Error('Completa los campos con valores válidos.');
    let response = await fetch('/api/quote', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(p),
      }),
      data = await response.json();
    if (!response.ok) throw Error(data.error);
    if (id !== request || !$('#quote')) return;
    result = data;
    viewSnapshot = null;
    error.innerHTML = '';
    renderResult(data);
    $('#result').removeAttribute('aria-busy');
  } catch (e) {
    if (id !== request || !$('#quote')) return;
    result = null;
    $('#result').removeAttribute('aria-busy');
    error.innerHTML = '<p class="error">' + esc(e.message) + '</p>';
    $('#result').innerHTML =
      '<h2>Cotización pendiente</h2><p>Corrige los campos indicados para calcular el crédito.</p>';
    $('#schedule').innerHTML = '';
  }
}
function renderResult(r) {
  let c = r.p.currency,
    m = (v) => fmt(Math.abs(v) < 0.005 ? 0 : v, c),
    car = activeCar;
  $('#result').innerHTML =
    (car
      ? '<div class="result-vehicle">' +
        (car.private ? '' : photo(car.id, car.photo)) +
        '<div><small>Vehículo seleccionado</small><strong>' +
        esc(car.brand) +
        ' ' +
        esc(car.name) +
        '</strong><small>' +
        m(r.p.price) +
        '</small></div></div>'
      : '') +
    '<div class="eyebrow">Cuota mensual estimada</div><div class="monthly">' +
    m(r.monthly) +
    '</div><small>Incluye los seguros y gastos configurados.</small><div class="metrics"><div><small>TCEA estimada</small><strong>' +
    pct(r.tcea) +
    '</strong></div><div><small>TEA</small><strong>' +
    pct(r.ea) +
    '</strong></div></div><div class="result-lines">' +
    [
      ['Monto del préstamo', r.principal],
      ['Cuota inicial', r.initial],
      ['Cuota regular sin otros gastos', r.regularPayment],
      ['Cuota final', r.final],
      ['Último pago completo', r.lastPayment],
      ['Total del crédito', r.total],
      ['Total con cuota inicial', r.outOfPocket],
    ]
      .map(([k, v]) => '<div><span>' + k + '</span><strong>' + m(v) + '</strong></div>')
      .join('') +
    '</div><button class="btn light" data-save>Guardar cotización</button><p class="fine">Importes estimados según las condiciones ingresadas.</p>';
  const cols = [
    ['t', 'Mes'],
    ['type', 'Tipo'],
    ['opening', 'Saldo regular inicial'],
    ['regularCash', 'Cuota regular'],
    ['interestCash', 'Interés cobrado'],
    ['interest', 'Interés regular'],
    ['insurance', 'Desgravamen regular'],
    ['amort', 'Amortización regular'],
    ['closing', 'Saldo regular final'],
    ['balloonOpening', 'Saldo balón inicial'],
    ['balloonInterest', 'Interés balón'],
    ['balloonInsurance', 'Desgravamen balón'],
    ['balloonPayment', 'Pago balón'],
    ['balloonClosing', 'Saldo balón final'],
    ['risk', 'Seguro vehículo'],
    ['gps', 'GPS'],
    ['postage', 'Portes'],
    ['admin', 'Gastos adm.'],
    ['payment', 'Pago total'],
    ['flow', 'Flujo'],
  ];
  const sumLine = (label, value) =>
    '<div class="summary-line"><span>' + label + '</span><strong>' + value + '</strong></div>';
  const summaryCols = [
    ['t', 'Mes'],
    ['type', 'Tipo'],
    ['opening', 'Saldo inicial'],
    ['interest', 'Interés'],
    ['amort', 'Capital'],
    ['insurance', 'Desgravamen'],
    ['balloonPayment', 'Cuota final'],
    ['payment', 'Pago total'],
    ['closing', 'Saldo regular'],
  ];
  const typeLabel = (x) =>
    ({ D: 'Desembolso', T: 'Gracia total', P: 'Gracia parcial', S: 'Ordinaria', B: 'Cuota final' })[
      x
    ];
  const detailedRows = makeDetailedRows(r);
  function tableMarkup(columns) {
    return (
      '<table><thead><tr>' +
      columns.map((x) => '<th scope="col">' + x[1] + '</th>').join('') +
      '</tr></thead><tbody>' +
      (columns === cols ? detailedRows : r.rows)
        .map(
          (x) =>
            '<tr class="' +
            (x.type === 'B' ? 'balloon' : '') +
            '">' +
            columns
              .map(
                ([k]) =>
                  '<td>' +
                  (k === 't' ? x[k] : k === 'type' ? typeLabel(x.type) : m(x[k])) +
                  '</td>',
              )
              .join('') +
            '</tr>',
        )
        .join('') +
      '</tbody></table>'
    );
  }
  const total = r.total,
    parts = [
      ['Préstamo', r.principal, 'capital'],
      ['Intereses', r.interest, 'interest'],
      ['Desgravamen', r.insurance, 'insurance'],
      ['Otros gastos', r.extras, 'extras'],
    ];
  $('#schedule').innerHTML =
    '<section class="finance-summary"><div class="section-head"><div><h2>Detalle del financiamiento</h2><p>Distribución del total de pagos, sin incluir la cuota inicial.</p></div><strong class="summary-total">' +
    m(total) +
    '</strong></div><div class="cost-bar" role="img" aria-label="Distribución de capital, intereses, desgravamen y otros gastos">' +
    parts
      .map(
        ([k, v, cl]) =>
          '<span class="' + cl + '" style="width:' + Math.max(0, (v / total) * 100) + '%"></span>',
      )
      .join('') +
    '</div><div class="cost-legend">' +
    parts
      .map(
        ([k, v, cl]) =>
          '<div><span class="swatch ' +
          cl +
          '"></span><div><small>' +
          k +
          '</small><strong>' +
          m(v) +
          '</strong></div></div>',
      )
      .join('') +
    '</div><div class="financial-metrics"><div><h3>Tasas y valor del dinero</h3>' +
    sumLine('TEM', pct(r.em)) +
    sumLine('TIR mensual', pct(r.tir)) +
    sumLine('VAN del deudor', m(r.van)) +
    sumLine('COK mensual', pct(Math.expm1(Math.log1p(r.p.cok / 100) / 12))) +
    '</div><div><h3>Distribución del préstamo</h3>' +
    sumLine('Capital regular inicial', m(r.regularCapital)) +
    sumLine('Valor presente de cuota final', m(r.vp)) +
    sumLine('Diferencia de conciliación', m(r.reconciliation)) +
    sumLine('Capital del vehículo', m(r.p.price - r.initial)) +
    sumLine('Costos iniciales financiados', m(r.p.initialCosts)) +
    '</div></div>' +
    cashBreakdown(r, m) +
    '</section><section class="schedule-block"><div class="section-head"><div><h2>Cronograma de pagos</h2><p>' +
    r.rows.length +
    ' pagos programados. Desembolso inicial: ' +
    m(r.principal) +
    '.</p></div><div class="schedule-tools"><button type="button" class="btn outline" data-print>Imprimir</button><button type="button" class="btn outline" data-export>Descargar CSV</button></div></div><div class="schedule-mode" role="group" aria-label="Vista del cronograma"><button type="button" data-table="summary" aria-pressed="true">Vista resumida</button><button type="button" data-table="detail" aria-pressed="false">Detalle completo</button></div><div class="table-scroll" tabindex="0" aria-label="Cronograma de pagos" id="payment-table">' +
    tableMarkup(summaryCols) +
    '</div><p class="fine schedule-note">El saldo regular no incluye la porción reservada para la cuota final. Consulta el detalle completo para ver los dos saldos y todos los gastos.</p></section>' +
    helpMarkup();
  document.querySelectorAll('[data-table]').forEach(
    (b) =>
      (b.onclick = () => {
        document
          .querySelectorAll('[data-table]')
          .forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
        $('#payment-table').innerHTML = tableMarkup(
          b.dataset.table === 'detail' ? cols : summaryCols,
        );
      }),
  );
}

async function saveQuote() {
  if (!result || saveBusy) return;
  if (!user) {
    pendingQuote = { car: activeCar?.id, p: result.p };
    location.hash = 'login';
    return;
  }
  saveBusy = true;
  const savedRequest = request;
  let saveButton = $('[data-save]');
  if (saveButton) saveButton.disabled = true;
  try {
    let item = await api('/api/quotes', 'POST', {
      id: quoteId,
      car: activeCar?.id || '',
      customer: $('#quote').elements.customer?.value || '',
      p: result.p,
    });
    let n = saved.findIndex((x) => x.id === item.id);
    if (n >= 0) saved[n] = item;
    else saved.unshift(item);
    if (savedRequest === request) quoteId = item.id;
    count();
    notice('Cotización guardada en tu cuenta.');
  } catch (e) {
    notice(e.message);
  } finally {
    saveBusy = false;
    if (saveButton && saveButton.isConnected) saveButton.disabled = false;
  }
}
function savedPage() {
  comparison = new Set([...comparison].filter((id) => saved.some((q) => q.id === id)));
  if (!user) {
    main.innerHTML =
      '<section class="wrap section"><div class="empty"><h2>Tus cotizaciones, en un solo lugar.</h2><p style="margin:15px 0">Inicia sesión para recuperar y guardar tus simulaciones.</p><a class="btn" href="#login">Iniciar sesión</a></div></section>';
    return;
  }
  main.innerHTML =
    '<section class="wrap section"><div class="section-head"><div><div class="eyebrow">Tu espacio</div><h1 style="font-size:clamp(40px,5vw,64px)">Mis cotizaciones</h1><p>Consulta, modifica y compara tus alternativas de financiamiento.</p></div><a href="#financiamiento" class="btn">Nueva cotización</a></div><div class="comparison-toolbar"><div><strong>Comparar cotizaciones</strong><small>Selecciona dos cotizaciones de la misma moneda.</small></div><button class="btn outline" id="compare-action" type="button" disabled>Comparar (0/2)</button></div><div class="saved-grid">' +
    (saved.length
      ? saved
          .map(
            (q) =>
              '<article class="saved-item"><label class="compare-check"><input type="checkbox" data-compare="' +
              q.id +
              '" aria-label="Seleccionar cotización para comparar" ' +
              (comparison.has(q.id) ? 'checked' : '') +
              '></label><div><small>' +
              new Date(q.date).toLocaleDateString('es-PE') +
              '</small><h3>' +
              esc(
                getCar(q.car)
                  ? getCar(q.car).brand + ' ' + getCar(q.car).name
                  : 'Crédito personalizado',
              ) +
              '</h3><p class="fine">' +
              q.p.term +
              ' períodos / ' +
              q.p.currency +
              '</p>' +
              (q.customer
                ? '<p class="fine">Cliente: ' +
                  esc(
                    customers.find((c) => c.id === q.customer)?.first +
                      ' ' +
                      customers.find((c) => c.id === q.customer)?.last,
                  ) +
                  '</p>'
                : '') +
              '</div><div><small>Pago mensual / TCEA</small><div><strong>' +
              fmt(q.monthly, q.p.currency) +
              '</strong> / ' +
              pct(q.tcea) +
              '</div></div><div><a class="btn outline" href="#cotizacion/' +
              q.id +
              '">Abrir</a> <button class="btn text" data-delete="' +
              q.id +
              '">Eliminar</button></div></article>',
          )
          .join('')
      : '<div class="empty">Todavía no tienes cotizaciones. Explora el catálogo o inicia una simulación.</div>') +
    '</div></section>';
  updateCompareToolbar();
}
function updateCompareToolbar() {
  let b = $('#compare-action');
  if (!b) return;
  b.textContent = 'Comparar (' + comparison.size + '/2)';
  b.disabled = comparison.size !== 2;
  document
    .querySelectorAll('[data-compare]')
    .forEach((x) => (x.disabled = comparison.size >= 2 && !x.checked));
}
document.addEventListener('change', (e) => {
  let x = e.target.closest('[data-compare]');
  if (!x) return;
  if (x.checked) {
    let q = saved.find((q) => q.id === x.dataset.compare),
      other = saved.find((q) => comparison.has(q.id));
    if (other && q.p.currency !== other.p.currency) {
      x.checked = false;
      notice('Selecciona cotizaciones de la misma moneda.');
      return;
    }
    if (comparison.size >= 2) {
      x.checked = false;
      return;
    }
    comparison.add(x.dataset.compare);
  } else comparison.delete(x.dataset.compare);
  updateCompareToolbar();
});
async function comparePage() {
  if (!user || comparison.size !== 2) {
    location.hash = 'guardados';
    return;
  }
  const version = request;
  main.innerHTML = '<div class="wrap section"><p>Cargando comparación...</p></div>';
  try {
    let items = await Promise.all([...comparison].map((id) => api('/api/quotes/' + id)));
    if (request !== version) return;
    let [a, b] = items;
    if (a.p.currency !== b.p.currency) throw Error('Las monedas deben coincidir.');
    let currency = a.p.currency;
    const m = (v) => fmt(v, currency);
    const fields = [
      ['Modalidad', (q) => (q.p.balloon ? 'Compra Inteligente' : 'Convencional')],
      ['Precio del vehículo', (q) => m(q.p.price)],
      ['Cuota inicial', (q) => m(q.result.initial)],
      ['Monto financiado', (q) => m(q.result.principal)],
      ['Plazo', (q) => q.result.rows.length + ' pagos'],
      ['Cuota mensual', (q) => m(q.monthly)],
      ['Cuota final', (q) => m(q.result.final)],
      ['Último pago', (q) => m(q.result.lastPayment)],
      ['TEA', (q) => pct(q.result.ea)],
      ['TCEA estimada', (q) => pct(q.tcea)],
      ['Intereses', (q) => m(q.result.interest)],
      ['Seguros y gastos', (q) => m(q.result.insurance + q.result.extras)],
      ['Total del crédito', (q) => m(q.total)],
      ['Total con cuota inicial', (q) => m(q.result.outOfPocket)],
    ];
    const car = (q) => getCar(q.car);
    const name = (q) => (car(q) ? car(q).brand + ' ' + car(q).name : 'Crédito personalizado');
    main.innerHTML =
      '<section class="wrap section comparison-page"><div class="breadcrumb"><a href="#guardados">Mis cotizaciones</a> / Comparar</div><div class="section-head"><div><h1 class="page-title">Comparación de créditos</h1><p>Revisa los pagos, costos y condiciones de ambas alternativas.</p></div><a class="btn outline" href="#guardados">Volver a cotizaciones</a></div><div class="compare-table"><table><thead><tr><th>Concepto</th>' +
      items
        .map(
          (q) =>
            '<th scope="col">' +
            (car(q) && !car(q).private ? photo(car(q).id, car(q).photo) : '') +
            '<strong>' +
            esc(name(q)) +
            '</strong><small>' +
            (q.p.balloon ? 'Compra Inteligente' : 'Convencional') +
            '</small><a class="text-link" href="#cotizacion/' +
            q.id +
            '">Ver cotización</a></th>',
        )
        .join('') +
      '</tr></thead><tbody>' +
      fields
        .map(
          ([k, fn]) =>
            '<tr><th scope="row">' +
            k +
            '</th><td>' +
            esc(fn(a)) +
            '</td><td>' +
            esc(fn(b)) +
            '</td></tr>',
        )
        .join('') +
      '</tbody></table></div><p class="fine" style="margin-top:14px">Los importes corresponden a las condiciones guardadas. Una cuota mensual menor no implica necesariamente un menor costo total.</p></section>';
  } catch (e) {
    if (version === request) {
      notice(e.message);
      savedPage();
    }
  }
}
async function credits() {
  main.innerHTML =
    '<section class="wrap section"><div class="section-head"><div><h1 style="font-size:48px">Créditos fotográficos</h1><p>Autoría y licencias de las fotografías utilizadas.</p></div></div><div class="credit-list" id="credits">Cargando fuentes...</div></section>';
  try {
    sources = await fetch('/assets/sources.json').then((r) => r.json());
    $('#credits').innerHTML = sources
      .map(
        (s) =>
          '<article>' +
          photo(s.id, s.title) +
          '<div><strong>' +
          esc(s.title) +
          '</strong><p>' +
          esc(s.author || 'Autor: consultar ficha original') +
          ' / ' +
          esc(s.license || 'Licencia: consultar ficha original') +
          '</p><a href="' +
          esc(s.source) +
          '" target="_blank" rel="noopener">Ficha y licencia original</a>' +
          (s.licenseUrl
            ? ' / <a href="' + esc(s.licenseUrl) + '" target="_blank" rel="noopener">Licencia</a>'
            : '') +
          '</div></article>',
      )
      .join('');
  } catch {
    if ($('#credits')) $('#credits').textContent = 'No se pudo cargar el registro de fuentes.';
  }
}
function makeDetailedRows(r) {
  const paymentRows = r.rows.map((x) => ({
    ...x,
    regularCash: x.amort + x.interestCash + (x.type === 'S' ? x.insurance : 0),
  }));
  const zero = Object.fromEntries(Object.keys(paymentRows[0]).map((k) => [k, 0]));
  return [
    { ...zero, t: 0, type: 'D', opening: r.principal, closing: r.principal, flow: r.principal },
    ...paymentRows,
  ];
}
function cashBreakdown(r, m) {
  const sum = (fn) => r.rows.reduce((v, x) => v + fn(x), 0);
  const lines = [
    [
      'Cuotas regulares y de gracia parcial',
      sum((x) => x.amort + x.interestCash + (x.type === 'S' ? x.insurance : 0)),
    ],
    [
      'Desgravamen fuera de cuota',
      sum((x) => (x.type === 'T' || x.type === 'P' ? x.insurance : 0)),
    ],
    ['Pago de cuota final', r.final],
    ['Seguro vehicular', sum((x) => x.risk)],
    ['GPS', sum((x) => x.gps)],
    ['Portes', sum((x) => x.postage)],
    ['Gastos administrativos', sum((x) => x.admin)],
  ];
  const other = [
    ['Intereses regulares generados', sum((x) => x.interest)],
    ['Intereses regulares cobrados', sum((x) => x.interestCash)],
    ['Intereses capitalizados en gracia', sum((x) => (x.type === 'T' ? x.interest : 0))],
    ['Intereses del balón', sum((x) => x.balloonInterest)],
    ['Desgravamen regular', sum((x) => x.insurance)],
    ['Desgravamen del balón', sum((x) => x.balloonInsurance)],
    ['Amortización regular', sum((x) => x.amort)],
    ['Diferencia de caja', r.total - lines.reduce((a, x) => a + x[1], 0)],
  ];
  return (
    '<section class="cash-detail"><h3>Conciliación y conceptos de pago</h3><div class="financial-metrics"><div>' +
    lines
      .map(
        ([k, v]) =>
          '<div class="summary-line"><span>' + k + '</span><strong>' + m(v) + '</strong></div>',
      )
      .join('') +
    '</div><div>' +
    other
      .map(
        ([k, v]) =>
          '<div class="summary-line"><span>' + k + '</span><strong>' + m(v) + '</strong></div>',
      )
      .join('') +
    '</div></div><p class="fine">Los intereses capitalizados y el desgravamen del balón ya están incluidos en los pagos; no deben sumarse nuevamente.</p></section>'
  );
}
function exportCsv() {
  if (!result) return;
  const rows = makeDetailedRows(result);
  let keys = Object.keys(rows[0]),
    content =
      '\uFEFF' +
      keys.join(';') +
      '\n' +
      rows
        .map((r) =>
          keys
            .map((k) => (typeof r[k] === 'number' ? r[k].toFixed(6).replace('.', ',') : r[k]))
            .join(';'),
        )
        .join('\n');
  let url = URL.createObjectURL(new Blob([content], { type: 'text/csv;charset=utf-8' })),
    a = document.createElement('a');
  a.href = url;
  a.download = 'via-cronograma.csv';
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
async function route() {
  request++;
  let routeRequest = request;
  let [view, arg] = location.hash.slice(1).split('/');
  document
    .querySelectorAll('[data-nav]')
    .forEach((a) =>
      a.classList.toggle(
        'active',
        a.dataset.nav === view || (view === 'vehiculo' && a.dataset.nav === 'catalogo'),
      ),
    );
  if (view === 'catalogo') {
    if (arg) {
      const type = decodeURIComponent(arg);
      if (['SUV', 'Sedán', 'Hatchback'].includes(type)) {
        filter = type;
        search = '';
      }
    }
    catalog();
  } else if (view === 'vehiculo') detail(cars.find((c) => c.id === arg));
  else if (view === 'financiamiento') {
    const draft = landingDraft;
    landingDraft = null;
    finance(getCar(arg), draft && draft.car === arg ? draft.p : undefined);
  } else if (view === 'guardados') savedPage();
  else if (view === 'comparar') comparePage();
  else if (view === 'gestion') management.show(arg);
  else if (view === 'cotizacion') {
    if (!user) {
      location.hash = 'login';
      return;
    }
    try {
      let q = await api('/api/quotes/' + encodeURIComponent(arg));
      if (routeRequest !== request) return;
      finance(getCar(q.car), q.p, q.id, q.result, q.customer);
    } catch (e) {
      if (routeRequest === request) {
        notice(e.message);
        savedPage();
      }
    }
  } else if (view === 'ayuda') {
    main.innerHTML = '<div class="wrap section help-page">' + helpMarkup(true) + '</div>';
    if (arg) activateHelp(arg);
  } else if (view === 'creditos') credits();
  else if (view === 'login' || view === 'registro') authPage(view);
  else if (view === 'cuenta') accountPage();
  else home();
  window.scrollTo(0, 0);
}
document.addEventListener('click', async (e) => {
  let b = e.target.closest('button');
  if (!b) return;
  if (b.id === 'compare-action') {
    location.hash = 'comparar';
    return;
  } else if (b.classList.contains('advanced-toggle')) {
    let open = b.getAttribute('aria-expanded') === 'true';
    b.setAttribute('aria-expanded', String(!open));
    $('#advanced-fields').hidden = open;
    return;
  } else if (b.hasAttribute('data-print')) {
    let old = $('[data-table="detail"]')?.getAttribute('aria-pressed') === 'true';
    $('[data-table="summary"]')?.click();
    window.print();
    if (old) $('[data-table="detail"]')?.click();
    return;
  } else if (b.hasAttribute('data-password-toggle')) {
    let field = $('[name=password]');
    field.type = field.type === 'password' ? 'text' : 'password';
    b.textContent = field.type === 'password' ? 'Mostrar' : 'Ocultar';
    b.setAttribute('aria-pressed', String(field.type === 'text'));
    return;
  } else if (b.dataset.fav) {
    let id = b.dataset.fav;
    try {
      if (user)
        favorites = await api('/api/favorites', 'POST', { car: id, on: !favorites.includes(id) });
      else {
        if (favorites.includes(id)) favorites = favorites.filter((x) => x !== id);
        else favorites.push(id);
        localStorage.setItem('via-guest-favs', JSON.stringify(favorites));
      }
    } catch (e) {
      notice(e.message);
      return;
    }
    if (location.hash.startsWith('#catalogo')) showCars();
    else if (location.hash.startsWith('#vehiculo/')) detail(getCar(id));
    else home();
  } else if (b.dataset.filter) {
    filter = b.dataset.filter;
    document
      .querySelectorAll('[data-filter]')
      .forEach((x) => x.classList.toggle('active', x.dataset.filter === filter));
    showCars();
  } else if (b.dataset.gallery) {
    let id = b.dataset.gallery;
    $('#gallery').innerHTML =
      photo(id, id === 'interior' ? 'Interior del Mazda CX-30' : 'Exterior del vehículo', 'eager') +
      '<div class="gallery-caption">Imagen referencial</div>';
    document
      .querySelectorAll('[data-gallery]')
      .forEach((x) => x.classList.toggle('active', x.dataset.gallery === id));
  } else if (b.hasAttribute('data-demo')) {
    const ex = examplePlans[Number($('#example-plan')?.value) || 0];
    finance(getCar(ex.car), ex.input);
    $('#example-plan').value = String(examplePlans.indexOf(ex));
  } else if (b.hasAttribute('data-save')) saveQuote();
  else if (b.hasAttribute('data-export')) exportCsv();
  else if (b.dataset.delete) {
    if (confirm('¿Eliminar esta cotización?')) {
      try {
        await api('/api/quotes/' + b.dataset.delete, 'DELETE');
        saved = saved.filter((x) => x.id !== b.dataset.delete);
        comparison.delete(b.dataset.delete);
        count();
        savedPage();
      } catch (e) {
        notice(e.message);
      }
    }
  }
});
document.addEventListener(
  'error',
  (e) => {
    if (e.target instanceof HTMLImageElement && e.target.dataset.photo) {
      let img = e.target,
        id = img.dataset.photo,
        source = sources.find((s) => s.id === id);
      img.style.opacity = '.45';
      img.alt = 'Fotografía no disponible: ' + img.alt;
    }
  },
  true,
);
function authPage(view) {
  if (user) {
    location.hash = 'cuenta';
    return;
  }
  let reg = view === 'registro';
  main.innerHTML =
    '<section class="wrap access"><div class="access-visual">' +
    photo('drive', 'Automóvil en movimiento por una avenida', 'eager') +
    '<div class="access-caption"><span class="access-brand">vía<span>.</span></span><div><h2>Tu próximo auto empieza aquí.</h2><p>Guarda tus cotizaciones y retoma tu búsqueda cuando quieras.</p></div><small>Vía Motor / Mi cuenta</small></div></div><div class="access-content"><a href="#inicio" class="text-link back-home">Volver al inicio</a><div class="access-form"><div class="access-tabs"><a href="#login" aria-current="' +
    (!reg ? 'page' : 'false') +
    '">Iniciar sesión</a><a href="#registro" aria-current="' +
    (reg ? 'page' : 'false') +
    '">Crear cuenta</a></div><h1>' +
    (reg ? 'Crea tu cuenta' : 'Bienvenido a Vía') +
    '</h1><p>' +
    (reg
      ? 'Completa tus datos para guardar tus cotizaciones.'
      : 'Accede con el correo y contraseña de tu cuenta.') +
    '</p><form id="authForm">' +
    (reg
      ? '<label class="field">Nombre completo<input name="name" autocomplete="name" required maxlength="100" placeholder="Nombre y apellidos"></label>'
      : '') +
    '<label class="field">Correo electrónico<input name="email" type="email" autocomplete="email" required placeholder="nombre@correo.com"></label><label class="field">Contraseña<div class="password-wrap"><input name="password" type="password" autocomplete="' +
    (reg ? 'new-password' : 'current-password') +
    '" minlength="8" maxlength="128" required><button type="button" data-password-toggle aria-pressed="false">Mostrar</button></div>' +
    (reg ? '<small>Usa al menos 8 caracteres.</small>' : '') +
    '</label><div id="authError" role="alert"></div><button class="btn" type="submit">' +
    (reg ? 'Crear mi cuenta' : 'Ingresar') +
    '</button></form><p class="access-note">Tus cotizaciones son privadas y están vinculadas a tu cuenta.</p></div><a href="#ayuda" class="text-link access-help">Preguntas frecuentes</a></div></section>';
  $('#authForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    let f = e.target,
      b = f.querySelector('button[type=submit]');
    b.disabled = true;
    try {
      await api(reg ? '/api/register' : '/api/login', 'POST', Object.fromEntries(new FormData(f)));
      await loadAccount();
      if (pendingQuote) {
        let q = pendingQuote;
        pendingQuote = null;
        location.hash = 'financiamiento/' + (q.car || '');
        setTimeout(() => finance(getCar(q.car), q.p), 0);
        notice('Sesión iniciada. Ya puedes guardar tu cotización.');
      } else location.hash = 'guardados';
    } catch (e) {
      $('#authError').innerHTML = '<p class="error">' + esc(e.message) + '</p>';
    } finally {
      b.disabled = false;
    }
  });
}
function accountPage() {
  if (!user) {
    location.hash = 'login';
    return;
  }
  main.innerHTML =
    '<section class="wrap section"><div class="section-head"><div><h1 class="page-title">Mi cuenta</h1><p>' +
    esc(user.name) +
    ' / ' +
    esc(user.email) +
    '</p></div><button id="logout" class="btn outline">Cerrar sesión</button></div><div class="account-grid"><div class="form-panel"><h2>Datos de la cuenta</h2><div class="summary-line"><span>Nombre</span><strong>' +
    esc(user.name) +
    '</strong></div><div class="summary-line"><span>Correo</span><strong>' +
    esc(user.email) +
    '</strong></div><div class="account-links"><a class="text-link" href="#guardados">Mis cotizaciones</a><a class="text-link" href="#gestion">Área de gestión</a><a class="text-link" href="#catalogo">Ver vehículos</a></div></div><form class="form-panel" id="password-form"><h2>Cambiar contraseña</h2><label class="field">Contraseña actual<input type="password" name="current" autocomplete="current-password" required maxlength="128"></label><label class="field">Nueva contraseña<input type="password" name="password" autocomplete="new-password" minlength="8" maxlength="128" required></label><label class="field">Confirmar nueva contraseña<input type="password" name="confirm" autocomplete="new-password" minlength="8" maxlength="128" required></label><div id="password-error" role="alert"></div><button class="btn" type="submit">Actualizar contraseña</button></form></div></section>';
  $('#logout').onclick = async () => {
    try {
      await api('/api/logout', 'POST', {});
      await loadAccount();
      location.hash = 'inicio';
      notice('Sesión cerrada.');
    } catch (e) {
      notice(e.message);
    }
  };
  $('#password-form').onsubmit = async (e) => {
    e.preventDefault();
    let f = e.target,
      p = Object.fromEntries(new FormData(f));
    try {
      if (p.password !== p.confirm) throw Error('Las contraseñas no coinciden.');
      await api('/api/account/password', 'POST', { current: p.current, password: p.password });
      f.reset();
      $('#password-error').textContent = '';
      notice('Contraseña actualizada. Se cerraron las demás sesiones.');
    } catch (e) {
      $('#password-error').innerHTML = '<p class="error">' + esc(e.message) + '</p>';
    }
  };
}
window.addEventListener('hashchange', route);
Promise.all([api('/api/vehicles').then((x) => (cars = x)), loadAccount()])
  .catch((e) => {
    notice('No se pudo conectar con el servidor.');
    updateAccount();
  })
  .finally(route);
