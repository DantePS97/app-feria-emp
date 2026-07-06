import Database from 'better-sqlite3';
import path from 'path';
import bcrypt from 'bcryptjs';

// Ruta del archivo de base de datos SQLite.
// En modo de prueba usamos una base de datos en memoria para no afectar los datos reales.
const BD_RUTA = process.env.NODE_ENV === 'test'
  ? ':memory:'
  : path.join(__dirname, '../../feria.db');

// Variable que almacena la conexión activa a la base de datos.
// Es undefined al inicio y se inicializa la primera vez que se llama a obtenerBD().
let bd: Database.Database;

/**
 * Cierra y destruye la conexión actual con la base de datos.
 * Se usa principalmente en los tests para limpiar el estado entre pruebas.
 */
export function resetearBD(): void {
  if (bd) {
    bd.close();
    (bd as unknown) = undefined;
  }
}

/**
 * Retorna la conexión activa a la base de datos.
 * Si todavía no existe, la crea, configura y ejecuta la inicialización del esquema.
 * Este patrón se llama "singleton": garantiza que haya una sola conexión en toda la app.
 */
export function obtenerBD(): Database.Database {
  if (!bd) {
    bd = new Database(BD_RUTA);
    // WAL (Write-Ahead Logging) mejora la performance de escrituras concurrentes.
    bd.pragma('journal_mode = WAL');
    // Activa la verificación de claves foráneas para mantener integridad referencial.
    bd.pragma('foreign_keys = ON');
    inicializarEsquema();
    crearAdminPorDefecto();
  }
  return bd;
}

/**
 * Crea todas las tablas de la base de datos si todavía no existen.
 * Usa CREATE TABLE IF NOT EXISTS para que sea seguro ejecutarlo múltiples veces.
 * Esta función define la estructura completa del sistema de datos de la feria.
 */
function inicializarEsquema(): void {
  const baseDatos = bd;

  baseDatos.exec(`
    -- Tabla de usuarios del sistema (administradores y vendedores)
    CREATE TABLE IF NOT EXISTS usuarios (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      nombre TEXT NOT NULL,
      pin_hash TEXT NOT NULL,
      rol TEXT NOT NULL CHECK(rol IN ('admin', 'vendor')),
      esta_activo INTEGER NOT NULL DEFAULT 1,
      creado_en TEXT NOT NULL DEFAULT (datetime('now'))
    );

    -- Tabla de productos del catálogo (ej: Yogur Natural, Queso Cremoso)
    CREATE TABLE IF NOT EXISTS productos (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      nombre TEXT NOT NULL,
      descripcion TEXT,
      categoria TEXT,
      url_imagen TEXT,
      esta_activo INTEGER NOT NULL DEFAULT 1,
      creado_en TEXT NOT NULL DEFAULT (datetime('now'))
    );

    -- Tabla de variantes de cada producto (ej: 500g, 1kg, sin azúcar)
    -- Cada variante tiene su propio precio y stock independiente.
    CREATE TABLE IF NOT EXISTS variantes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      producto_id INTEGER NOT NULL REFERENCES productos(id),
      nombre TEXT NOT NULL,
      precio REAL NOT NULL,
      stock INTEGER NOT NULL DEFAULT 0,
      esta_activo INTEGER NOT NULL DEFAULT 1,
      creado_en TEXT NOT NULL DEFAULT (datetime('now')),
      actualizado_en TEXT NOT NULL DEFAULT (datetime('now'))
    );

    -- Tabla de pedidos (ventas realizadas).
    -- Cada pedido tiene un número correlativo diario (numero_diario) para identificarlo fácilmente.
    CREATE TABLE IF NOT EXISTS pedidos (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      usuario_id INTEGER NOT NULL REFERENCES usuarios(id),
      numero_diario INTEGER NOT NULL,
      estado TEXT NOT NULL DEFAULT 'confirmed' CHECK(estado IN ('confirmed', 'voided')),
      metodo_pago TEXT NOT NULL CHECK(metodo_pago IN ('cash', 'transfer')),
      total REAL NOT NULL,
      notas TEXT,
      creado_en TEXT NOT NULL DEFAULT (datetime('now'))
    );

    -- Tabla de ítems que componen cada pedido.
    -- Guarda el precio unitario al momento de la venta para que no cambie si el precio sube después.
    CREATE TABLE IF NOT EXISTS items_pedido (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      pedido_id INTEGER NOT NULL REFERENCES pedidos(id),
      variante_id INTEGER NOT NULL REFERENCES variantes(id),
      cantidad INTEGER NOT NULL,
      precio_unitario REAL NOT NULL,
      subtotal REAL NOT NULL
    );

    -- Tabla que lleva la cuenta del número de pedido del día.
    -- Cada fecha tiene su propio contador que empieza desde 1.
    CREATE TABLE IF NOT EXISTS secuencia_diaria (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      fecha TEXT NOT NULL UNIQUE,
      ultimo_numero INTEGER NOT NULL DEFAULT 0
    );
  `);
}

/**
 * Inserta el usuario administrador por defecto si no existe ningún admin en la BD.
 * El PIN por defecto es "0000" — se recomienda cambiarlo en producción.
 * Se ejecuta solo una vez al iniciar el servidor por primera vez.
 */
function crearAdminPorDefecto(): void {
  const baseDatos = bd;
  const existente = baseDatos.prepare('SELECT id FROM usuarios WHERE rol = ?').get('admin');
  if (!existente) {
    // Encriptamos el PIN con bcrypt antes de guardarlo. Nunca se guarda el PIN en texto plano.
    const pin_hash = bcrypt.hashSync('0000', 10);
    baseDatos.prepare(
      'INSERT INTO usuarios (nombre, pin_hash, rol) VALUES (?, ?, ?)'
    ).run('Administrador', pin_hash, 'admin');
  }
}
