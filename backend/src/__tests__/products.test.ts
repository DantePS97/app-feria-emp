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
 * Función auxiliar que crea un producto de prueba.
 * La reutilizamos en varios tests para no repetir código.
 */
async function crearProductoPrueba(nombre = 'Yogur', categoria = 'Yogures') {
  const respuesta = await request(app).post('/api/products').send({ name: nombre, category: categoria });
  return respuesta.body as { id: number };
}

/**
 * Función auxiliar que crea una variante de prueba para un producto.
 * Permite sobreescribir los valores por defecto con el parámetro overrides.
 */
async function crearVariantePrueba(productoId: number, overrides = {}) {
  const respuesta = await request(app)
    .post(`/api/products/${productoId}/variants`)
    .send({ name: 'Natural 500g', price: 350, stock: 10, ...overrides });
  return respuesta.body as { id: number };
}

describe('Gestión de productos', () => {
  it('crea un producto y aparece en el catálogo', async () => {
    await crearProductoPrueba('Yogur Natural');

    const respuesta = await request(app).get('/api/products');
    expect(respuesta.status).toBe(200);
    expect(respuesta.body).toHaveLength(1);
    expect(respuesta.body[0].name).toBe('Yogur Natural');
  });

  it('un producto inactivo no aparece en el catálogo del vendedor', async () => {
    const producto = await crearProductoPrueba();
    await request(app).patch(`/api/products/${producto.id}`).send({ is_active: 0 });

    const respuesta = await request(app).get('/api/products');
    expect(respuesta.body).toHaveLength(0);
  });

  it('un producto inactivo sí aparece en /all (admin)', async () => {
    const producto = await crearProductoPrueba();
    await request(app).patch(`/api/products/${producto.id}`).send({ is_active: 0 });

    const respuesta = await request(app).get('/api/products/all');
    expect(respuesta.body).toHaveLength(1);
  });

  it('crea una variante y tiene el stock inicial correcto', async () => {
    const producto = await crearProductoPrueba();
    await crearVariantePrueba(producto.id, { stock: 20 });

    const respuesta = await request(app).get('/api/products');
    expect(respuesta.body[0].variants[0].stock).toBe(20);
  });
});
