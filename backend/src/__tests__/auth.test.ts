import request from 'supertest';
import { crearApp } from '../app';
import { obtenerBD, resetearBD } from '../db/database';

// Forzamos el modo test para que la BD use memoria en lugar de un archivo real
process.env.NODE_ENV = 'test';

const app = crearApp();

// Antes de cada test: reiniciamos la BD para que cada prueba empiece limpia
beforeEach(() => {
  resetearBD();
  obtenerBD();
});

// Después de todos los tests: cerramos la conexión con la BD
afterAll(() => {
  resetearBD();
});

describe('POST /api/auth/login', () => {
  it('retorna usuario al ingresar PIN correcto del admin por defecto', async () => {
    const respuesta = await request(app)
      .post('/api/auth/login')
      .send({ pin: '0000' });

    expect(respuesta.status).toBe(200);
    expect(respuesta.body.role).toBe('admin');
    expect(respuesta.body.name).toBe('Administrador');
  });

  it('retorna 401 con PIN incorrecto', async () => {
    const respuesta = await request(app)
      .post('/api/auth/login')
      .send({ pin: '9999' });

    expect(respuesta.status).toBe(401);
  });

  it('retorna 400 si el PIN tiene longitud incorrecta', async () => {
    const respuesta = await request(app)
      .post('/api/auth/login')
      .send({ pin: '12' });

    expect(respuesta.status).toBe(400);
  });
});

describe('POST /api/auth/users', () => {
  it('crea un vendedor correctamente', async () => {
    const respuesta = await request(app)
      .post('/api/auth/users')
      .send({ name: 'María', pin: '1234', role: 'vendor' });

    expect(respuesta.status).toBe(201);
    expect(respuesta.body.role).toBe('vendor');
  });

  it('el vendedor puede hacer login con su PIN', async () => {
    await request(app).post('/api/auth/users').send({ name: 'Juan', pin: '4321', role: 'vendor' });

    const respuesta = await request(app).post('/api/auth/login').send({ pin: '4321' });
    expect(respuesta.status).toBe(200);
    expect(respuesta.body.name).toBe('Juan');
  });

  it('rechaza rol inválido', async () => {
    const respuesta = await request(app)
      .post('/api/auth/users')
      .send({ name: 'Raro', pin: '1111', role: 'superadmin' });

    expect(respuesta.status).toBe(400);
  });
});
