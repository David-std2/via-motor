const docs = [
  [
    'SBS',
    'Aprende sobre créditos',
    'Información sobre tasas, costo del crédito y decisiones de financiamiento.',
    'https://www.sbs.gob.pe/usuarios/aprende-con-la-sbs/aprende-sobre-creditos',
  ],
  [
    'SBS',
    'Comisiones y gastos',
    'Categorías autorizadas y conceptos asociados a servicios financieros.',
    'https://www.sbs.gob.pe/usuarios/informacion-financiera/categorias-y-denominaciones-de-las-comisiones',
  ],
  [
    'BBVA Perú',
    'Crédito vehicular',
    'Referencia externa de documentación de préstamos vehiculares.',
    'https://www.bbva.pe/personas/productos/prestamos/credito-vehicular/auto-nuevo.html',
  ],
  [
    'Scotiabank Perú',
    'Información del crédito vehicular',
    'Preguntas frecuentes, requisitos y documentos de la entidad.',
    'https://www.scotiabank.com.pe/personas/Prestamos/Creditos/Vehicular',
  ],
];
const questions = [
  [
    '¿Qué incluye la cuota mensual?',
    'Capital, intereses, desgravamen y los gastos periódicos que ingreses. La cuota regular puede diferir del pago durante la gracia o del último pago.',
  ],
  [
    '¿Cuál es la diferencia entre crédito convencional y Compra Inteligente?',
    'En el convencional se amortiza el saldo dentro del plazo. En Compra Inteligente se reserva una cuota final de mayor importe, pagadera en un período adicional.',
  ],
  [
    '¿Qué diferencia existe entre TEA y TCEA?',
    'La TEA expresa la tasa efectiva anual de interés. La TCEA estimada anualiza la tasa interna de retorno del flujo completo de la simulación, considerando los costos ingresados.',
  ],
  [
    '¿Qué sucede durante un período de gracia?',
    'En gracia total se capitaliza el interés regular; en gracia parcial se paga dicho interés sin amortizar capital. Los seguros y gastos configurados pueden seguir cobrándose.',
  ],
  [
    '¿Puedo cambiar la moneda?',
    'Sí. Introduce el precio y los gastos en la moneda seleccionada. Cambiar la moneda no convierte automáticamente los importes ni aplica un tipo de cambio.',
  ],
  [
    '¿La cuota final es igual al último pago?',
    'No necesariamente. El último pago puede incluir gastos periódicos además de la cuota final. Consulta el cronograma para verificarlo.',
  ],
  [
    '¿Cómo recupero una cotización?',
    'Inicia sesión, guarda la simulación y entra en Mis cotizaciones. Puedes recuperar sus condiciones, revisar los pagos y actualizarla.',
  ],
  [
    '¿Puedo adelantar pagos?',
    'El simulador presenta el cronograma pactado, sin recalcular pagos anticipados. Consulta a tu entidad por las opciones de prepago y sus efectos.',
  ],
];
const frac = (a, b) => '<mfrac><mrow>' + a + '</mrow><mrow>' + b + '</mrow></mfrac>',
  mi = (s) => '<mi>' + s + '</mi>',
  mn = (s) => '<mn>' + s + '</mn>',
  mo = (s) => '<mo>' + s + '</mo>',
  sup = (a, b) => '<msup><mrow>' + a + '</mrow><mrow>' + b + '</mrow></msup>',
  math = (s) =>
    '<div class="equation"><math display="block" xmlns="http://www.w3.org/1998/Math/MathML">' +
    s +
    '</math></div>',
  eq = mo('='),
  plus = mo('+'),
  minus = mo('-'),
  paren = (s) => mo('(') + s + mo(')'),
  one = mn(1);
