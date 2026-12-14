// Public showroom and quick financing comparison.
export function renderLanding({ main, cars, card, photo, fmt, pct, api, esc, onConfigure }) {
  const featured = ['mazda', 'kia', 'toyota']
    .map((id) => cars.find((c) => c.id === id))
    .filter(Boolean);
  const selectOptions = cars
    .map(
      (c) =>
        `<option value="${esc(c.id)}">${esc(c.brand + ' ' + c.name)} / ${fmt(c.price, c.currency)}</option>`,
    )
    .join('');
  main.innerHTML = `
 <section class="hero home-hero">
  <div class="hero-copy">
   <p class="hero-kicker">Vehículos y financiamiento</p>
   <h1>Encuentra tu próximo auto.</h1>
   <p>Elige un modelo, calcula tus cuotas y compara las alternativas de crédito antes de tomar una decisión.</p>
   <div class="hero-actions"><a href="#catalogo" class="btn">Explorar vehículos</a><a href="#financiamiento" class="text-link">Simular financiamiento</a></div>
   <div class="hero-foot"><span>${cars.length} modelos en catálogo</span> Soles y dólares</div>
  </div>
  <div class="hero-photo">${photo('showroom', 'Toyota GR Supra en una sala de exposición', 'eager')}</div>
 </section>
 <section class="wrap section home-featured">
  <div class="section-head"><div><h2>Vehículos destacados</h2><p>Encuentra el modelo que se adapta a tu presupuesto.</p></div><a href="#catalogo" class="btn outline">Ver catálogo completo</a></div>
  <div class="catalog-grid">${featured.map(card).join('')}</div>
  <div class="browse-types"><span>Explorar por carrocería</span><div>${['SUV', 'Sedán', 'Hatchback'].map((t) => `<a href="#catalogo/${encodeURIComponent(t)}">${t}<small>${cars.filter((c) => c.type === t).length} modelos</small></a>`).join('')}</div></div>
 </section>
 <section class="home-estimator wrap" aria-labelledby="quick-title">
  <div class="estimator-heading"><div><h2 id="quick-title">¿Cuánto pagarías al mes?</h2><p>Compara dos modalidades para el mismo vehículo y plazo.</p></div><a href="#ayuda/formulas" class="text-link">Cómo se calculan las cuotas</a></div>
  <form id="quick-quote" class="estimator-fields">
   <label class="field">Vehículo<select name="vehicle">${selectOptions}</select></label>
   <label class="field">Cuota inicial (%)<input name="down" type="number" min="0" max="59" step="1" value="20" required></label>
   <label class="field">Plazo<select name="term"><option value="24">24 meses</option><option value="36" selected>36 meses</option><option value="48">48 meses</option></select></label>
   <button class="btn" type="submit">Calcular cuotas</button>
  </form>
  <div class="estimator-results" id="quick-results" aria-live="polite"><p>Calculando alternativas...</p></div>
  <p class="fine estimator-note">Ejemplo con TEA de 15%, desgravamen mensual de 0.049% y seguro vehicular anual de 0.30%. Sin otros gastos. La cuota final de Compra Inteligente es el 40% del precio.</p>
 </section>
 <section class="wrap section">
  <div class="editorial home-editorial">${photo('interior', 'Interior del Mazda CX-30')}<div class="editorial-copy"><h2>Elige cómo financiar tu auto</h2><p>Conoce la diferencia entre un crédito convencional y un plan con cuota final.</p><div class="plan-guide"><div><strong>Crédito convencional</strong><small>Amortiza el préstamo en cuotas mensuales hasta finalizar el plazo.</small></div><div><strong>Compra Inteligente</strong><small>Reserva parte del precio para un pago final y reduce la cuota regular.</small></div></div><a class="btn light" href="#financiamiento">Configurar mi crédito</a></div></div>
 </section>
 <section class="wrap section home-steps">
  <div class="section-head"><div><h2>De la búsqueda a tu cotización</h2><p>Consulta todas las condiciones en un mismo lugar.</p></div></div>
  <div class="steps-grid"><article><span>01</span><h3>Elige tu vehículo</h3><p>Revisa las fotografías, especificaciones y precios del catálogo.</p><a class="text-link" href="#catalogo">Buscar modelos</a></article><article><span>02</span><h3>Configura el crédito</h3><p>Ajusta la inicial, plazo, tasas, seguros y modalidad de pago.</p><a class="text-link" href="#financiamiento">Abrir simulador</a></article><article><span>03</span><h3>Guarda y compara</h3><p>Consulta los cronogramas y conserva tus cotizaciones en tu cuenta.</p><a class="text-link" href="#guardados">Mis cotizaciones</a></article></div>
 </section>
 <section class="wrap section home-showroom"><div class="showroom-feature">${photo('road', 'Automóviles en una carretera rodeada de árboles')}<div><h2>Compara antes de decidir</h2><p>Una cuota más baja no siempre significa pagar menos. Revisa la TCEA estimada, el importe del pago final y el total de tu financiamiento.</p><a href="#ayuda/formulas" class="text-link">Consultar metodología de cálculo</a></div></div></section>
 <section class="wrap section home-faq"><div class="section-head"><div><h2>Preguntas frecuentes</h2><p>Información útil antes de configurar un crédito vehicular.</p></div><a href="#ayuda" class="btn outline">Centro de ayuda</a></div><div class="home-faq-list">${[
   [
     '¿Qué diferencia hay entre TEA y TCEA?',
     'La TEA representa el interés anual. La TCEA estimada incorpora los costos ingresados y los flujos del crédito.',
   ],
   [
     '¿Qué es una cuota final?',
     'Es un pago adicional al término de las cuotas mensuales. Su importe se establece al configurar Compra Inteligente.',
   ],
   [
     '¿Puedo simular en soles y dólares?',
     'Sí. Los importes deben ingresarse en una sola moneda; el simulador no aplica conversiones cambiarias.',
   ],
   [
     '¿Cómo guardo mi cotización?',
     'Crea una cuenta o inicia sesión. Podrás recuperar y comparar las cotizaciones guardadas.',
   ],
 ]
   .map(
     ([q, a], i) =>
       `<article class="faq-item"><button type="button" class="faq-question" aria-expanded="false" aria-controls="home-faq-${i}"><span>${q}</span><span class="expand-mark" aria-hidden="true"></span></button><div class="faq-answer" id="home-faq-${i}" hidden><p>${a}</p></div></article>`,
   )
   .join('')}</div></section>
 <section class="wrap home-final"><div><h2>Configura tu próximo financiamiento</h2><p>Conoce las cuotas y el costo total antes de guardar tu cotización.</p></div><a href="#financiamiento" class="btn light">Iniciar simulación</a></section>`;
  const form = main.querySelector('#quick-quote'),
    out = main.querySelector('#quick-results');
  if (!cars.length) {
    out.textContent = 'No hay vehículos disponibles en el catálogo.';
    form.querySelector('button').disabled = true;
    return;
  }
  let sequence = 0;
  async function calculateQuick() {
    const version = ++sequence;
    if (!form.checkValidity()) {
      out.textContent = 'Revisa la cuota inicial y el plazo.';
      return;
    }
    const car = cars.find((c) => c.id === form.elements.vehicle.value);
    if (!car) return;
    const input = {
      price: car.price,
      currency: car.currency,
      down: Number(form.elements.down.value),
      term: Number(form.elements.term.value),
      kind: 'TEA',
      rate: 15,
      capitalization: 360,
      graceTotal: 0,
      gracePartial: 0,
      initialCosts: 0,
      life: 0.049,
      risk: 0.3,
      gps: 0,
      postage: 0,
      admin: 0,
      cok: 15,
    };
    const options = [
      { name: 'Crédito convencional', p: { ...input, balloon: 0 } },
      { name: 'Compra Inteligente', p: { ...input, balloon: 40 } },
    ];
    out.setAttribute('aria-busy', 'true');
    out.innerHTML = '<p>Calculando alternativas...</p>';
    try {
      const values = await Promise.all(options.map((x) => api('/api/quote', 'POST', x.p)));
      if (version !== sequence || !out.isConnected) return;
      out.innerHTML = values
        .map(
          (r, i) =>
            `<article class="estimate-option"><h3>${options[i].name}</h3><small>Cuota mensual estimada</small><strong class="estimate-payment">${fmt(r.monthly, r.p.currency)}</strong><dl><div><dt>Cuota inicial</dt><dd>${fmt(r.initial, r.p.currency)}</dd></div><div><dt>Cuota final</dt><dd>${fmt(r.final, r.p.currency)}</dd></div><div><dt>TCEA estimada</dt><dd>${pct(r.tcea)}</dd></div><div><dt>Total con cuota inicial</dt><dd>${fmt(r.outOfPocket, r.p.currency)}</dd></div></dl><button class="btn outline" type="button" data-quick-plan="${i}">Configurar este plan</button></article>`,
        )
        .join('');
      out
        .querySelectorAll('[data-quick-plan]')
        .forEach(
          (b) => (b.onclick = () => onConfigure(car, options[Number(b.dataset.quickPlan)].p)),
        );
    } catch (e) {
      if (version === sequence && out.isConnected) out.textContent = e.message;
    } finally {
      if (version === sequence && out.isConnected) out.removeAttribute('aria-busy');
    }
  }
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    calculateQuick();
  });
  form.addEventListener('change', calculateQuick);
  calculateQuick();
}
