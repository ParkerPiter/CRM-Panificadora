// Datos de prueba creados a través de la API, para que facturas, PDF, inventario
// y notificaciones queden igual que con el uso real. Solo para entornos locales.
// Uso (desde la raíz, con el backend arriba): node backend/scripts/demo-data.mjs
// Trabaja sobre los clientes y vendedores que crea la semilla del backend; no agrega clientes.
// Se puede repetir: no duplica productos ni ventas (un cliente que ya tiene ventas propias se salta).

const API = (process.env.DEMO_API_URL ?? 'http://localhost:3001').replace(/\/$/, '');
const PASSWORD = process.env.SEED_DEFAULT_PASSWORD ?? 'Panificadora123!';

if (!['localhost', '127.0.0.1'].includes(new URL(API).hostname)) {
  console.error(`Abortado: ${API} no es local. Este script solo carga datos de prueba.`);
  process.exit(1);
}

const LOW_STOCK_PRODUCT = {
  sku: 'PAN-INT-005',
  name: 'Pan Integral de Molde',
  description: 'Pan integral tajado 500g',
  unitPriceUsd: 3.1,
  taxRate: 0,
  currentStock: 8,
  minStockAlert: 20,
};

// Cada escenario toma el cliente número `n` (desde 0) del vendedor con ese nivel de crédito.
// `then`: qué pasa con la venta después de crearla.
//   NOTA_COMUN / NOTA_FISCAL  la aprueba Contabilidad       reject        la rechaza
//   pending                   queda por aprobar             editPending   pide edición, sin responder
//   editApproved              pide edición y se aprueba     (returnQty / review: devolución y su revisión)
const SCENARIOS = [
  { seller: 'alberto.santaella', level: 'CONTADO', n: 0, items: [['PAN-CAN-001', 20], ['PAN-FRA-002', 5]], then: 'NOTA_COMUN', returnQty: 2 },
  { seller: 'alberto.santaella', level: 'CONTADO', n: 1, items: [['PAN-CAN-001', 10]], then: 'pending' },
  { seller: 'alberto.santaella', level: 'CREDITO_7D', n: 0, items: [['PAN-FRA-002', 12], ['PAN-SAN-004', 6]], then: 'NOTA_FISCAL' },
  { seller: 'alberto.santaella', level: 'CREDITO_7D', n: 1, items: [['PAN-HAM-003', 4]], type: 'ADICIONAL', then: 'pending' },
  { seller: 'alberto.santaella', level: 'CREDITO_15D', n: 0, items: [['PAN-SAN-004', 8]], then: 'editPending' },
  { seller: 'alberto.santaella', level: 'CREDITO_15D', n: 1, items: [['PAN-CAN-001', 15]], then: 'reject' },
  { seller: 'emiro.garcia', level: 'CONTADO', n: 1, items: [['PAN-CAN-001', 30], ['PAN-HAM-003', 10]], then: 'NOTA_FISCAL', returnQty: 3, review: true },
  { seller: 'emiro.garcia', level: 'CREDITO_15D', n: 0, items: [['PAN-FRA-002', 20]], then: 'NOTA_COMUN' },
  { seller: 'emiro.garcia', level: 'CONTADO', n: 0, items: [['PAN-FRA-002', 3]], then: 'editApproved' },
  { seller: 'emiro.garcia', level: 'CREDITO_7D', n: 0, items: [['PAN-INT-005', 2]], type: 'ADICIONAL', then: 'pending' },
  { seller: 'leswi.sanchez', level: 'CREDITO_7D', n: 0, items: [['PAN-HAM-003', 8], ['PAN-SAN-004', 5]], then: 'NOTA_COMUN' },
  { seller: 'leswi.sanchez', level: 'CREDITO_7D', n: 1, items: [['PAN-HAM-003', 6]], then: 'pending' },
  { seller: 'leswi.sanchez', level: 'CONTADO', n: 0, items: [['PAN-SAN-004', 4]], then: 'pending' },
  { seller: 'lucas.blanco', level: 'CREDITO_15D', n: 0, items: [['PAN-FRA-002', 10], ['PAN-CAN-001', 10]], then: 'NOTA_FISCAL' },
  { seller: 'lucas.blanco', level: 'CREDITO_30D', n: 0, items: [['PAN-CAN-001', 12]], then: 'pending' },
  { seller: 'lucas.blanco', level: 'CONTADO', n: 0, items: [['PAN-CAN-001', 6]], then: 'NOTA_COMUN' },
];

// PNG de 1x1 usado como comprobante de pago de las ventas de contado.
const PROOF_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64'
);

async function request(path, { method = 'GET', token, json, form } = {}) {
  const headers = {};
  if (token) headers.authorization = `Bearer ${token}`;
  if (json) headers['content-type'] = 'application/json';

  for (;;) {
    const response = await fetch(`${API}${path}`, {
      method,
      headers,
      body: json ? JSON.stringify(json) : form,
    });
    // El backend limita peticiones por minuto: esperar y repetir.
    if (response.status === 429) {
      console.log('  límite de peticiones alcanzado, esperando 60 s...');
      await new Promise((resolve) => setTimeout(resolve, 60_000));
      continue;
    }
    const body = await response.json().catch(() => null);
    if (!response.ok) {
      throw new Error(`${method} ${path} → ${response.status} ${JSON.stringify(body)}`);
    }
    return body;
  }
}

const call = async (path, options) => (await request(path, options))?.data;

