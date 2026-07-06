import clienteApi from './client';

// Tipado de un ítem al CREAR un pedido (solo necesitamos variante y cantidad)
export interface ItemPedidoCreacion {
  variant_id: number;  // ID de la variante que se quiere comprar
  quantity: number;    // Cantidad de unidades
}

// Tipado de un ítem al LEER un pedido (incluye nombres y precios calculados)
export interface DetallItemPedido {
  variant_id: number;
  variant_name: string;   // Nombre de la variante (ej: "Natural 500g")
  product_name: string;   // Nombre del producto padre (ej: "Yogur")
  quantity: number;
  unit_price: number;     // Precio al momento de la venta (no cambia aunque suba el precio)
  subtotal: number;       // quantity × unit_price
}

// Tipado completo de un pedido para mostrarlo en pantalla
export interface Pedido {
  id: number;
  daily_number: number;                    // Número correlativo del día (#001, #002...)
  status: 'confirmed' | 'voided';         // Estado del pedido
  payment_method: 'cash' | 'transfer';    // Método de pago
  total: number;
  notes: string | null;
  vendor_name: string;    // Nombre del vendedor que registró el pedido
  created_at: string;     // Fecha y hora del pedido (en formato ISO)
  items: DetallItemPedido[];
}

/**
 * Crea un nuevo pedido de venta.
 * Devuelve el ID del pedido creado, el número del día y el total.
 */
export const crearPedido = (datos: {
  user_id: number;
  items: ItemPedidoCreacion[];
  payment_method: 'cash' | 'transfer';
  notes?: string;
}) => clienteApi.post<{ order_id: number; daily_number: number; total: number }>('/orders', datos).then(r => r.data);

/**
 * Obtiene todos los pedidos del día actual.
 * Usado por el administrador para ver el historial del día.
 */
export const obtenerPedidos = () => clienteApi.get<Pedido[]>('/orders').then(r => r.data);

/**
 * Obtiene un pedido específico por su ID.
 * Usado para mostrar el comprobante después de confirmar la venta.
 */
export const obtenerPedido = (id: number) => clienteApi.get<Pedido>(`/orders/${id}`).then(r => r.data);

/**
 * Anula un pedido confirmado.
 * Requiere el PIN del administrador como verificación de autorización.
 */
export const anularPedido = (id: number, admin_pin: string) =>
  clienteApi.patch(`/orders/${id}/void`, { admin_pin }).then(r => r.data);
