import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import { createServer } from '../../apps/web/src/server.mjs';
const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'via-browser-')),
  server = createServer({ file: path.join(temp, 'test.sqlite') });
await new Promise((r) => server.listen(0, '127.0.0.1', r));
let base = 'http://127.0.0.1:' + server.address().port,
  edge = process.env.EDGE_PATH || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  proc = spawn(
    edge,
    [
      '--headless=new',
      '--disable-gpu',
      '--no-first-run',
      '--remote-debugging-port=0',
      '--user-data-dir=' + path.join(temp, 'profile'),
      '--window-size=1440,1000',
      'about:blank',
    ],
    { stdio: 'ignore' },
  );
let ws;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function until(fn, desc) {
  for (let i = 0; i < 100; i++) {
    try {
      let v = await fn();
      if (v) return v;
    } catch {}
    await sleep(100);
  }
  throw Error('Timeout: ' + desc);
}
try {
  const port = await until(
    () => fs.readFileSync(path.join(temp, 'profile', 'DevToolsActivePort'), 'utf8').split('\n')[0],
    'Edge',
  );
  let pages = await fetch('http://127.0.0.1:' + port + '/json/list').then((r) => r.json());
  ws = new WebSocket(pages.find((x) => x.type === 'page').webSocketDebuggerUrl);
  await new Promise((r, j) => {
    ws.onopen = r;
    ws.onerror = j;
  });
  let i = 0,
    pending = new Map(),
    errors = [];
  ws.onmessage = (e) => {
    let m = JSON.parse(e.data);
    if (m.id) {
      let p = pending.get(m.id);
      if (p) {
        pending.delete(m.id);
        m.error ? p.reject(Error(m.error.message)) : p.resolve(m.result);
      }
    } else if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.text);
  };
  function send(method, params = {}) {
    return new Promise((resolve, reject) => {
      let id = ++i;
      pending.set(id, { resolve, reject });
      ws.send(JSON.stringify({ id, method, params }));
    });
  }
  async function evalJs(expression) {
    let r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (r.exceptionDetails) throw Error(r.exceptionDetails.text);
    return r.result.value;
  }
  async function wait(expression) {
    return until(() => evalJs(expression), expression);
  }
  async function nav(hash) {
    await evalJs('location.hash=' + JSON.stringify(hash));
    await sleep(200);
  }
  async function click(sel) {
    await evalJs('document.querySelector(' + JSON.stringify(sel) + ').click()');
  }
  async function setField(k, v) {
    await evalJs(
      'document.querySelector("[name="+ ' + JSON.stringify(k) + ' +"]").value=' + JSON.stringify(v),
    );
  }
  async function screenshot(name) {
    if (process.env.VIA_SCREENSHOTS !== '1') return;
    await evalJs('document.fonts.ready');
    await evalJs('document.getElementById("toast").style.display="none"');
    await sleep(450);
    let shot = await send('Page.captureScreenshot', { format: 'png' });
    fs.mkdirSync('docs/screenshots', { recursive: true });
    fs.writeFileSync('docs/screenshots/' + name + '.png', Buffer.from(shot.data, 'base64'));
  }
  await send('Runtime.enable');
  await send('Page.enable');
  await send('Page.navigate', { url: base + '/#catalogo' });
  await wait('document.querySelectorAll(".vehicle").length===6');
  await wait(
    '[...document.querySelectorAll(".vehicle img")].every(x=>x.complete&&x.naturalWidth>0)',
  );
  assert.equal(await evalJs('document.querySelector("#managementLink").hidden'), true);
  console.log('PASS catalog 6 images');
  await screenshot('catalogo');
  await nav('inicio');
  await wait('document.querySelector(".hero-photo img")?.naturalWidth>0');
  await screenshot('inicio');
  await wait('document.querySelectorAll(".estimate-option").length===2');
  await evalJs(
    'document.querySelector("#quick-quote [name=vehicle]").value="spark";document.querySelector("#quick-quote [name=vehicle]").dispatchEvent(new Event("change",{bubbles:true}))',
  );
  await wait('document.querySelector(".estimate-payment")?.textContent.includes("S/")');
  const quick = await evalJs('document.querySelectorAll(".estimate-payment")[1].textContent');
  await evalJs('document.querySelector(".home-estimator").scrollIntoView({block:"start"})');
  await screenshot('comparador-inicio');
  await click('[data-quick-plan="1"]');
  await wait('document.querySelector(".monthly")?.textContent=== ' + JSON.stringify(quick));
  assert.equal(await evalJs('document.querySelector("[name=balloon]").value'), '40');
  assert.equal(await evalJs('document.querySelector("[name=kind]").value'), 'TEA');
  await nav('inicio');
  await wait('document.querySelector(".home-faq")!==null');
  await click('.home-faq .faq-question');
  assert.equal(await evalJs('document.querySelector("#home-faq-0").hidden'), false);
  await evalJs('document.querySelector(".home-showroom").scrollIntoView({block:"start"})');
  await wait('document.querySelector(".showroom-feature img").naturalWidth>0');
  await screenshot('inicio-ayuda');
  await click('.browse-types a[href="#catalogo/SUV"]');
  await wait('document.querySelectorAll(".vehicle").length===4');
  await click('[data-filter="Todos"]');
  await nav('vehiculo/mazda');
  await wait('document.querySelectorAll("[data-gallery]").length===3');
  await click('[data-gallery="mazda-rear"]');
  await wait('document.querySelector("#gallery img").naturalWidth>0');
  console.log('PASS landing comparison transfer, categories, FAQs and additional gallery');

  await nav('catalogo');
  await wait('document.querySelectorAll(".vehicle").length===6');
  await click('[data-filter="Sedán"]');
  await wait('document.querySelectorAll(".vehicle").length===1');
  await click('[data-filter="Todos"]');
  await click('[data-fav="spark"]');
  await click('[data-filter="Favoritos"]');
  await wait('document.querySelectorAll(".vehicle").length===1');
  console.log('PASS filters and guest favorite');
  await nav('vehiculo/spark');
  await wait('document.querySelector(".detail-info h1").textContent.includes("Spark")');
  await click('.detail-info a.btn');
  await wait('document.querySelector(".monthly")!==null');
  await click('[data-demo]');
  await wait('document.querySelector(".monthly")?.textContent.includes("410.16")');
  await wait('document.querySelector("tbody").rows.length===37');
  assert.match(await evalJs('document.querySelector(".metrics").textContent'), /20.7856%/);
  console.log('PASS demo simulation 37 rows, payment 410.16, TCEA 20.7856%');
  await screenshot('financiamiento');
  await evalJs('document.querySelector(".finance-summary").scrollIntoView({block:"start"})');
  await screenshot('cronograma');
  await evalJs('window.scrollTo(0,0)');
  await click('[data-table="detail"]');
  assert.ok(await evalJs('document.querySelector("thead tr").cells.length>=20'));
  assert.equal(await evalJs('document.querySelector("tbody tr td").textContent'), '0');
  if (process.env.VIA_SCREENSHOTS === '1') {
    await evalJs(
      'document.querySelector(".schedule-block").scrollIntoView({block:"start",behavior:"instant"})',
    );
    await screenshot('cronograma-detallado');
    // Capture all 20 columns at their actual rendered size.
    const tableWidth = await evalJs('document.querySelector("#payment-table").scrollWidth');
    await send('Emulation.setDeviceMetricsOverride', {
      width: Math.max(2800, tableWidth + 220),
      height: 1000,
      deviceScaleFactor: 1,
      mobile: false,
    });
    await evalJs(
      'document.querySelector("#schedule").closest(".wrap").style.maxWidth="none";document.querySelector(".schedule-block").scrollIntoView({block:"start",behavior:"instant"})',
    );
    await sleep(400);
    assert.ok(
      await evalJs(
        'document.querySelector("#payment-table").scrollWidth <= document.querySelector("#payment-table").clientWidth+1',
      ),
    );
    const clip = await evalJs(
      'JSON.stringify((()=>{const b=document.querySelector(".schedule-block").getBoundingClientRect();return {x:b.left+scrollX,y:b.top+scrollY,width:b.width,height:b.height,scale:1}})())',
    );
    const wide = await send('Page.captureScreenshot', {
      format: 'png',
      captureBeyondViewport: true,
      clip: JSON.parse(clip),
    });
    fs.writeFileSync('docs/screenshots/cronograma-ampliado.png', Buffer.from(wide.data, 'base64'));
    await evalJs('document.querySelector("#schedule").closest(".wrap").style.maxWidth=""');
    await send('Emulation.clearDeviceMetricsOverride');
  }
  await click('[data-table="summary"]');
  await evalJs(
    'document.querySelector(".schedule-block").scrollIntoView({block:"start",behavior:"instant"})',
  );
  await screenshot('cronograma-pagos');

  await click('.advanced-toggle');
  assert.equal(await evalJs('document.querySelector("#advanced-fields").hidden'), false);
  await click('.faq-question');
  assert.equal(await evalJs('document.querySelector("#faq-0").hidden'), false);
  await click('[data-help-tab="formulas"]');
  assert.ok(await evalJs('document.querySelectorAll("math").length>=7'));
  await click('[data-help-tab="docs"]');
  assert.equal(await evalJs('document.querySelectorAll("#help-docs a[target=_blank]").length'), 4);
  console.log('PASS full schedule, advanced fields, FAQs, MathML and sources');
  await nav('ayuda/formulas');
  await wait('document.querySelector("#help-formulas").hidden===false');
  await screenshot('formulas');
  await click('[data-help-tab="faq"]');
  await click('.faq-question');
  await screenshot('preguntas');
  await nav('financiamiento/spark');
  await wait('document.querySelector(".monthly")!==null');
  await click('[data-demo]');
  await wait('document.querySelector(".monthly")?.textContent.includes("410.16")');
  await click('[data-save]');
  await wait('document.querySelector("#authForm")!==null');
  await screenshot('acceso');
  await nav('registro');
  await wait('document.querySelector("[name=name]")!==null');
  await setField('name', 'Alex Rivera');
  await setField('email', 'browser@example.test');
  await setField('password', 'StrongBrowser123');
  await click('[data-password-toggle]');
  assert.equal(await evalJs('document.querySelector("[name=password]").type'), 'text');
  await click('[data-password-toggle]');
  await click('#authForm button[type=submit]');
  await wait('document.querySelector(".monthly")?.textContent.includes("410.16")');
  await click('[data-save]');
  await wait('document.querySelector("#savedCount").textContent.includes("1")');
  await nav('guardados');
  await wait('document.querySelectorAll(".saved-item").length===1');
  await click('.saved-item a.btn');
  await wait('document.querySelector(".monthly")?.textContent.includes("410.16")');
  console.log('PASS registration, preserve draft, save and reopen');
  await nav('cuenta');
  await wait('document.querySelector("#logout")!==null');
  await click('#logout');
  await wait('document.querySelector("#accountLink").textContent==="Iniciar sesión"');
  await nav('login');
  await wait('document.querySelector("#authForm")!==null');
  await setField('email', 'browser@example.test');
  await setField('password', 'StrongBrowser123');
  await click('[data-password-toggle]');
  assert.equal(await evalJs('document.querySelector("[name=password]").type'), 'text');
  await click('[data-password-toggle]');
  await click('#authForm button[type=submit]');
  await wait('document.querySelectorAll(".saved-item").length===1');
  console.log('PASS logout, login, persisted quote');
  await nav('financiamiento/spark');
  await wait('document.querySelector(".monthly")!==null');
  await evalJs('document.querySelector("[name=plan][value=normal]").click()');
  await wait(
    'document.querySelector(".monthly")!==null&&document.querySelector("[data-save]")&&!document.querySelector("[data-save]").disabled',
  );
  await click('[data-save]');
  await wait('document.querySelector("#savedCount").textContent.includes("2")');
  await nav('guardados');
  await wait('document.querySelectorAll(".saved-item").length===2');
  await click('[data-compare]');
  await evalJs('document.querySelectorAll("[data-compare]")[1].click()');
  await click('#compare-action');
  await wait('document.querySelector(".comparison-page")!==null');
  assert.ok(
    await evalJs(
      'document.querySelector(".compare-table").textContent.includes("Compra Inteligente")&&document.querySelector(".compare-table").textContent.includes("Convencional")',
    ),
  );
  await screenshot('comparacion');
  console.log('PASS compare two persisted quotes');
  await wait('document.querySelector("#managementLink").hidden===false');
  await click('#managementLink');
  await wait('document.querySelector(".management-summary")!==null');
  await nav('gestion/clientes');
  await wait('document.querySelector("#new-record")!==null');
  await click('#new-record');
  await setField('first', 'María');
  await setField('last', 'Rivera');
  await setField('dni', '12345678');
  await setField('email', 'maria@example.test');
  await setField('income', '3500');
  await click('#record-form [type=submit]');
  await wait('document.querySelector("#record-rows")?.textContent.includes("María Rivera")');
  await screenshot('clientes');
  await click('[data-edit]');
  await setField('first', 'María Elena');
  await click('#record-form [type=submit]');
  await wait('document.querySelector("#record-rows")?.textContent.includes("María Elena")');
  await nav('gestion/vehiculos');
  await wait('document.querySelector("#new-record")!==null');
  await click('#new-record');
  await setField('brand', 'Toyota');
  await setField('name', 'Yaris');
  await setField('year', '2024');
  await setField('price', '65000');
  await setField('plate', 'AAA123');
  await click('#record-form [type=submit]');
  await wait('document.querySelector("#record-rows")?.textContent.includes("Toyota Yaris")');
  await screenshot('inventario');
  await click('#record-rows a');
  await wait('document.querySelector(".monthly")!==null');
  await evalJs(
    'document.querySelector("[name=customer]").selectedIndex=1;document.querySelector("[name=customer]").dispatchEvent(new Event("change",{bubbles:true}))',
  );
  await wait(
    'document.querySelector("[data-save]")&&!document.querySelector("[data-save]").disabled',
  );
  await click('[data-save]');
  await wait('document.querySelector("#savedCount").textContent.includes("3")');
  await nav('guardados');
  await wait('document.querySelector(".saved-grid")?.textContent.includes("María Elena Rivera")');
  await nav('gestion');
  await wait('document.querySelector(".management-summary")!==null');
  await screenshot('gestion');
  console.log('PASS private management, create and edit customer, inventory, linked quote');
  await nav('financiamiento');
  await wait('document.querySelector("#example-plan")!==null');
  for (const [index, rate] of [
    [1, '20.6847%'],
    [2, '15.6580%'],
    [3, '17.7234%'],
  ]) {
    await evalJs('document.querySelector("#example-plan").value=' + JSON.stringify(String(index)));
    await click('[data-demo]');
    await wait(
      'document.querySelector(".metrics")?.textContent.includes(' + JSON.stringify(rate) + ')',
    );
  }
  console.log('PASS all four reference examples in UI');

  await nav('financiamiento/spark');
  await wait('document.querySelector(".monthly")!==null');
  await click('[data-demo]');
  await wait('document.querySelector(".monthly")?.textContent.includes("410.16")');
  await setField('term', 0);
  await click('#quote button[type=submit]');
  await evalJs(
    'document.querySelector("#quote").dispatchEvent(new Event("submit",{cancelable:true,bubbles:true}))',
  );
  await wait('document.querySelector("#error").textContent.length>0');
  console.log('PASS invalid input');
  await nav('catalogo');
  await wait('document.querySelector(".filter-tabs")!==null');
  await click('[data-filter="Todos"]');
  await wait('document.querySelectorAll(".vehicle").length===6');
  await send('Emulation.setDeviceMetricsOverride', {
    width: 390,
    height: 844,
    deviceScaleFactor: 1,
    mobile: true,
  });
  await sleep(300);
  console.log(
    'MOBILE',
    await evalJs(
      'JSON.stringify({w:innerWidth,sw:document.documentElement.scrollWidth,overflow:[...document.querySelectorAll("body *")].filter(e=>e.getBoundingClientRect().right>innerWidth+1).map(e=>[e.tagName,e.className,e.getBoundingClientRect().right]).slice(0,15)})',
    ),
  );
  assert.ok(await evalJs('document.documentElement.scrollWidth<=innerWidth+1'));
  console.log('PASS mobile overflow');
  await nav('financiamiento/spark');
  await wait('document.querySelector(".monthly")!==null');
  await click('[data-help-tab="formulas"]');
  assert.ok(await evalJs('document.documentElement.scrollWidth<=innerWidth+1'));
  await nav('ayuda/docs');
  await wait('document.querySelector("#help-docs").hidden===false');
  assert.ok(await evalJs('document.documentElement.scrollWidth<=innerWidth+1'));
  console.log('PASS mobile financial documentation');
  await nav('inicio');
  await wait('document.querySelectorAll(".estimate-option").length===2');
  assert.ok(await evalJs('document.documentElement.scrollWidth<=innerWidth+1'));
  console.log('PASS mobile landing');
  assert.deepEqual(errors, []);
  console.log('PASS no uncaught JS exceptions');
} finally {
  ws?.close();
  proc.kill();
  await new Promise((r) => server.close(r));
  await sleep(300);
  try {
    fs.rmSync(temp, { recursive: true, force: true });
  } catch {}
}
