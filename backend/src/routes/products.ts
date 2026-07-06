import { Router, Request, Response } from 'express';
import { obtenerBD } from '../db/database';

// El enrutador agrupa todas las rutas relacionadas con productos y variantes.
const enrutador = Router();

/**
 * GET /api/products
 * Devuelve todos los productos activos con sus variantes disponibles.
 * Solo muestra lo que está visible en el catálogo (esta_activo = 1).
 * Usado por los vendedores para ver qué pueden vender.
 */
enrutador.get('/', (_solicitud: Request, respuesta: Response) => {
  const bd = obtenerBD();

  // json_group_array y json_object son funciones de SQLite que construyen JSON directamente en la consulta.
  // Esto nos evita hacer múltiples consultas para obtener las variantes de cada producto.
  const productos = bd.prepare(`
    SELECT p.*, json_group_array(
      json_object(
        'id', v.id,
        'name', v.nombre,
        'price', v.precio,
        'stock', v.stock,
        'is_active', v.esta_activo
      )
    ) as variants
    FROM productos p
    LEFT JOIN variantes v ON v.producto_id = p.id
    WHERE p.esta_activo = 1
    GROUP BY p.id
    ORDER BY p.nombre
  `).all() as Array<{ variants: string }>;

  // El resultado de json_group_array viene como texto, hay que convertirlo a objeto JS.
  // Filtramos los casos donde no hay variantes (id === null por el LEFT JOIN vacío).
  const parseados = productos.map(p => ({
    ...p,
    variants: JSON.parse(p.variants).filter((v: { id: number | null }) => v.id !== null)
  }));

  respuesta.json(parseados);
});

/**
 * GET /api/products/all
 * Devuelve TODOS los productos, incluyendo los inactivos.
 * Solo el administrador debería ver este listado completo.
 */
enrutador.get('/all', (_solicitud: Request, respuesta: Response) => {
  const bd = obtenerBD();
  const productos = bd.prepare(`
    SELECT p.*, json_group_array(
      json_object(
        'id', v.id,
        'name', v.nombre,
        'price', v.precio,
        'stock', v.stock,
        'is_active', v.esta_activo
      )
    ) as variants
    FROM productos p
    LEFT JOIN variantes v ON v.producto_id = p.id
    GROUP BY p.id
    ORDER BY p.nombre
  `).all() as Array<{ variants: string }>;

  const parseados = productos.map(p => ({
    ...p,
    variants: JSON.parse(p.variants).filter((v: { id: number | null }) => v.id !== null)
  }));

  respuesta.json(parseados);
});

/**
 * POST /api/products
 * Crea un nuevo producto en el catálogo.
 * Solo el nombre es obligatorio; descripción, categoría e imagen son opcionales.
 */
enrutador.post('/', (solicitud: Request, respuesta: Response) => {
  const { name, description, category, image_url } = solicitud.body as {
    name: string; description?: string; category?: string; image_url?: string;
  };

  if (!name) {
    respuesta.status(400).json({ error: 'El nombre es obligatorio' });
    return;
  }

  const bd = obtenerBD();
  const resultado = bd.prepare(
    'INSERT INTO productos (nombre, descripcion, categoria, url_imagen) VALUES (?, ?, ?, ?)'
  ).run(name, description ?? null, category ?? null, image_url ?? null) as { lastInsertRowid: number };

  respuesta.status(201).json({ id: resultado.lastInsertRowid, name, description, category });
});

/**
 * PATCH /api/products/:id
 * Actualiza uno o más campos de un producto existente.
 * Solo se actualizan los campos que llegan en el cuerpo de la solicitud.
 * Esto se llama "actualización parcial" (PATCH vs PUT).
 */
enrutador.patch('/:id', (solicitud: Request, respuesta: Response) => {
  const cuerpo = solicitud.body as {
    name?: string; description?: string; category?: string; image_url?: string | null; is_active?: number;
  };
  const bd = obtenerBD();

  // Construimos dinámicamente la lista de campos a actualizar
  const campos: string[] = [];
  const valores: unknown[] = [];

  if (cuerpo.name !== undefined)        { campos.push('nombre = ?');      valores.push(cuerpo.name); }
  if (cuerpo.description !== undefined) { campos.push('descripcion = ?'); valores.push(cuerpo.description ?? null); }
  if (cuerpo.category !== undefined)    { campos.push('categoria = ?');   valores.push(cuerpo.category ?? null); }
  if (cuerpo.image_url !== undefined)   { campos.push('url_imagen = ?');  valores.push(cuerpo.image_url ?? null); }
  if (cuerpo.is_active !== undefined)   { campos.push('esta_activo = ?'); valores.push(cuerpo.is_active); }

  // Si no hay nada que actualizar, respondemos OK sin hacer nada
  if (!campos.length) { respuesta.json({ ok: true }); return; }

  valores.push(solicitud.params.id);
  bd.prepare(`UPDATE productos SET ${campos.join(', ')} WHERE id = ?`).run(...valores);
  respuesta.json({ ok: true });
});

/**
 * POST /api/products/:id/variants
 * Agrega una nueva variante a un producto existente.
 * Por ejemplo: al producto "Yogur Natural" le agrega la variante "500g - $350".
 */
enrutador.post('/:id/variants', (solicitud: Request, respuesta: Response) => {
  const { name, price, stock } = solicitud.body as { name: string; price: number; stock: number };

  if (!name || price == null) {
    respuesta.status(400).json({ error: 'Faltan campos' });
    return;
  }

  const bd = obtenerBD();
  const resultado = bd.prepare(
    'INSERT INTO variantes (producto_id, nombre, precio, stock) VALUES (?, ?, ?, ?)'
  ).run(solicitud.params.id, name, price, stock ?? 0) as { lastInsertRowid: number };

  respuesta.status(201).json({ id: resultado.lastInsertRowid, name, price, stock });
});

/**
 * PATCH /api/products/variants/:id
 * Actualiza los datos de una variante (nombre, precio, stock, estado activo).
 * Usa COALESCE para mantener el valor actual si no se envía el campo nuevo.
 * También actualiza la fecha de modificación (actualizado_en) automáticamente.
 */
enrutador.patch('/variants/:id', (solicitud: Request, respuesta: Response) => {
  const { name, price, stock, is_active } = solicitud.body as {
    name?: string; price?: number; stock?: number; is_active?: number;
  };
  const bd = obtenerBD();

  // COALESCE(?, columna) significa: usa el valor nuevo si no es null, sino mantén el actual.
  bd.prepare(`
    UPDATE variantes SET
      nombre = COALESCE(?, nombre),
      precio = COALESCE(?, precio),
      stock = COALESCE(?, stock),
      esta_activo = COALESCE(?, esta_activo),
      actualizado_en = datetime('now')
    WHERE id = ?
  `).run(name ?? null, price ?? null, stock ?? null, is_active ?? null, solicitud.params.id);

  respuesta.json({ ok: true });
});

export default enrutador;
