import { Router, Request, Response } from 'express';
import { obtenerBD } from '../db/database';

// El enrutador agrupa todas las rutas relacionadas con reportes y estadísticas.
const enrutador = Router();

/**
 * GET /api/reports/summary
 * Genera el resumen del día actual con totales de ventas, desglose por vendedor
 * y lista de variantes sin stock.
 * Solo incluye pedidos confirmados en los totales de dinero (los anulados no cuentan).
 */
enrutador.get('/summary', (_solicitud: Request, respuesta: Response) => {
  const bd = obtenerBD();
  const hoy = new Date().toISOString().split('T')[0];

  /**
   * Consulta de totales globales del día.
   * CASE WHEN filtra los pedidos según su estado y método de pago
   * para calcular subtotales sin necesitar múltiples consultas.
   */
  const totales = bd.prepare(`
    SELECT
      COUNT(*) as total_orders,
      SUM(CASE WHEN estado = 'confirmed' THEN total ELSE 0 END) as revenue,
      SUM(CASE WHEN metodo_pago = 'cash' AND estado = 'confirmed' THEN total ELSE 0 END) as cash,
      SUM(CASE WHEN metodo_pago = 'transfer' AND estado = 'confirmed' THEN total ELSE 0 END) as transfer
    FROM pedidos
    WHERE date(creado_en) = ?
  `).get(hoy);

  /**
   * Consulta de ventas agrupadas por vendedor.
   * Permite al administrador ver quién vendió más en el día.
   * Se ordena por ingresos de mayor a menor.
   */
  const porVendedor = bd.prepare(`
    SELECT
      u.nombre as vendor_name,
      COUNT(*) as total_orders,
      SUM(CASE WHEN o.estado = 'confirmed' THEN o.total ELSE 0 END) as revenue,
      SUM(CASE WHEN o.metodo_pago = 'cash' AND o.estado = 'confirmed' THEN o.total ELSE 0 END) as cash,
      SUM(CASE WHEN o.metodo_pago = 'transfer' AND o.estado = 'confirmed' THEN o.total ELSE 0 END) as transfer
    FROM pedidos o
    JOIN usuarios u ON u.id = o.usuario_id
    WHERE date(o.creado_en) = ?
    GROUP BY o.usuario_id
    ORDER BY revenue DESC
  `).all(hoy);

  /**
   * Lista de variantes activas que se quedaron sin stock.
   * Permite al administrador saber qué productos necesitan reposición.
   */
  const sinStock = bd.prepare(`
    SELECT p.nombre as product, v.nombre as variant
    FROM variantes v
    JOIN productos p ON p.id = v.producto_id
    WHERE v.stock = 0 AND v.esta_activo = 1
  `).all();

  respuesta.json({ totals: totales, by_vendor: porVendedor, sold_out: sinStock });
});

export default enrutador;
