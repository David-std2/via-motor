import { seedVehicles } from './catalog.mjs';
import { DatabaseSync } from 'node:sqlite';
import { scryptSync, randomBytes, timingSafeEqual, createHash, randomUUID } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { ACADEMIC_POLICY } from '../../../packages/financial-rules-pe/index.mjs';

export function openStore(file) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const db = new DatabaseSync(file);
  db.exec(`PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000;
 CREATE TABLE IF NOT EXISTS users(id TEXT PRIMARY KEY,email TEXT NOT NULL UNIQUE,name TEXT NOT NULL,password TEXT NOT NULL,created TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS sessions(token_hash TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,expires INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS vehicles(id TEXT PRIMARY KEY,details TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS quotes(id TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,car TEXT REFERENCES vehicles(id),created TEXT NOT NULL,updated TEXT NOT NULL,policy TEXT NOT NULL,input TEXT NOT NULL,result TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS favorites(user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,car TEXT NOT NULL REFERENCES vehicles(id),PRIMARY KEY(user_id,car));`);
  const transaction = (fn) => {
    db.exec('BEGIN IMMEDIATE');
    try {
      let value = fn();
      db.exec('COMMIT');
      return value;
    } catch (e) {
      db.exec('ROLLBACK');
      throw e;
    }
  };
  for (const c of seedVehicles)
    db.prepare(
      'INSERT INTO vehicles(id,details) VALUES(?,?) ON CONFLICT(id) DO UPDATE SET details=excluded.details',
    ).run(c.id, JSON.stringify(c));
  if (
    !db
      .prepare('PRAGMA foreign_key_list(quotes)')
      .all()
      .some((x) => x.table === 'vehicles')
  ) {
    transaction(() =>
      db.exec(`ALTER TABLE quotes RENAME TO quotes_old;
  CREATE TABLE quotes(id TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,car TEXT REFERENCES vehicles(id),created TEXT NOT NULL,updated TEXT NOT NULL,policy TEXT NOT NULL,input TEXT NOT NULL,result TEXT NOT NULL);
  INSERT INTO quotes SELECT id,user_id,(SELECT id FROM vehicles WHERE id=quotes_old.car),created,updated,policy,input,result FROM quotes_old;
  DROP TABLE quotes_old;`),
    );
  }
  if (
    !db
      .prepare('PRAGMA foreign_key_list(favorites)')
      .all()
      .some((x) => x.table === 'vehicles')
  ) {
    transaction(() =>
      db.exec(`ALTER TABLE favorites RENAME TO favorites_old;
  CREATE TABLE favorites(user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,car TEXT NOT NULL REFERENCES vehicles(id),PRIMARY KEY(user_id,car));
  INSERT INTO favorites SELECT user_id,car FROM favorites_old WHERE user_id IS NOT NULL AND car IN (SELECT id FROM vehicles);
  DROP TABLE favorites_old;`),
    );
  }
  db.exec(`CREATE INDEX IF NOT EXISTS quotes_user ON quotes(user_id,updated);
 CREATE INDEX IF NOT EXISTS sessions_user ON sessions(user_id);
 CREATE TABLE IF NOT EXISTS installments(quote_id TEXT NOT NULL REFERENCES quotes(id) ON DELETE CASCADE,period INTEGER NOT NULL CHECK(period>0),details TEXT NOT NULL,PRIMARY KEY(quote_id,period));
 PRAGMA user_version=2;`);
  db.exec(
    'CREATE TABLE IF NOT EXISTS customers(id TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,dni TEXT NOT NULL,details TEXT NOT NULL,UNIQUE(user_id,dni))',
  );
  if (
    !db
      .prepare('PRAGMA table_info(vehicles)')
      .all()
      .some((x) => x.name === 'owner_id')
  )
    db.exec('ALTER TABLE vehicles ADD COLUMN owner_id TEXT REFERENCES users(id) ON DELETE CASCADE');
  if (
    !db
      .prepare('PRAGMA table_info(quotes)')
      .all()
      .some((x) => x.name === 'customer_id')
  )
    db.exec(
      'ALTER TABLE quotes ADD COLUMN customer_id TEXT REFERENCES customers(id) ON DELETE SET NULL',
    );
  db.exec('PRAGMA user_version=3');
  const insertRow = db.prepare('INSERT INTO installments VALUES(?,?,?)');
  transaction(() => {
    for (const q of db
      .prepare(
        'SELECT id,result FROM quotes WHERE NOT EXISTS(SELECT 1 FROM installments WHERE quote_id=quotes.id)',
      )
      .all()) {
      for (const row of JSON.parse(q.result).rows) insertRow.run(q.id, row.t, JSON.stringify(row));
    }
  });
  if (db.prepare('PRAGMA foreign_key_check').all().length)
    throw Error('La base de datos contiene relaciones inválidas.');
  const hash = (x) => createHash('sha256').update(x).digest('hex');
  const passwordHash = (password, salt = randomBytes(16).toString('hex')) =>
    salt + ':' + scryptSync(password, salt, 64).toString('hex');
  const validPassword = (x) => typeof x === 'string' && x.length >= 8 && x.length <= 128;
  const publicUser = (u) => ({ id: u.id, name: u.name, email: u.email });
  const verify = (password, stored) => {
    if (typeof password !== 'string' || password.length > 128) return false;
    const [salt, expected] = (stored || '0'.repeat(32) + ':' + '0'.repeat(128)).split(':');
    return timingSafeEqual(
      Buffer.from(expected, 'hex'),
      Buffer.from(passwordHash(password, salt).split(':')[1], 'hex'),
    );
  };
  function register({ name, email, password }) {
    name = String(name || '').trim();
    email = String(email || '')
      .trim()
      .toLowerCase();
    if (
      !name ||
      name.length > 100 ||
      !/^\S+@\S+\.\S+$/.test(email) ||
      email.length > 254 ||
      !validPassword(password)
    )
      throw Error('Ingresa tu nombre, correo válido y contraseña de 8 a 128 caracteres.');
    if (db.prepare('SELECT id FROM users WHERE email=?').get(email))
      throw Error('Este correo ya está registrado.');
    let u = { id: randomUUID(), name, email };
    db.prepare('INSERT INTO users VALUES(?,?,?,?,?)').run(
      u.id,
      email,
      name,
      passwordHash(password),
      new Date().toISOString(),
    );
    return u;
  }
  function login({ email, password }) {
    let u = db.prepare('SELECT * FROM users WHERE email=?').get(
      String(email || '')
        .trim()
        .toLowerCase(),
    );
    if (!verify(password, u?.password) || !u) throw Error('Correo o contraseña incorrectos.');
    return publicUser(u);
  }
  function session(u) {
    let token = randomBytes(32).toString('hex');
    db.prepare('DELETE FROM sessions WHERE expires<=?').run(Date.now());
    db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(
      hash(token),
      u.id,
      Date.now() + 7 * 86400000,
    );
    return token;
  }
  function user(token) {
    if (!/^[a-f0-9]{64}$/.test(token || '')) return null;
    let u = db
      .prepare(
        'SELECT users.* FROM sessions JOIN users ON users.id=sessions.user_id WHERE token_hash=? AND expires>?',
      )
      .get(hash(token), Date.now());
    return u ? publicUser(u) : null;
  }
  function logout(token) {
    if (token) db.prepare('DELETE FROM sessions WHERE token_hash=?').run(hash(token));
  }
  function changePassword(uid, { current, password }) {
    let u = db.prepare('SELECT password FROM users WHERE id=?').get(uid);
    if (!verify(current, u?.password)) throw Error('La contraseña actual no es correcta.');
    if (!validPassword(password)) throw Error('Usa entre 8 y 128 caracteres.');
    if (current === password) throw Error('Elige una contraseña diferente.');
    transaction(() => {
      db.prepare('UPDATE users SET password=? WHERE id=?').run(passwordHash(password), uid);
      db.prepare('DELETE FROM sessions WHERE user_id=?').run(uid);
    });
  }
  function vehicles() {
    return db
      .prepare('SELECT details FROM vehicles WHERE owner_id IS NULL ORDER BY rowid')
      .all()
      .map((x) => JSON.parse(x.details));
  }
  function hasCar(id, uid = null) {
    return !!db
      .prepare('SELECT id FROM vehicles WHERE id=? AND (owner_id IS NULL OR owner_id=?)')
      .get(id, uid);
  }
  function records(uid, type) {
    return db
      .prepare(
        type === 'customers'
          ? 'SELECT details FROM customers WHERE user_id=? ORDER BY rowid DESC'
          : 'SELECT details FROM vehicles WHERE owner_id=? ORDER BY rowid DESC',
      )
      .all(uid)
      .map((x) => JSON.parse(x.details));
  }
  function record(uid, type, b) {
    const customer = type === 'customers',
      table = customer ? 'customers' : 'vehicles',
      owner = customer ? 'user_id' : 'owner_id';
    const str = (key, max = 100) => {
      const v = String(b[key] ?? '').trim();
      if (v.length > max) throw Error('El campo ' + key + ' es demasiado largo.');
      return v;
    };
    const id = b.id || randomUUID();
    if (
      b.id &&
      !db.prepare('SELECT id FROM ' + table + ' WHERE id=? AND ' + owner + '=?').get(id, uid)
    )
      throw Error('Registro no encontrado.');
    let value;
    if (customer) {
      const dni = str('dni', 8),
        first = str('first'),
        last = str('last'),
        email = str('email', 254),
        phone = str('phone', 30),
        address = str('address', 250),
        employer = str('employer'),
        income = b.income === '' || b.income == null ? null : Number(b.income);
      if (
        !first ||
        !last ||
        !/^\d{8}$/.test(dni) ||
        (email && !/^\S+@\S+\.\S+$/.test(email)) ||
        (income !== null && (!Number.isFinite(income) || income < 0 || income > 1e9))
      )
        throw Error('Revisa los nombres, DNI de 8 dígitos, correo e ingresos.');
      if (
        db.prepare('SELECT id FROM customers WHERE user_id=? AND dni=? AND id<>?').get(uid, dni, id)
      )
        throw Error('Ya existe un cliente con ese DNI.');
      value = { id, first, last, dni, email, phone, address, employer, income };
      if (b.id)
        db.prepare('UPDATE customers SET dni=?,details=? WHERE id=? AND user_id=?').run(
          dni,
          JSON.stringify(value),
          id,
          uid,
        );
      else
        db.prepare('INSERT INTO customers VALUES(?,?,?,?)').run(
          id,
          uid,
          dni,
          JSON.stringify(value),
        );
    } else {
      const brand = str('brand'),
        name = str('name'),
        version = str('version'),
        color = str('color'),
        plate = str('plate', 12).toUpperCase(),
        year = Number(b.year),
        price = Number(b.price),
        currency = str('currency'),
        type = str('type'),
        trans = str('trans'),
        fuel = str('fuel');
      if (
        !brand ||
        !name ||
        !Number.isInteger(year) ||
        year < 1990 ||
        year > 2099 ||
        !Number.isFinite(price) ||
        price <= 0 ||
        price > 1e8 ||
        !['PEN', 'USD'].includes(currency)
      )
        throw Error('Revisa marca, modelo, año, precio y moneda.');
      if (plate && records(uid, 'inventory').some((v) => v.plate === plate && v.id !== id))
        throw Error('La placa ya está registrada.');
      value = {
        id,
        brand,
        name,
        version,
        color,
        plate,
        year,
        price,
        currency,
        type,
        trans,
        fuel,
        available: b.available !== false,
        private: true,
        photo: '',
        gallery: [],
        desc: '',
      };
      if (b.id)
        db.prepare('UPDATE vehicles SET details=? WHERE id=? AND owner_id=?').run(
          JSON.stringify(value),
          id,
          uid,
        );
      else
        db.prepare('INSERT INTO vehicles(id,details,owner_id) VALUES(?,?,?)').run(
          id,
          JSON.stringify(value),
          uid,
        );
    }
    return value;
  }
  function deleteRecord(uid, type, id) {
    if (
      type === 'inventory' &&
      db.prepare('SELECT id FROM quotes WHERE car=? AND user_id=?').get(id, uid)
    )
      throw Error('El vehículo tiene cotizaciones asociadas. Puedes marcarlo como no disponible.');
    return (
      (type === 'customers'
        ? db.prepare('DELETE FROM customers WHERE id=? AND user_id=?')
        : db.prepare('DELETE FROM vehicles WHERE id=? AND owner_id=?')
      ).run(id, uid).changes > 0
    );
  }
  function hasCustomer(uid, id) {
    return !!db.prepare('SELECT id FROM customers WHERE id=? AND user_id=?').get(id, uid);
  }

  function item(x) {
    let r = JSON.parse(x.result);
    return {
      id: x.id,
      car: x.car || '',
      customer: x.customer_id || '',
      date: x.updated,
      p: JSON.parse(x.input),
      total: r.total,
      monthly: r.monthly,
      tcea: r.tcea,
      policy: x.policy,
    };
  }
  function list(uid) {
    return db
      .prepare('SELECT * FROM quotes WHERE user_id=? ORDER BY updated DESC')
      .all(uid)
      .map(item);
  }
  function detail(uid, id) {
    let x = db.prepare('SELECT * FROM quotes WHERE id=? AND user_id=?').get(id, uid);
    if (!x) return null;
    let r = JSON.parse(x.result);
    r.rows = db
      .prepare('SELECT details FROM installments WHERE quote_id=? ORDER BY period')
      .all(id)
      .map((v) => JSON.parse(v.details));
    return { ...item(x), result: r };
  }
  function save(uid, { id, car, customer }, r) {
    return transaction(() => {
      let now = new Date().toISOString();
      car = car || null;
      customer = customer || null;
      if (customer && !hasCustomer(uid, customer)) throw Error('Cliente no encontrado.');
      if (car && !hasCar(car, uid)) throw Error('Vehículo no encontrado.');
      if (id) {
        let old = db.prepare('SELECT id FROM quotes WHERE id=? AND user_id=?').get(id, uid);
        if (!old) throw Error('Cotización no encontrada.');
        db.prepare(
          'UPDATE quotes SET car=?,updated=?,policy=?,input=?,result=?,customer_id=? WHERE id=? AND user_id=?',
        ).run(
          car,
          now,
          ACADEMIC_POLICY.id,
          JSON.stringify(r.p),
          JSON.stringify(r),
          customer,
          id,
          uid,
        );
        db.prepare('DELETE FROM installments WHERE quote_id=?').run(id);
      } else {
        id = randomUUID();
        db.prepare(
          'INSERT INTO quotes(id,user_id,car,created,updated,policy,input,result,customer_id) VALUES(?,?,?,?,?,?,?,?,?)',
        ).run(
          id,
          uid,
          car,
          now,
          now,
          ACADEMIC_POLICY.id,
          JSON.stringify(r.p),
          JSON.stringify(r),
          customer,
        );
      }
      for (const row of r.rows) insertRow.run(id, row.t, JSON.stringify(row));
      return item(db.prepare('SELECT * FROM quotes WHERE id=? AND user_id=?').get(id, uid));
    });
  }
  function remove(uid, id) {
    return db.prepare('DELETE FROM quotes WHERE id=? AND user_id=?').run(id, uid).changes > 0;
  }
  function getFavorites(uid) {
    return db
      .prepare('SELECT car FROM favorites WHERE user_id=? ORDER BY car')
      .all(uid)
      .map((x) => x.car);
  }
  function setFavorite(uid, car, on) {
    if (on) db.prepare('INSERT OR IGNORE INTO favorites VALUES(?,?)').run(uid, car);
    else db.prepare('DELETE FROM favorites WHERE user_id=? AND car=?').run(uid, car);
    return getFavorites(uid);
  }
  return {
    register,
    login,
    session,
    user,
    logout,
    changePassword,
    list,
    detail,
    save,
    remove,
    getFavorites,
    setFavorite,
    vehicles,
    hasCar,
    records,
    record,
    deleteRecord,
    hasCustomer,
    close: () => db.close(),
  };
}
