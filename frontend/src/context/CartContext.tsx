import { createContext, useContext, useState } from 'react';
import type { ReactNode } from 'react';

// Tipado de un ítem dentro del carrito
export interface ItemCarrito {
  variant_id: number;    // ID de la variante elegida
  variant_name: string;  // Nombre de la variante (para mostrarlo en pantalla)
  product_name: string;  // Nombre del producto padre
  price: number;         // Precio unitario
  quantity: number;      // Cantidad elegida
}

// Tipado de lo que expone el contexto del carrito
interface ContextoCarrito {
  items: ItemCarrito[];
  agregar: (item: Omit<ItemCarrito, 'quantity'>) => void;
  quitar: (variant_id: number) => void;
  actualizarCantidad: (variant_id: number, quantity: number) => void;
  vaciar: () => void;
  total: number;
}

// Contexto que se comparte con todos los componentes del árbol
const ContextoCarritoCompras = createContext<ContextoCarrito | null>(null);

/**
 * Proveedor del carrito de compras.
 * Maneja la lista de ítems seleccionados durante una venta.
 * El carrito se limpia al confirmar el pedido o al navegar al login.
 */
export function ProveedorCarrito({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ItemCarrito[]>([]);

  /**
   * Agrega un ítem al carrito.
   * Si el ítem ya existe (misma variante), incrementa la cantidad en 1.
   * Si no existe, lo agrega con cantidad 1.
   */
  const agregar = (item: Omit<ItemCarrito, 'quantity'>) => {
    setItems(anterior => {
      const existente = anterior.find(i => i.variant_id === item.variant_id);
      if (existente) {
        // El ítem ya está en el carrito: sumamos 1 a la cantidad
        return anterior.map(i => i.variant_id === item.variant_id
          ? { ...i, quantity: i.quantity + 1 }
          : i
        );
      }
      // Ítem nuevo: lo agregamos con cantidad inicial de 1
      return [...anterior, { ...item, quantity: 1 }];
    });
  };

  /**
   * Elimina completamente un ítem del carrito por su variant_id.
   */
  const quitar = (variant_id: number) =>
    setItems(anterior => anterior.filter(i => i.variant_id !== variant_id));

  /**
   * Cambia la cantidad de un ítem.
   * Si la cantidad llega a 0 o menos, elimina el ítem del carrito.
   */
  const actualizarCantidad = (variant_id: number, quantity: number) => {
    if (quantity <= 0) { quitar(variant_id); return; }
    setItems(anterior => anterior.map(i => i.variant_id === variant_id ? { ...i, quantity } : i));
  };

  /**
   * Vacía completamente el carrito.
   * Se llama después de confirmar un pedido exitosamente.
   */
  const vaciar = () => setItems([]);

  // El total se recalcula automáticamente cada vez que cambian los ítems (es un valor derivado)
  const total = items.reduce((suma, i) => suma + i.price * i.quantity, 0);

  return (
    <ContextoCarritoCompras.Provider value={{ items, agregar, quitar, actualizarCantidad, vaciar, total }}>
      {children}
    </ContextoCarritoCompras.Provider>
  );
}

/**
 * Hook para acceder al carrito desde cualquier componente hijo.
 * Lanza un error claro si se usa fuera del ProveedorCarrito.
 */
export function useCarrito() {
  const ctx = useContext(ContextoCarritoCompras);
  if (!ctx) throw new Error('useCarrito debe usarse dentro de ProveedorCarrito');
  return ctx;
}
