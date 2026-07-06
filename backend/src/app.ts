import express from 'express';
import cors from 'cors';
import path from 'path';
import enrutadorAuth from './routes/auth';
import enrutadorProductos from './routes/products';
import enrutadorPedidos from './routes/orders';
import enrutadorReportes from './routes/reports';
import enrutadorSubidas from './routes/uploads';

// Ruta donde está el frontend compilado (para servirlo como archivos estáticos)
const FRONTEND_DIST = path.join(__dirname, '../../frontend/dist');
// Ruta donde se guardan las imágenes subidas por el usuario
const DIRECTORIO_SUBIDAS = path.join(__dirname, '../uploads');

/**
 * Crea y configura la aplicación Express.
 * Registra todos los middlewares y rutas del sistema.
 * Separamos la creación de la app del arranque del servidor para facilitar los tests.
 */
export function crearApp() {
  const app = express();

  // Permite peticiones desde otros orígenes (necesario durante el desarrollo con Vite)
  app.use(cors());
  // Permite leer el cuerpo de las peticiones en formato JSON
  app.use(express.json());

  // ── Rutas de la API ─────────────────────────────────────────────────────────
  app.use('/api/auth', enrutadorAuth);
  app.use('/api/products', enrutadorProductos);
  app.use('/api/orders', enrutadorPedidos);
  app.use('/api/reports', enrutadorReportes);
  app.use('/api/uploads', enrutadorSubidas);

  // Endpoint de salud: permite verificar rápidamente que el servidor está activo
  app.get('/api/health', (_solicitud, respuesta) => respuesta.json({ status: 'ok' }));

  // ── Archivos estáticos ──────────────────────────────────────────────────────
  // Sirve las imágenes subidas desde la carpeta /uploads
  app.use('/uploads', express.static(DIRECTORIO_SUBIDAS));
  // Sirve el frontend compilado (HTML, CSS, JS de React)
  app.use(express.static(FRONTEND_DIST));

  // Cualquier ruta no reconocida devuelve el index.html del frontend.
  // Esto permite que React Router maneje la navegación en el cliente.
  app.get('*path', (_solicitud, respuesta) => {
    respuesta.sendFile(path.join(FRONTEND_DIST, 'index.html'));
  });

  return app;
}
