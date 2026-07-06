import { Router, Request, Response } from 'express';
import { obtenerBD } from '../db/database';

// El enrutador agrupa todas las rutas relacionadas con pedidos.
const enrutador = Router();

// Tipado de cada ítem que llega al crear un pedido desde el frontend
interface ItemPedido {
  variant_id: number;  // ID de la variante que se quiere comprar
  quantity: number;    // Cantidad de unidades
}

/**
 * Obtiene y actualiza el número correlativo diario de pedidos.
 * Cada día el contador empieza desde 1. Si es el primer pedido del día, crea el registro.
 * Si ya existe, incrementa el último número y lo devuelve.
 * Esto permite identificar pedidos como #001, #002, etc. de cada jornada.
 */
function obtenerSiguienteNumeroDiario(): number {
  const bd = obtenerBD();
  // Tomamos solo la fecha en formato YYYY-MM-DD (sin hora)
  const hoy = new Date().toISOString().split('T')[0];

  const fila = bd.prepare('SELECT ultimo_numero FROM secuencia_diaria WHERE fecha = ?').get(hoy) as
    { ultimo_numero: number } | undefined;

  if (fila) {
    // Ya existe un registro para hoy: incrementamos el contador
    const siguiente = fila.ultimo_numero + 1;
    bd.prepare('UPDATE secuencia_diaria SET ultimo_numero = ? WHERE fecha = ?').run(siguiente, hoy);
    return siguiente;
  } else {
    // Primer pedido del día: creamos el registro con número 1
    bd.prepare('INSERT INTO secuencia_diaria (fecha, ultimo_numero) VALUES (?, 1)').run(hoy);
    return 1;
  }
}

/**
 * POST /api/orders
 * Crea un nuevo pedido de venta.
 * Proceso: verifica stock → calcula totales → registra pedido → registra ítems → descuenta stock.
 * Usa una transacción de SQLite para que todo se guarde junto o nada (atomicidad).
 */
enrutador.post('/', (solicitud: Request, respuesta: Response) => {
  const { user_id, items, payment_method, notes } = solicitud.body as {
    user_id: number;
    items: ItemPedido[];
    payment_method: 'cash' | 'transfer';
    notes?: string;
  };

  // Validamos que llegaron todos los datos mínimos para crear el pedido
  if (!user_id || !items?.length || !payment_method) {
    respuesta.status(400).json({ error: 'Faltan campos obligatorios' });
    return;
  }

  const bd = obtenerBD();

  /**
   * Una transacción garantiza que si algo falla a mitad del proceso
   * (ej: stock insuficiente en el ítem 3 de 5), no se guarda nada.
   * O todo pasa, o nada pasa — principio de atomicidad de las bases de datos.
   */
  const crearPedido = bd.transaction(() => {
    let total = 0;
    const itemsResueltos: Array<{
      variante_id: number;
      cantidad: number;
      precio_unitario: number;
      subtotal: number;
    }> = [];

    // Para cada ítem, verificamos que la variante existe, tiene stock suficiente
    // y calculamos el subtotal usando el precio ACTUAL (se guarda en el pedido para no cambiar después)
    for (const item of items) {
      const variante = bd.prepare('SELECT precio, stock FROM variantes WHERE id = ? AND esta_activo = 1').get(item.variant_id) as
        { precio: number; stock: number } | undefined;

      if (!variante) throw new Error(`Variante ${item.variant_id} no encontrada`);
      if (variante.stock < item.quantity) throw new Error(`Stock insuficiente para variante ${item.variant_id}`);

      const subtotal = variante.precio * item.quantity;
      total += subtotal;
      itemsResueltos.push({
        variante_id: item.variant_id,
        cantidad: item.quantity,
        precio_unitario: variante.precio,
        subtotal
      });
    }

    // Obtenemos el número correlativo del día antes de insertar el pedido
    const numeroDiario = obtenerSiguienteNumeroDiario();

    // Insertamos el registro principal del pedido
    const resultadoPedido = bd.prepare(
      'INSERT INTO pedidos (usuario_id, numero_diario, metodo_pago, total, notas) VALUES (?, ?, ?, ?, ?)'
    ).run(user_id, numeroDiario, payment_method, total, notes ?? null) as { lastInsertRowid: number };

    const pedidoId = resultadoPedido.lastInsertRowid;

    // Insertamos cada ítem y descontamos el stock de la variante correspondiente
    for (const item of itemsResueltos) {
      bd.prepare(
        'INSERT INTO items_pedido (pedido_id, variante_id, cantidad, precio_unitario, subtotal) VALUES (?, ?, ?, ?, ?)'
      ).run(pedidoId, item.variante_id, item.cantidad, item.precio_unitario, item.subtotal);

      // Reducimos el stock solo de la variante que se vendió
      bd.prepare("UPDATE variantes SET stock = stock - ?, actualizado_en = datetime('now') WHERE id = ?")
        .run(item.cantidad, item.variante_id);
    }

    return { order_id: pedidoId, daily_number: numeroDiario, total };
  });

  try {
    const resultado = crearPedido();
    respuesta.status(201).json(resultado);
  } catch (err) {
    // Si la transacción falló (stock insuficiente, variante inactiva, etc.), devolvemos el error
    respuesta.status(400).json({ error: (err as Error).message });
  }
});

