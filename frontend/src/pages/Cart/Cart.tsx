import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useCarrito } from '../../context/CartContext';
import { useAuth } from '../../context/AuthContext';
import { crearPedido } from '../../api/orders';
import './Cart.css';

/**
 * Página del carrito de compras.
 * Muestra los ítems seleccionados, permite ajustar cantidades y eliminar ítems.
 * Al confirmar, crea el pedido en el servidor y redirige al comprobante.
 */
export default function Cart() {
  const { items, quitar, actualizarCantidad, total, vaciar } = useCarrito();
  const { usuario } = useAuth();
  const navigate = useNavigate();

  // Estado del formulario de pago
  const [metodoPago, setMetodoPago] = useState<'cash' | 'transfer'>('cash');
  const [notas, setNotas] = useState('');
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState('');

  /**
   * Confirma la venta: envía el pedido al servidor.
   * Si tiene éxito, vacía el carrito y muestra el comprobante.
   * Si falla, muestra el mensaje de error (ej: stock insuficiente).
   */
  const confirmarVenta = async () => {
    if (!items.length || !usuario) return;
    setCargando(true);
    setError('');
    try {
      const resultado = await crearPedido({
        user_id: usuario.id,
        items: items.map(i => ({ variant_id: i.variant_id, quantity: i.quantity })),
        payment_method: metodoPago,
        notes: notas || undefined,
      });
      vaciar(); // Limpiamos el carrito después del pedido exitoso
      navigate(`/receipt/${resultado.order_id}`);
    } catch (err: unknown) {
      const mensaje = (err as { response?: { data?: { error?: string } } })?.response?.data?.error
        ?? 'Error al confirmar pedido';
      setError(mensaje);
    } finally {
      setCargando(false);
    }
  };

  // Si el carrito está vacío, mostramos un mensaje y botón para volver al catálogo
  if (!items.length) {
    return (
      <div className="carrito-vacio">
        <p>El carrito está vacío</p>
        <button onClick={() => navigate('/catalog')} className="boton-volver-catalogo">← Volver al catálogo</button>
      </div>
    );
  }

  return (
    <div className="pagina-carrito">
      <header className="encabezado-carrito">
        <button className="boton-volver-catalogo" onClick={() => navigate('/catalog')}>← Catálogo</button>
        <h1>Carrito</h1>
      </header>

      {/* Lista de ítems en el carrito */}
      <div className="items-carrito">
        {items.map(item => (
          <div key={item.variant_id} className="item-carrito">
            <div className="info-item-carrito">
              <span className="nombre-item-carrito">{item.product_name}</span>
              <span className="variante-item-carrito">{item.variant_name}</span>
              <span className="precio-item-carrito">${item.price.toFixed(2)} c/u</span>
            </div>
            <div className="controles-item-carrito">
              <button onClick={() => actualizarCantidad(item.variant_id, item.quantity - 1)}>−</button>
              <span>{item.quantity}</span>
              <button onClick={() => actualizarCantidad(item.variant_id, item.quantity + 1)}>+</button>
              <button className="boton-eliminar" onClick={() => quitar(item.variant_id)}>✕</button>
            </div>
            <span className="subtotal-item-carrito">${(item.price * item.quantity).toFixed(2)}</span>
          </div>
        ))}
      </div>

      <div className="pie-carrito">
        {/* Selección del método de pago */}
        <div className="seccion-pago">
          <p className="etiqueta-seccion">Método de pago</p>
          <div className="opciones-pago">
            <button
              className={`boton-metodo-pago ${metodoPago === 'cash' ? 'seleccionado' : ''}`}
              onClick={() => setMetodoPago('cash')}
            >💵 Efectivo</button>
            <button
              className={`boton-metodo-pago ${metodoPago === 'transfer' ? 'seleccionado' : ''}`}
              onClick={() => setMetodoPago('transfer')}
            >📲 Transferencia</button>
          </div>
        </div>

        <textarea
          className="input-notas"
          placeholder="Notas del pedido (opcional)..."
          value={notas}
          onChange={e => setNotas(e.target.value)}
          rows={2}
        />

        {error && <p className="error-carrito">{error}</p>}

        <div className="total-carrito">
          <span>Total</span>
          <span className="monto-total">${total.toFixed(2)}</span>
        </div>

        <button className="boton-confirmar" onClick={confirmarVenta} disabled={cargando}>
          {cargando ? 'Procesando...' : 'Confirmar venta'}
        </button>
      </div>
    </div>
  );
}
