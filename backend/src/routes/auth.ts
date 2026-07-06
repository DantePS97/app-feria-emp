import { Router, Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import { obtenerBD } from '../db/database';

// El enrutador agrupa todas las rutas relacionadas con autenticación y usuarios.
const enrutador = Router();

/**
 * POST /api/auth/login
 * Autentica a un usuario comparando el PIN ingresado con los PINs guardados en la BD.
 * No se guarda el PIN en texto plano: se compara con el hash usando bcrypt.
 * Devuelve los datos básicos del usuario si el PIN es correcto.
 */
enrutador.post('/login', (solicitud: Request, respuesta: Response) => {
  const { pin } = solicitud.body as { pin: string };

  // Validación básica: el PIN debe existir y tener exactamente 4 caracteres
  if (!pin || pin.length !== 4) {
    respuesta.status(400).json({ error: 'PIN inválido' });
    return;
  }

  const bd = obtenerBD();

  // Cargamos todos los usuarios activos para comparar el PIN con cada uno.
  // No podemos filtrar por PIN directamente porque está encriptado.
  const usuarios = bd.prepare('SELECT * FROM usuarios WHERE esta_activo = 1').all() as Array<{
    id: number; nombre: string; pin_hash: string; rol: string;
  }>;

  // bcrypt.compareSync compara el PIN ingresado con el hash guardado de forma segura
  const usuario = usuarios.find(u => bcrypt.compareSync(pin, u.pin_hash));

  if (!usuario) {
    respuesta.status(401).json({ error: 'PIN incorrecto' });
    return;
  }

  // Solo devolvemos los datos necesarios, nunca el pin_hash
  respuesta.json({ id: usuario.id, name: usuario.nombre, role: usuario.rol });
});

/**
 * GET /api/auth/users
 * Devuelve la lista de todos los usuarios del sistema (activos e inactivos).
 * Solo el administrador debería poder acceder a este endpoint.
 */
enrutador.get('/users', (_solicitud: Request, respuesta: Response) => {
  const bd = obtenerBD();
  const usuarios = bd.prepare('SELECT id, nombre as name, rol as role, esta_activo as is_active FROM usuarios ORDER BY id').all();
  respuesta.json(usuarios);
});

/**
 * POST /api/auth/users
 * Crea un nuevo usuario (vendedor o administrador) con un PIN encriptado.
 * El PIN nunca se guarda en texto plano — siempre se usa bcrypt.
 */
enrutador.post('/users', (solicitud: Request, respuesta: Response) => {
  const { name, pin, role } = solicitud.body as { name: string; pin: string; role: string };

  // Verificamos que llegaron todos los campos obligatorios
  if (!name || !pin || !role) {
    respuesta.status(400).json({ error: 'Faltan campos obligatorios' });
    return;
  }

  // Solo se permiten dos roles en el sistema
  if (!['admin', 'vendor'].includes(role)) {
    respuesta.status(400).json({ error: 'Rol inválido' });
    return;
  }

  // Encriptamos el PIN antes de guardarlo en la base de datos
  const pin_hash = bcrypt.hashSync(pin, 10);
  const bd = obtenerBD();
  const resultado = bd.prepare(
    'INSERT INTO usuarios (nombre, pin_hash, rol) VALUES (?, ?, ?)'
  ).run(name, pin_hash, role) as { lastInsertRowid: number };

  respuesta.status(201).json({ id: resultado.lastInsertRowid, name, role });
});

/**
 * PATCH /api/auth/users/:id/toggle
 * Activa o desactiva un usuario sin eliminarlo de la base de datos.
 * Un usuario inactivo no puede iniciar sesión.
 */
enrutador.patch('/users/:id/toggle', (solicitud: Request, respuesta: Response) => {
  const bd = obtenerBD();
  const usuario = bd.prepare('SELECT * FROM usuarios WHERE id = ?').get(solicitud.params.id) as { esta_activo: number } | undefined;

  if (!usuario) {
    respuesta.status(404).json({ error: 'Usuario no encontrado' });
    return;
  }

  // Invertimos el estado: si estaba activo (1) pasa a 0, y viceversa
  bd.prepare('UPDATE usuarios SET esta_activo = ? WHERE id = ?').run(usuario.esta_activo ? 0 : 1, solicitud.params.id);
  respuesta.json({ ok: true });
});

export default enrutador;