/**
 * GET /api/orders
 * Devuelve todos los pedidos del día actual con sus ítems detallados.
 * Incluye el nombre del vendedor y los nombres de producto/variante de cada ítem.
 */
enrutador.get('/', (_solicitud: Request, respuesta: Response) => {
  const bd = obtenerBD();
  const hoy = new Date().toISOString().split('T')[0];

  const pedidos = bd.prepare(`
    SELECT o.*, u.nombre as vendor_name,
      json_group_array(json_object(
        'variant_id', ip.variante_id,
        'quantity', ip.cantidad,
        'unit_price', ip.precio_unitario,
        'subtotal', ip.subtotal,
        'variant_name', v.nombre,
        'product_name', p.nombre
      )) as items
    FROM pedidos o
    JOIN usuarios u ON u.id = o.usuario_id
    JOIN items_pedido ip ON ip.pedido_id = o.id
    JOIN variantes v ON v.id = ip.variante_id
    JOIN productos p ON p.id = v.producto_id
    WHERE date(o.creado_en) = ?
    GROUP BY o.id
    ORDER BY o.numero_diario DESC
  `).all(hoy) as Array<{ items: string }>;

  // Convertimos el campo items de texto JSON a objeto JavaScript
  respuesta.json(pedidos.map(o => ({ ...o, items: JSON.parse(o.items) })));
});

/**
 * GET /api/orders/:id
 * Devuelve un pedido específico con todos sus ítems detallados.
 * Se usa para mostrar el comprobante después de confirmar la venta.
 */
enrutador.get('/:id', (solicitud: Request, respuesta: Response) => {
  const bd = obtenerBD();

  const pedido = bd.prepare(`
    SELECT o.*, u.nombre as vendor_name,
      json_group_array(json_object(
        'variant_id', ip.variante_id,
        'quantity', ip.cantidad,
        'unit_price', ip.precio_unitario,
        'subtotal', ip.subtotal,
        'variant_name', v.nombre,
        'product_name', p.nombre
      )) as items
    FROM pedidos o
    JOIN usuarios u ON u.id = o.usuario_id
    JOIN items_pedido ip ON ip.pedido_id = o.id
    JOIN variantes v ON v.id = ip.variante_id
    JOIN productos p ON p.id = v.producto_id
    WHERE o.id = ?
    GROUP BY o.id
  `).get(solicitud.params.id) as { items: string } | undefined;

  if (!pedido) {
    respuesta.status(404).json({ error: 'Pedido no encontrado' });
    return;
  }

  respuesta.json({ ...pedido, items: JSON.parse(pedido.items) });
});

/**
 * PATCH /api/orders/:id/void
 * Anula un pedido confirmado. Solo permite anular si el estado actual es 'confirmed'.
 * Requiere el PIN de administrador como verificación de autorización.
 * Nota: en esta versión básica solo se valida que el PIN no sea vacío,
 * no se verifica que corresponda realmente a un admin.
 */
enrutador.patch('/:id/void', (solicitud: Request, respuesta: Response) => {
  const { admin_pin } = solicitud.body as { admin_pin: string };

  if (!admin_pin) {
    respuesta.status(400).json({ error: 'Se requiere PIN de admin' });
    return;
  }

  const bd = obtenerBD();
  const pedido = bd.prepare('SELECT * FROM pedidos WHERE id = ?').get(solicitud.params.id) as
    { estado: string } | undefined;

  if (!pedido) {
    respuesta.status(404).json({ error: 'Pedido no encontrado' });
    return;
  }

  // No se puede anular lo que ya está anulado
  if (pedido.estado === 'voided') {
    respuesta.status(400).json({ error: 'El pedido ya está anulado' });
    return;
  }

  bd.prepare('UPDATE pedidos SET estado = ? WHERE id = ?').run('voided', solicitud.params.id);
  respuesta.json({ ok: true });
});

export default enrutador;
