import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { obtenerPedidos, anularPedido } from '../../api/orders';
import type { Pedido } from '../../api/orders';
import clienteApi from '../../api/client';
import './Dashboard.css';

// Tipado del resumen de ventas por vendedor
interface ResumenVendedor {
  vendor_name: string;
  total_orders: number;
  revenue: number;
  cash: number;
  transfer: number;
}

// Tipado del resumen general del día
interface ResumenDia {
  totals: {
    total_orders: number;
    revenue: number;
    cash: number;
    transfer: number;
  };
  by_vendor: ResumenVendedor[];
  sold_out: Array<{ product: string; variant: string }>;
}

/**
 * Página principal del administrador.
 * Muestra el resumen de ventas del día, desglose por vendedor y lista de pedidos.
 * Permite al admin anular pedidos ingresando su PIN.
 */
export default function Dashboard() {
  const { usuario, cerrarSesion } = useAuth();
  const navigate = useNavigate();
  const [resumen, setResumen] = useState<ResumenDia | null>(null);
  const [pedidos, setPedidos] = useState<Pedido[]>([]);
  const [pestañaActiva, setPestañaActiva] = useState<'summary' | 'vendors' | 'orders'>('summary');

  /**
   * Carga los datos del dashboard desde el servidor.
   * Se llama al montar el componente y después de cada acción (ej: anular pedido).
   */
  const cargarDatos = () => {
    clienteApi.get<ResumenDia>('/reports/summary').then(r => setResumen(r.data)).catch(() => {});
    obtenerPedidos().then(setPedidos).catch(() => {});
  };

  // Cargamos los datos la primera vez que se monta el componente
  useEffect(() => { cargarDatos(); }, []);

  /**
   * Solicita el PIN del admin para anular un pedido.
   * Usa window.prompt por simplicidad — en producción se usaría un modal.
   */
  const manejarAnulacion = async (pedidoId: number) => {
    const pin = prompt('PIN de administrador para anular:');
    if (!pin) return;
    try {
      await anularPedido(pedidoId, pin);
      cargarDatos(); // Recargamos para reflejar el cambio
    } catch {
      alert('No se pudo anular el pedido');
    }
  };

  // Si el usuario no es admin, lo redirigimos al catálogo
  if (usuario?.role !== 'admin') {
    navigate('/catalog');
    return null;
  }

  return (
    <div className="pagina-dashboard">
      <header className="encabezado-dashboard">
        <div>
          <h1 className="titulo-dashboard">Panel Admin</h1>
          <span className="usuario-dashboard">{usuario.name}</span>
        </div>
        <div className="acciones-encabezado-dashboard">
          <button onClick={() => navigate('/products')} className="boton-productos">Productos</button>
          <button onClick={() => navigate('/users')} className="boton-productos">Usuarios</button>
          <button onClick={cerrarSesion} className="boton-salir-dashboard">Salir</button>
        </div>
      </header>

      {/* Pestañas de navegación entre secciones del dashboard */}
      <div className="pestanas-dashboard">
        <button className={`pestana ${pestañaActiva === 'summary' ? 'activa' : ''}`} onClick={() => setPestañaActiva('summary')}>Resumen</button>
        <button className={`pestana ${pestañaActiva === 'vendors' ? 'activa' : ''}`} onClick={() => setPestañaActiva('vendors')}>Por vendedor</button>
        <button className={`pestana ${pestañaActiva === 'orders' ? 'activa' : ''}`} onClick={() => setPestañaActiva('orders')}>Pedidos</button>
      </div>

      {/* ── Pestaña Resumen ─────────────────────────────────────── */}
      {pestañaActiva === 'summary' && resumen && (
        <div className="grilla-resumen">
          <div className="tarjeta-resumen verde">
            <span className="etiqueta-resumen">Total recaudado</span>
            <span className="valor-resumen">${resumen.totals.revenue?.toFixed(2) ?? '0.00'}</span>
          </div>
          <div className="tarjeta-resumen">
            <span className="etiqueta-resumen">Pedidos del día</span>
            <span className="valor-resumen">{resumen.totals.total_orders}</span>
          </div>
          <div className="tarjeta-resumen">
            <span className="etiqueta-resumen">💵 Efectivo</span>
            <span className="valor-resumen">${resumen.totals.cash?.toFixed(2) ?? '0.00'}</span>
          </div>
          <div className="tarjeta-resumen">
            <span className="etiqueta-resumen">📲 Transferencia</span>
            <span className="valor-resumen">${resumen.totals.transfer?.toFixed(2) ?? '0.00'}</span>
          </div>
          {/* Alerta de productos sin stock */}
          {resumen.sold_out.length > 0 && (
            <div className="tarjeta-resumen roja ancho-completo">
              <span className="etiqueta-resumen">⚠️ Sin stock</span>
              {resumen.sold_out.map((s, i) => (
                <span key={i} className="item-sin-stock">{s.product} — {s.variant}</span>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ── Pestaña Por vendedor ─────────────────────────────────── */}
      {pestañaActiva === 'vendors' && resumen && (
        <div className="seccion-vendedores">
          {resumen.by_vendor.length === 0 && (
            <p className="sin-pedidos">No hay ventas registradas hoy</p>
          )}
          {resumen.by_vendor.map((v, i) => (
            <div key={i} className="tarjeta-vendedor">
              <div className="encabezado-tarjeta-vendedor">
                <span className="nombre-tarjeta-vendedor">🧑‍💼 {v.vendor_name}</span>
                <span className="total-tarjeta-vendedor">${v.revenue.toFixed(2)}</span>
              </div>
              <div className="estadisticas-vendedor">
                <div className="estadistica-vendedor">
                  <span className="etiqueta-estadistica-vendedor">Pedidos</span>
                  <span className="valor-estadistica-vendedor">{v.total_orders}</span>
                </div>
                <div className="estadistica-vendedor">
                  <span className="etiqueta-estadistica-vendedor">💵 Efectivo</span>
                  <span className="valor-estadistica-vendedor">${v.cash.toFixed(2)}</span>
                </div>
                <div className="estadistica-vendedor">
                  <span className="etiqueta-estadistica-vendedor">📲 Transf.</span>
                  <span className="valor-estadistica-vendedor">${v.transfer.toFixed(2)}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* ── Pestaña Pedidos ─────────────────────────────────────── */}
      {pestañaActiva === 'orders' && (
        <div className="lista-pedidos">
          {pedidos.length === 0 && <p className="sin-pedidos">No hay pedidos hoy</p>}
          {pedidos.map(pedido => (
            <div key={pedido.id} className={`tarjeta-pedido ${pedido.status === 'voided' ? 'anulado' : ''}`}>
              <div className="encabezado-tarjeta-pedido">
                <span className="numero-pedido">#{String(pedido.daily_number).padStart(3, '0')}</span>
                <span className={`estado-pedido ${pedido.status}`}>
                  {pedido.status === 'confirmed' ? '✓ Confirmado' : '✗ Anulado'}
                </span>
                <span className="vendedor-pedido">{pedido.vendor_name}</span>
                <span className="total-pedido">${pedido.total.toFixed(2)}</span>
              </div>
              {/* Lista compacta de ítems del pedido */}
              <div className="lista-items-pedido">
                {pedido.items.map((item, i) => (
                  <span key={i} className="chip-item-pedido">
                    {item.product_name} {item.variant_name} ×{item.quantity}
                  </span>
                ))}
              </div>
              <div className="pie-pedido">
                <span className="pago-pedido">
                  {pedido.payment_method === 'cash' ? '💵 Efectivo' : '📲 Transferencia'}
                </span>
                {/* Solo mostramos el botón Anular si el pedido está confirmado */}
                {pedido.status === 'confirmed' && (
                  <button className="boton-anular" onClick={() => manejarAnulacion(pedido.id)}>Anular</button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
