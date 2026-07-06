import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { obtenerPedido } from '../../api/orders';
import type { Pedido } from '../../api/orders';
import './Receipt.css';

/**
 * Página del comprobante de venta.
 * Se accede desde /receipt/:id después de confirmar un pedido.
 * Muestra todos los detalles del pedido y permite imprimirlo.
 */
export default function Receipt() {
  const { id } = useParams<{ id: string }>();
  const [pedido, setPedido] = useState<Pedido | null>(null);
  const navigate = useNavigate();

  // Carga el pedido cuando el componente se monta o cambia el ID de la URL
  useEffect(() => {
    if (id) obtenerPedido(Number(id)).then(setPedido).catch(() => {});
  }, [id]);

  // Mientras se carga el pedido, mostramos un indicador
  if (!pedido) return <div className="comprobante-cargando">Cargando comprobante...</div>;

  // Etiquetas legibles para el método de pago
  const etiquetaPago = pedido.payment_method === 'cash' ? '💵 Efectivo' : '📲 Transferencia';
  const fechaFormateada = new Date(pedido.created_at).toLocaleString('es-AR');

  return (
    <div className="pagina-comprobante">
      {/* El id="receipt-print" permite aplicar estilos específicos al imprimir */}
      <div className="tarjeta-comprobante" id="receipt-print">
        <div className="encabezado-comprobante">
          <h1>🥛 Feria Lácteos</h1>
          <p className="subtitulo-comprobante">Comprobante de venta</p>
        </div>

        {/* Datos generales del pedido */}
        <div className="metadata-comprobante">
          <div className="fila-metadata">
            <span>Pedido</span>
            {/* Formateamos el número con ceros a la izquierda: #001, #002... */}
            <span className="valor-metadata">#{String(pedido.daily_number).padStart(3, '0')}</span>
          </div>
          <div className="fila-metadata">
            <span>Fecha</span>
            <span className="valor-metadata">{fechaFormateada}</span>
          </div>
          <div className="fila-metadata">
            <span>Vendedor</span>
            <span className="valor-metadata">{pedido.vendor_name}</span>
          </div>
          <div className="fila-metadata">
            <span>Pago</span>
            <span className="valor-metadata">{etiquetaPago}</span>
          </div>
        </div>

        <div className="divisor-comprobante" />

        {/* Lista de productos vendidos */}
        <div className="items-comprobante">
          {pedido.items.map((item, i) => (
            <div key={i} className="item-comprobante">
              <div className="nombre-item-comprobante">
                {item.product_name} — {item.variant_name}
              </div>
              <div className="calculo-item-comprobante">
                <span>{item.quantity} × ${item.unit_price.toFixed(2)}</span>
                <span className="subtotal-item-comprobante">${item.subtotal.toFixed(2)}</span>
              </div>
            </div>
          ))}
        </div>

        {/* Notas del pedido (si las hay) */}
        {pedido.notes && (
          <div className="notas-comprobante">
            <span>Notas: </span>{pedido.notes}
          </div>
        )}

        <div className="divisor-comprobante" />

        <div className="total-comprobante">
          <span>TOTAL</span>
          <span>${pedido.total.toFixed(2)}</span>
        </div>

        <p className="agradecimiento-comprobante">¡Gracias por tu compra!</p>
      </div>

      {/* Botones de acción — la clase sin-impresion los oculta al imprimir */}
      <div className="acciones-comprobante sin-impresion">
        <button className="boton-imprimir" onClick={() => window.print()}>🖨️ Imprimir</button>
        <button className="boton-nuevo-pedido" onClick={() => navigate('/catalog')}>+ Nuevo pedido</button>
      </div>
    </div>
  );
}
