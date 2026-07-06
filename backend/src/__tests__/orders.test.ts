import request from 'supertest';
import { crearApp } from '../app';
import { obtenerBD, resetearBD } from '../db/database';

// Forzamos el modo test para usar BD en memoria
process.env.NODE_ENV = 'test';

const app = crearApp();

// Antes de cada test: reiniciamos la BD para que cada prueba empiece limpia
beforeEach(() => {
  resetearBD();
  obtenerBD();
});

// Después de todos los tests: cerramos la conexión
afterAll(() => {
  resetearBD();
});

/**
 * Función auxiliar que prepara los datos mínimos para poder crear un pedido:
 * un producto con una variante que tiene stock disponible.
 * Retorna los IDs para usarlos en los tests.
 */
async function prepararDatos() {
  const producto = await request(app).post('/api/products').send({ name: 'Yogur', category: 'Yogures' });
  const variante = await request(app)
    .post(`/api/products/${producto.body.id}/variants`)
    .send({ name: 'Natural 500g', price: 350, stock: 5 });
  return { productoId: producto.body.id as number, varianteId: variante.body.id as number };
}

describe('Creación de pedidos — reglas de negocio', () => {
  it('crea un pedido y descuenta el stock correctamente', async () => {
    const { varianteId } = await prepararDatos();

    const respuesta = await request(app).post('/api/orders').send({
      user_id: 1,
      items: [{ variant_id: varianteId, quantity: 2 }],
      payment_method: 'cash',
    });

    expect(respuesta.status).toBe(201);
    // 2 unidades × $350 = $700
    expect(respuesta.body.total).toBe(700);

    // Verificamos que el stock se descontó: 5 - 2 = 3
    const productos = await request(app).get('/api/products');
    expect(productos.body[0].variants[0].stock).toBe(3);
  });

  it('RN-02: no permite vender más stock del disponible', async () => {
    const { varianteId } = await prepararDatos();

    const respuesta = await request(app).post('/api/orders').send({
      user_id: 1,
      items: [{ variant_id: varianteId, quantity: 99 }], // Stock disponible: 5
      payment_method: 'cash',
    });

    expect(respuesta.status).toBe(400);
    expect(respuesta.body.error).toMatch(/stock/i);
  });

  it('RN-01: no permite crear un pedido sin ítems', async () => {
    const respuesta = await request(app).post('/api/orders').send({
      user_id: 1,
      items: [], // Lista vacía → debe fallar
      payment_method: 'cash',
    });

    expect(respuesta.status).toBe(400);
  });

  it('asigna número correlativo diario (#001, #002...)', async () => {
    const { varianteId } = await prepararDatos();

    const cuerpo = {
      user_id: 1,
      items: [{ variant_id: varianteId, quantity: 1 }],
      payment_method: 'cash' as const,
    };

    const primero = await request(app).post('/api/orders').send(cuerpo);
    const segundo = await request(app).post('/api/orders').send(cuerpo);

    // El primer pedido del día debe ser el #1, el segundo el #2
    expect(primero.body.daily_number).toBe(1);
    expect(segundo.body.daily_number).toBe(2);
  });

  it('guarda el precio al momento de la venta (precio_unitario inmutable)', async () => {
    const { varianteId, productoId } = await prepararDatos();

    // Creamos el pedido con precio inicial de $350
    const resultadoPedido = await request(app).post('/api/orders').send({
      user_id: 1,
      items: [{ variant_id: varianteId, quantity: 1 }],
      payment_method: 'transfer',
    });

    // Cambiamos el precio de la variante DESPUÉS de crear el pedido
    await request(app).patch(`/api/products/variants/${varianteId}`).send({ price: 9999 });

    // El pedido original debe mantener el precio original ($350), no el nuevo ($9999)
    const pedido = await request(app).get(`/api/orders/${resultadoPedido.body.order_id}`);
    expect(pedido.body.items[0].unit_price).toBe(350);

    void productoId;
  });

  it('RN-03: solo admin puede anular un pedido (verificación básica)', async () => {
    const { varianteId } = await prepararDatos();

    const resultadoPedido = await request(app).post('/api/orders').send({
      user_id: 1,
      items: [{ variant_id: varianteId, quantity: 1 }],
      payment_method: 'cash',
    });

    // Anulamos el pedido con el PIN de admin
    const respuestaAnulacion = await request(app)
      .patch(`/api/orders/${resultadoPedido.body.order_id}/void`)
      .send({ admin_pin: '0000' });

    expect(respuestaAnulacion.status).toBe(200);

    // Verificamos que el estado cambió a 'voided'
    const pedido = await request(app).get(`/api/orders/${resultadoPedido.body.order_id}`);
    expect(pedido.body.status).toBe('voided');
  });
});

describe('Reportes del día', () => {
  it('el resumen refleja ventas confirmadas correctamente', async () => {
    const { varianteId } = await prepararDatos();

    // Creamos dos pedidos: uno en efectivo y otro por transferencia ($350 cada uno)
    await request(app).post('/api/orders').send({
      user_id: 1,
      items: [{ variant_id: varianteId, quantity: 1 }],
      payment_method: 'cash',
    });
    await request(app).post('/api/orders').send({
      user_id: 1,
      items: [{ variant_id: varianteId, quantity: 1 }],
      payment_method: 'transfer',
    });

    const respuesta = await request(app).get('/api/reports/summary');
    // $350 + $350 = $700 en total
    expect(respuesta.body.totals.revenue).toBe(700);
    expect(respuesta.body.totals.cash).toBe(350);
    expect(respuesta.body.totals.transfer).toBe(350);
  });
});
