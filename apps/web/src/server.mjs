import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { calculate } from '../../../packages/financial-engine/index.mjs';
import { openStore } from './db.mjs';

const root = fileURLToPath(new URL('../../../', import.meta.url)),
  pub = path.join(root, 'apps/web/public');
const types = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json',
  '.jpg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
};
const token = (req) =>
  req.headers.cookie
    ?.split(';')
    .map((s) => s.trim())
    .find((s) => s.startsWith('via_session='))
    ?.slice(12);
const cookie = (t) =>
  'via_session=' +
  t +
  '; Path=/; HttpOnly; SameSite=Strict; Max-Age=' +
  (t ? 604800 : 0) +
  (process.env.VIA_HTTPS === '1' ? '; Secure' : '');
const fields = [
  'currency',
  'price',
  'down',
  'term',
  'kind',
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
];
function quoteInput(b) {
  if (!b || typeof b !== 'object' || Array.isArray(b)) throw Error('Datos de crédito inválidos.');
  return Object.fromEntries(fields.filter((k) => Object.hasOwn(b, k)).map((k) => [k, b[k]]));
}
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function createServer({ file = path.join(root, 'data/via.sqlite') } = {}) {
  const store = openStore(file),
    attempts = new Map();
  const server = http.createServer(async (req, res) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    res.setHeader(
      'Content-Security-Policy',
      "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'",
    );
    const json = (status, data, headers = {}) => {
      res.writeHead(status, {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-store',
        ...headers,
      });
      res.end(JSON.stringify(data));
    };
    try {
      const u = new URL(req.url, 'http://localhost'),
        url = u.pathname,
        method = req.method;
      const read = async () => {
        if (!req.headers['content-type']?.startsWith('application/json'))
          throw Error('Se requiere JSON.');
        let b = '';
        for await (const c of req) {
          b += c;
          if (b.length > 50000) throw Error('Solicitud demasiado extensa.');
        }
        let data = JSON.parse(b);
        if (!data || typeof data !== 'object' || Array.isArray(data))
          throw Error('Solicitud inválida.');
        return data;
      };
      if (url.startsWith('/api/')) {
        if (
          !['GET', 'HEAD'].includes(method) &&
          (req.headers['sec-fetch-site'] === 'cross-site' ||
            (req.headers.origin &&
              !['http://' + req.headers.host, 'https://' + req.headers.host].includes(
                req.headers.origin,
              )))
        )
          return json(403, { error: 'Origen no permitido.' });
        if (url === '/api/vehicles' && method === 'GET') return json(200, store.vehicles());
        if (url === '/api/quote' && method === 'POST')
          return json(200, calculate(quoteInput(await read())));
        if (['/api/register', '/api/login'].includes(url) && method === 'POST') {
          const now = Date.now();
          for (const [k, v] of attempts) if (v.until <= now) attempts.delete(k);
          const key = req.socket.remoteAddress;
          let a = attempts.get(key) || { n: 0, until: now + 60000 };
          if (a.n >= 15) return json(429, { error: 'Demasiados intentos. Intenta en un minuto.' });
          a.n++;
          attempts.set(key, a);
          let b = await read(),
            user = url.endsWith('register') ? store.register(b) : store.login(b);
          store.logout(token(req));
          return json(200, { user }, { 'Set-Cookie': cookie(store.session(user)) });
        }
        if (url === '/api/logout' && method === 'POST') {
          store.logout(token(req));
          return json(200, { ok: true }, { 'Set-Cookie': cookie('') });
        }
        let user = store.user(token(req));
        if (url === '/api/me' && method === 'GET') return json(200, { user });
        if (!user) return json(401, { error: 'Inicia sesión para continuar.' });
        if (url === '/api/account/password' && method === 'POST') {
          store.changePassword(user.id, await read());
          return json(200, { ok: true }, { 'Set-Cookie': cookie(store.session(user)) });
        }
        const recordType = url.split('/')[2];
        if (['customers', 'inventory'].includes(recordType)) {
          if (method === 'GET' && url === '/api/' + recordType)
            return json(200, store.records(user.id, recordType));
          if (method === 'POST' && url === '/api/' + recordType)
            return json(200, store.record(user.id, recordType, await read()));
          if (method === 'DELETE' && uuid.test(url.split('/')[3] || ''))
            return store.deleteRecord(user.id, recordType, url.split('/')[3])
              ? json(200, { ok: true })
              : json(404, { error: 'Registro no encontrado.' });
        }
        if (url === '/api/quotes' && method === 'GET') return json(200, store.list(user.id));
        if (url === '/api/quotes' && method === 'POST') {
          let b = await read();
          if (b.car && (typeof b.car !== 'string' || !store.hasCar(b.car, user.id)))
            throw Error('Vehículo inválido.');
          if (b.id && !uuid.test(b.id)) throw Error('Identificador inválido.');
          return json(
            200,
            store.save(
              user.id,
              { id: b.id, car: b.car || null, customer: b.customer || null },
              calculate(quoteInput(b.p)),
            ),
          );
        }
        if (url.startsWith('/api/quotes/')) {
          const id = url.split('/').at(-1);
          if (method === 'GET') {
            let q = store.detail(user.id, id);
            return q ? json(200, q) : json(404, { error: 'Cotización no encontrada.' });
          }
          if (method === 'DELETE')
            return store.remove(user.id, id)
              ? json(200, { ok: true })
              : json(404, { error: 'Cotización no encontrada.' });
        }
        if (url === '/api/favorites' && method === 'GET')
          return json(200, store.getFavorites(user.id));
        if (url === '/api/favorites' && method === 'POST') {
          let b = await read();
          if (typeof b.car !== 'string' || !store.hasCar(b.car) || typeof b.on !== 'boolean')
            throw Error('Favorito inválido.');
          return json(200, store.setFavorite(user.id, b.car, b.on));
        }
        return json(404, { error: 'Ruta no encontrada.' });
      }
      if (!['GET', 'HEAD'].includes(method)) return json(405, { error: 'Método no permitido.' });
      let f;
      if (url === '/') f = path.join(pub, 'index.html');
      else if (
        [
          '/index.html',
          '/app.mjs',
          '/style.css',
          '/help.mjs',
          '/product.css',
          '/management.mjs',
          '/landing.mjs',
        ].includes(url)
      )
        f = path.join(pub, url.slice(1));
      else if (url === '/assets/sources.json') f = path.join(root, 'assets/sources.json');
      else if (
        /^\/assets\/(mazda|kia|toyota|hyundai|spark|rav4|interior|road|showroom|mazda-rear|drive)\.jpg$/.test(
          url,
        )
      )
        f = path.join(
          root,
          'assets',
          ['interior', 'road', 'showroom', 'mazda-rear', 'drive'].includes(
            url.split('/').at(-1).replace('.jpg', ''),
          )
            ? 'photography'
            : 'vehicles',
          url.split('/').at(-1),
        );
      else if (url === '/tokens.css') f = path.join(root, 'packages/design-system/tokens.css');
      else return json(404, { error: 'No encontrado.' });
      let data = await fs.readFile(f);
      res.writeHead(200, {
        'Content-Type': types[path.extname(f)] || 'application/octet-stream',
        'Cache-Control': 'no-cache',
      });
      res.end(method === 'HEAD' ? undefined : data);
    } catch (e) {
      if (res.headersSent) {
        res.destroy();
        return;
      }
      const technical = /SQLITE|constraint failed|ENOENT|EACCES/i.test(e.message);
      return json(req.url.startsWith('/api/') ? 400 : 404, {
        error: technical ? 'No se pudo completar la operación.' : e.message,
      });
    }
  });
  server.requestTimeout = 15000;
  server.headersTimeout = 10000;
  server.on('close', () => store.close());
  return server;
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url))
  createServer().listen(Number(process.env.PORT || 4173), '127.0.0.1', () =>
    console.log('Via Motor http://localhost:' + (process.env.PORT || 4173)),
  );
