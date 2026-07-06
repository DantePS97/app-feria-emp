import { obtenerBD } from './db/database';
import { crearApp } from './app';

// Puerto donde escucha el servidor. Se puede configurar con la variable de entorno PORT.
const PUERTO = process.env.PORT ?? 3001;

// Inicializamos la base de datos antes de arrancar el servidor.
// Esto crea las tablas y el admin por defecto si no existen.
obtenerBD();

const app = crearApp();

// Arranca el servidor y escucha peticiones en el puerto configurado.
app.listen(PUERTO, () => {
  console.log(`Servidor corriendo en http://localhost:${PUERTO}`);
  console.log(`Admin por defecto → PIN: 0000`);
});