const formulas = [
  [
    '01',
    'Tasas de interés',
    'Las tasas se convierten a períodos mensuales con base de 360 días. Si ingresas una TEA, se utiliza directamente.',
    math(
      mi('TEA') + eq + sup(paren(one + plus + frac(mi('TNA'), mi('m'))), mi('m')) + minus + one,
    ) +
      math(
        mi('TEM') + eq + sup(paren(one + plus + mi('TEA')), frac(mn(30), mn(360))) + minus + one,
      ),
    [
      ['TNA', 'Tasa nominal anual'],
      ['m', 'Capitalizaciones por año'],
      ['TEM', 'Tasa efectiva mensual'],
    ],
  ],
  [
    '02',
    'Monto del préstamo y cuota final',
    'La cuota inicial se descuenta del precio y los gastos iniciales financiados se suman al préstamo. El valor presente de la cuota final se separa del saldo regular.',
    math(mi('P') + eq + mi('PV') + minus + mi('CI') + plus + mi('C')) +
      math(
        mi('VP') +
          eq +
          frac(mi('CF'), sup(paren(one + plus + mi('TEM') + plus + mi('s')), mi('N') + plus + one)),
      ),
    [
      ['PV', 'Precio de venta'],
      ['CI', 'Cuota inicial'],
      ['C', 'Costos iniciales financiados'],
      ['CF', 'Cuota final'],
      ['s', 'Desgravamen mensual'],
      ['N', 'Períodos del plan'],
    ],
  ],
  [
    '03',
    'Cuota regular',
    'La anualidad vencida se calcula sobre el saldo regular al inicio de la amortización, después de los períodos de gracia. Si la tasa combinada es cero, se divide el saldo entre los períodos restantes.',
    math(
      mi('R') +
        eq +
        frac(
          mi('S') + mo('×') + mi('j'),
          one + minus + sup(paren(one + plus + mi('j')), minus + mi('n')),
        ),
    ) + math(mi('j') + eq + mi('TEM') + plus + mi('s')),
    [
      ['S', 'Saldo regular al inicio de amortización'],
      ['n', 'Períodos ordinarios restantes'],
      ['R', 'Cuota regular con desgravamen'],
    ],
  ],
  [
    '04',
    'Costo efectivo y valor actual',
    'La TIR se obtiene del flujo del préstamo y sus pagos; el VAN descuenta esos flujos al costo de oportunidad mensual.',
    math(mi('TCEA') + eq + sup(paren(one + plus + mi('TIR')), mn(12)) + minus + one) +
      math(
        mi('VAN') +
          eq +
          '<munderover><mo>&#8721;</mo><mrow><mi>t</mi><mo>=</mo><mn>0</mn></mrow><mi>L</mi></munderover>' +
          frac('<msub><mi>F</mi><mi>t</mi></msub>', sup(paren(one + plus + mi('k')), mi('t'))),
      ),
    [
      ['TIR', 'Tasa interna de retorno mensual'],
      ['F', 'Flujo del deudor'],
      ['k', 'COK mensual'],
      ['L', 'Último período de pago'],
    ],
  ],
];
export function helpMarkup(standalone = false) {
  return (
    '<section class="credit-help" id="credit-help"><div class="help-heading"><div><h2>Información del crédito</h2><p>Consulta cómo se calculan tus cuotas y revisa las condiciones de tu financiamiento.</p></div>' +
    (!standalone
      ? '<a class="text-link" href="#ayuda">Centro de ayuda</a>'
      : '<a class="text-link" href="#financiamiento">Ir al simulador</a>') +
    '</div><div class="help-tabs" role="tablist" aria-label="Información del crédito">' +
    [
      ['faq', 'Preguntas frecuentes'],
      ['formulas', 'Fórmulas de cálculo'],
      ['docs', 'Documentos y enlaces'],
    ]
      .map(
        ([id, title], i) =>
          '<button type="button" role="tab" aria-selected="' +
          !i +
          '" aria-controls="help-' +
          id +
          '" id="tab-' +
          id +
          '" data-help-tab="' +
          id +
          '" tabindex="' +
          (i ? -1 : 0) +
          '">' +
          title +
          '</button>',
      )
      .join('') +
    '</div><div role="tabpanel" aria-labelledby="tab-faq" id="help-faq" class="help-panel"><div class="faq-layout"><div><h3>Resuelve tus dudas</h3><p>Información sobre cuotas, tasas, seguros y cotizaciones.</p></div><div class="faq-list">' +
    questions
      .map(
        ([q, a], i) =>
          '<article class="faq-item"><button type="button" class="faq-question" aria-expanded="false" aria-controls="faq-' +
          i +
          '"><span>' +
          q +
          '</span><span class="expand-mark" aria-hidden="true"></span></button><div class="faq-answer" id="faq-' +
          i +
          '" hidden><p>' +
          a +
          '</p></div></article>',
      )
      .join('') +
    '</div></div></div><div role="tabpanel" aria-labelledby="tab-formulas" id="help-formulas" class="help-panel" hidden><div class="method-intro"><h3>Metodología de cálculo</h3><p>Cuotas mensuales vencidas, base 30/360. Las tasas de las fórmulas se expresan como decimales. Los resultados dependen de las condiciones ingresadas.</p></div>' +
    formulas
      .map(
        ([n, title, desc, eqs, vars]) =>
          '<article class="method-row"><div class="method-label"><span>' +
          n +
          '</span><h3>' +
          title +
          '</h3><p>' +
          desc +
          '</p></div><div class="method-math">' +
          eqs +
          '<dl>' +
          vars.map(([k, v]) => '<div><dt>' + k + '</dt><dd>' + v + '</dd></div>').join('') +
          '</dl></div></article>',
      )
      .join('') +
    '</div><div role="tabpanel" aria-labelledby="tab-docs" id="help-docs" class="help-panel" hidden><div class="method-intro"><h3>Documentos y recursos</h3><p>Consulta nuestra metodología y fuentes externas. Los documentos de terceros no son contratos ni condiciones de Vía Motor.</p></div>' +
    (!standalone
      ? '<div class="resource-row"><div><small>Tu cotización</small><h4>Resumen del financiamiento</h4><p>Imprime el resumen y cronograma o guárdalos como PDF.</p></div><button type="button" class="text-link" data-print>Imprimir resumen</button></div><div class="resource-row"><div><small>Tu cotización</small><h4>Cronograma de pagos</h4><p>Descarga los importes y flujos del crédito.</p></div><button type="button" class="text-link" data-export>Descargar CSV</button></div>'
      : '') +
    docs
      .map(
        ([org, title, desc, url]) =>
          '<div class="resource-row"><div><small>' +
          org +
          ' / Sitio externo</small><h4>' +
          title +
          '</h4><p>' +
          desc +
          '</p></div><a class="text-link" href="' +
          url +
          '" target="_blank" rel="noopener noreferrer">Consultar</a></div>',
      )
      .join('') +
    '</div></section>'
  );
}
export function activateHelp(tab) {
  const root = document.querySelector('#credit-help');
  if (!root) return;
  for (const b of root.querySelectorAll('[data-help-tab]')) {
    const active = b.dataset.helpTab === tab;
    b.setAttribute('aria-selected', String(active));
    b.tabIndex = active ? 0 : -1;
    document.getElementById(b.getAttribute('aria-controls')).hidden = !active;
  }
}
document.addEventListener('click', (e) => {
  const tab = e.target.closest('[data-help-tab]');
  if (tab) {
    activateHelp(tab.dataset.helpTab);
    return;
  }
  const q = e.target.closest('.faq-question');
  if (q) {
    const expanded = q.getAttribute('aria-expanded') === 'true';
    q.setAttribute('aria-expanded', String(!expanded));
    document.getElementById(q.getAttribute('aria-controls')).hidden = expanded;
  }
});
document.addEventListener('keydown', (e) => {
  let tab = e.target.closest('[data-help-tab]');
  if (!tab || !['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return;
  e.preventDefault();
  let all = [...tab.parentElement.querySelectorAll('button')],
    i = all.indexOf(tab),
    next =
      e.key === 'Home'
        ? 0
        : e.key === 'End'
          ? all.length - 1
          : (i + (e.key === 'ArrowRight' ? 1 : -1) + all.length) % all.length;
  activateHelp(all[next].dataset.helpTab);
  all[next].focus();
});
