// Private workspace for the signed-in user; it never modifies the public catalog.
export function createManagement({ main, api, esc, fmt, notify, refresh, authenticated }) {
  const definitions = {
    customers: {
      title: 'Clientes',
      singular: 'cliente',
      description: 'Registra los clientes que deseas asociar a tus cotizaciones.',
      fields: [
        ['first', 'Nombres', 'text', true],
        ['last', 'Apellidos', 'text', true],
        ['dni', 'DNI', 'text', true],
        ['email', 'Correo electrónico', 'email'],
        ['phone', 'Teléfono', 'tel'],
        ['address', 'Dirección', 'text'],
        ['employer', 'Empleador', 'text'],
        ['income', 'Ingresos mensuales (S/)', 'number'],
      ],
    },
    inventory: {
      title: 'Vehículos',
      singular: 'vehículo',
      description: 'Administra tu inventario privado y úsalo en el simulador.',
      fields: [
        ['brand', 'Marca', 'text', true],
        ['name', 'Modelo', 'text', true],
        ['year', 'Año', 'number', true],
        ['version', 'Versión', 'text'],
        ['color', 'Color', 'text'],
        ['plate', 'Placa', 'text'],
        ['price', 'Precio de venta', 'number', true],
        ['currency', 'Moneda', 'select', true, ['PEN', 'USD']],
        ['type', 'Carrocería', 'select', true, ['SUV', 'Sedán', 'Hatchback', 'Pickup', 'Otro']],
        ['trans', 'Transmisión', 'select', true, ['Automática', 'Manual']],
        [
          'fuel',
          'Combustible',
          'select',
          true,
          ['Gasolina', 'Diésel', 'Híbrido', 'Eléctrico', 'Otro'],
        ],
        ['available', 'Disponibilidad', 'select', true, ['Disponible', 'No disponible']],
      ],
    },
  };
  let generation = 0;
  const nav = (active) =>
    `<nav class="management-nav" aria-label="Gestión"><a href="#gestion" ${active === 'overview' ? 'aria-current="page"' : ''}>Resumen</a><a href="#gestion/clientes" ${active === 'customers' ? 'aria-current="page"' : ''}>Clientes</a><a href="#gestion/vehiculos" ${active === 'inventory' ? 'aria-current="page"' : ''}>Vehículos</a><a href="#guardados">Cotizaciones</a></nav>`;
  const frame = (active, body) =>
    `<section class="wrap section management"><div class="section-head"><div><h1 class="page-title">Área de gestión</h1><p>Organiza tus clientes, vehículos y operaciones de financiamiento.</p></div><a class="btn outline" href="#financiamiento">Nueva cotización</a></div>${nav(active)}${body}</section>`;
  const field = ([key, label, type, required, choices], item) => {
    const value =
      key === 'available'
        ? item.available === false
          ? 'No disponible'
          : 'Disponible'
        : (item[key] ?? '');
    return `<label class="field">${label}${type === 'select' ? `<select name="${key}">${choices.map((v) => `<option ${v === value ? 'selected' : ''}>${v}</option>`).join('')}</select>` : `<input type="${type}" name="${key}" value="${esc(value)}" ${required ? 'required' : ''} ${type === 'number' ? 'min="0" step="' + (key === 'year' ? '1' : '.01') + '"' : ''} ${key === 'dni' ? 'inputmode="numeric" maxlength="8" pattern="[0-9]{8}"' : ''}>`}</label>`;
  };
  async function show(arg) {
    if (!authenticated()) {
      location.hash = 'login';
      return;
    }
    const version = ++generation;
    const active =
      arg === 'clientes' ? 'customers' : arg === 'vehiculos' ? 'inventory' : 'overview';
    main.innerHTML = frame(active, '<p>Cargando información...</p>');
    try {
      const [customers, vehicles, quotes] = await Promise.all([
        api('/api/customers'),
        api('/api/inventory'),
        api('/api/quotes'),
      ]);
      if (version !== generation || !location.hash.startsWith('#gestion')) return;
      if (active === 'overview') {
        main.innerHTML = frame(
          active,
          `<div class="management-summary"><a href="#gestion/clientes"><small>Clientes registrados</small><strong>${customers.length}</strong><span>Ver clientes</span></a><a href="#gestion/vehiculos"><small>Vehículos propios</small><strong>${vehicles.length}</strong><span>Ver inventario</span></a><a href="#guardados"><small>Cotizaciones</small><strong>${quotes.length}</strong><span>Ver cotizaciones</span></a></div><section class="management-intro"><h2>Gestiona una operación</h2><p>Registra un cliente y un vehículo o selecciona uno del catálogo. Configura el crédito, consulta su cronograma y guarda la cotización vinculada.</p><a class="text-link" href="#financiamiento">Ir al simulador</a></section>`,
        );
        return;
      }
      const def = definitions[active],
        items = active === 'customers' ? customers : vehicles;
      const headers =
        active === 'customers'
          ? ['Cliente', 'DNI', 'Contacto', 'Ingresos mensuales']
          : ['Vehículo', 'Año / placa', 'Precio', 'Estado'];
      function rows(list) {
        return list
          .map((x) => {
            const values =
              active === 'customers'
                ? [
                    x.first + ' ' + x.last,
                    x.dni,
                    x.email || x.phone || 'Sin contacto',
                    x.income == null ? 'Sin registrar' : fmt(x.income),
                  ]
                : [
                    x.brand + ' ' + x.name,
                    x.year + (x.plate ? ' / ' + x.plate : ''),
                    fmt(x.price, x.currency),
                    x.available ? 'Disponible' : 'No disponible',
                  ];
            return `<tr>${values.map((v) => '<td>' + esc(v) + '</td>').join('')}<td class="record-actions">${active === 'inventory' && x.available ? '<a class="text-link" href="#financiamiento/' + x.id + '">Cotizar</a>' : ''}<button type="button" data-edit="${x.id}" class="text-link">Editar</button><button type="button" data-remove="${x.id}" class="text-link danger-link">Eliminar</button></td></tr>`;
          })
          .join('');
      }
      main.innerHTML = frame(
        active,
        `<div class="section-head management-heading"><div><h2>${def.title}</h2><p>${def.description}</p></div><button id="new-record" class="btn">Registrar ${def.singular}</button></div><div class="management-filter"><label class="field">Buscar<input id="record-search" placeholder="Buscar por nombre o identificación"></label><span id="record-count">${items.length} registros</span></div><div class="management-table"><table><thead><tr>${headers.map((h) => '<th scope="col">' + h + '</th>').join('')}<th scope="col">Acciones</th></tr></thead><tbody id="record-rows">${rows(items)}</tbody></table><p class="empty-records" id="records-empty" ${items.length ? 'hidden' : ''}>No hay registros para mostrar.</p></div><dialog id="record-dialog" class="record-dialog"><form id="record-form"><div class="section-head"><h2 id="record-title"></h2><button type="button" id="close-record" class="text-link">Cerrar</button></div><div class="fields" id="record-fields"></div><div id="record-error" role="alert"></div><div class="dialog-actions"><button class="btn outline" type="button" id="cancel-record">Cancelar</button><button class="btn" type="submit">Guardar registro</button></div></form></dialog>`,
      );
      const get = (id) => document.getElementById(id);
      const dialog = get('record-dialog'),
        form = get('record-form');
      let editing = null;
      function open(item = {}) {
        editing = item.id || null;
        get('record-title').textContent = (editing ? 'Editar ' : 'Registrar ') + def.singular;
        get('record-fields').innerHTML = def.fields.map((f) => field(f, item)).join('');
        get('record-error').textContent = '';
        dialog.showModal();
      }
      get('new-record').onclick = () => open();
      get('close-record').onclick = get('cancel-record').onclick = () => dialog.close();
      get('record-search').oninput = (e) => {
        const q = e.target.value.toLowerCase();
        const list = items.filter((x) => Object.values(x).join(' ').toLowerCase().includes(q));
        get('record-rows').innerHTML = rows(list);
        get('record-count').textContent = list.length + ' registros';
        get('records-empty').hidden = !!list.length;
      };
      get('record-rows').onclick = async (e) => {
        const button = e.target.closest('button');
        if (!button) return;
        if (button.dataset.edit) open(items.find((x) => x.id === button.dataset.edit));
        if (button.dataset.remove && confirm('¿Eliminar este registro?')) {
          try {
            await api('/api/' + active + '/' + button.dataset.remove, 'DELETE');
            await refresh();
            notify('Registro eliminado.');
            show(arg);
          } catch (error) {
            notify(error.message);
          }
        }
      };
      form.onsubmit = async (e) => {
        e.preventDefault();
        const data = Object.fromEntries(new FormData(form));
        if (editing) data.id = editing;
        if (active === 'inventory') data.available = data.available === 'Disponible';
        const submit = form.querySelector('[type=submit]');
        submit.disabled = true;
        try {
          await api('/api/' + active, 'POST', data);
          dialog.close();
          await refresh();
          notify('Registro guardado.');
          show(arg);
        } catch (error) {
          get('record-error').textContent = error.message;
        } finally {
          submit.disabled = false;
        }
      };
    } catch (error) {
      if (version === generation && location.hash.startsWith('#gestion'))
        main.innerHTML = frame(active, '<p class="error">' + esc(error.message) + '</p>');
    }
  }
  return { show };
}