/** Todas las páginas de un listado (100 por página, el máximo del backend). */
async function callAll(path, options) {
  const rows = [];
  for (let page = 1; ; page++) {
    const body = await request(`${path}${path.includes('?') ? '&' : '?'}per_page=100&page=${page}`, options);
    rows.push(...body.data);
    if (page >= body.meta.total_pages) return rows;
  }
}

async function login(identifier) {
  const data = await call('/api/auth/login', {
    method: 'POST',
    json: { identifier, password: PASSWORD },
  });
  return { token: data.accessToken, id: data.user.id };
}

async function main() {
  const admin = await login('superadmin');
  const accounting = await login('contabilidad');
  const asAdmin = { token: admin.token };
  const asAccounting = { token: accounting.token };
  const created = { productos: 0, ventas: 0, facturas: 0, devoluciones: 0, tickets: 0, omitidos: 0 };

  let products = await callAll('/api/products', asAdmin);
  // Un SKU repetido sobrescribe el producto, así que solo se crea si no existe.
  if (!products.some((product) => product.sku === LOW_STOCK_PRODUCT.sku)) {
    await call('/api/products', { ...asAdmin, method: 'POST', json: LOW_STOCK_PRODUCT });
    products = await callAll('/api/products', asAdmin);
    created.productos++;
  }
  const productId = (sku) => {
    const product = products.find((item) => item.sku === sku);
    if (!product) throw new Error(`Falta el producto ${sku}: ¿corrió la semilla del backend?`);
    return product.id;
  };

  const clients = await callAll('/api/clients', asAdmin);
  const sellers = {};
  for (const username of new Set(SCENARIOS.map((scenario) => scenario.seller))) {
    sellers[username] = await login(username);
  }

  for (const scenario of SCENARIOS) {
    const seller = sellers[scenario.seller];
    const candidates = clients.filter(
      (client) => client.sellerId === seller.id && client.creditLevel?.code === scenario.level
    );
    const client = candidates[scenario.n];
    if (!client) {
      console.log(`  sin cliente ${scenario.level} #${scenario.n} para ${scenario.seller}: se omite`);
      created.omitidos++;
      continue;
    }

    // Un cliente con ventas propias ya tiene su escenario cargado (la semilla le crea una venta inicial SEED-INIT).
    const previous = await call(`/api/sales?clientId=${client.id}&per_page=100`, asAdmin);
    if (previous.some((sale) => !sale.saleCode.startsWith('SEED-INIT-'))) continue;

    const asSeller = { token: seller.token };
    const isCash = !client.creditLevel.creditDays;
    const items = scenario.items.map(([sku, quantity]) => ({ productId: productId(sku), quantity }));
    const sale = await call('/api/sales', {
      ...asSeller,
      method: 'POST',
      json: {
        clientId: client.id,
        saleType: scenario.type ?? 'REGULAR',
        // Contado exige comprobante al crear; el archivo se sube a continuación.
        paymentProofUrl: isCash ? 'pendiente-de-carga' : null,
        items,
      },
    });
    created.ventas++;

    if (isCash) {
      const form = new FormData();
      form.append('file', new Blob([PROOF_PNG], { type: 'image/png' }), 'comprobante-demo.png');
      await call(`/api/sales/${sale.id}/proof`, { ...asSeller, method: 'POST', form });
    }

    if (scenario.then === 'NOTA_COMUN' || scenario.then === 'NOTA_FISCAL') {
      await call(`/api/sales/${sale.id}/approve`, {
        ...asAccounting,
        method: 'POST',
        json: { decision: 'APPROVE', invoiceType: scenario.then },
      });
      created.facturas++;
    } else if (scenario.then === 'reject') {
      await call(`/api/sales/${sale.id}/approve`, {
        ...asAccounting,
        method: 'POST',
        json: { decision: 'REJECT' },
      });
    } else if (scenario.then === 'editPending' || scenario.then === 'editApproved') {
      const request = await call(`/api/sales/${sale.id}/edit-request`, {
        ...asSeller,
        method: 'POST',
        json: { reason: 'El cliente pidió cambiar las cantidades antes del despacho.' },
      });
      if (scenario.then === 'editApproved') {
        await call(`/api/edit-requests/${request.id}/decision`, {
          ...asAccounting,
          method: 'PATCH',
          json: { decision: 'APROBADA' },
        });
      }
    }

    if (scenario.returnQty) {
      const entry = await call('/api/returns', {
        ...asSeller,
        method: 'POST',
        json: {
          saleId: sale.id,
          clientId: client.id,
          reason: 'Producto en mal estado',
          notes: 'Devolución de prueba',
          items: [{ productId: items[0].productId, quantity: scenario.returnQty }],
        },
      });
      created.devoluciones++;
      if (scenario.review) {
        await call(`/api/returns/${entry.id}/review`, { ...asAccounting, method: 'PATCH' });
      }
    }
  }

  // Los tickets no se pueden consultar por API: se crea uno solo en la primera carga.
  if (created.ventas === SCENARIOS.length) {
    await call('/api/support', {
      token: sellers['alberto.santaella'].token,
      method: 'POST',
      json: {
        title: 'Error',
        message: 'Ticket de prueba: al subir la foto desde el teléfono tarda demasiado.',
      },
    });
    created.tickets++;
  }

  console.log('Creado en esta ejecución:', created);
  console.log(
    `Usuarios: superadmin, contabilidad, ${Object.keys(sellers).join(', ')} (clave: ${process.env.SEED_DEFAULT_PASSWORD ? 'SEED_DEFAULT_PASSWORD' : PASSWORD})`
  );
}

main().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
