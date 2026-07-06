import clienteApi from './client';

// Tipado de una variante de producto
// Representa una presentación específica con su propio precio y stock
export interface Variante {
  id: number;
  name: string;     // Nombre de la variante (ej: "Natural 500g")
  price: number;    // Precio de venta
  stock: number;    // Unidades disponibles
  is_active: number; // 1 = activa, 0 = inactiva
}

// Tipado de un producto del catálogo
// Un producto puede tener múltiples variantes (ej: Yogur con variantes 500g y 1kg)
export interface Producto {
  id: number;
  name: string;
  description: string | null;
  category: string | null;
  image_url: string | null;
  is_active: number;
  variants: Variante[];
}

/**
 * Obtiene los productos activos con sus variantes disponibles.
 * Esta es la vista del catálogo para vendedores.
 */
export const obtenerProductos = () => clienteApi.get<Producto[]>('/products').then(r => r.data);

/**
 * Obtiene TODOS los productos, incluyendo los inactivos.
 * Esta es la vista de administración de productos.
 */
export const obtenerTodosLosProductos = () => clienteApi.get<Producto[]>('/products/all').then(r => r.data);

/**
 * Sube una imagen al servidor y devuelve la URL donde quedó guardada.
 * Usa FormData porque es una subida de archivo (no JSON).
 */
export const subirImagen = (archivo: File): Promise<{ url: string }> => {
  const formulario = new FormData();
  formulario.append('image', archivo);
  return clienteApi.post('/uploads', formulario, {
    headers: { 'Content-Type': 'multipart/form-data' }
  }).then(r => r.data);
};

/**
 * Crea un nuevo producto en el catálogo.
 * Solo el nombre es obligatorio; el resto de campos son opcionales.
 */
export const crearProducto = (datos: {
  name: string;
  description?: string;
  category?: string;
  image_url?: string;
}) => clienteApi.post('/products', datos).then(r => r.data);

/**
 * Actualiza uno o más campos de un producto existente.
 * Solo se envían los campos que cambiaron (actualización parcial).
 */
export const actualizarProducto = (id: number, datos: Partial<Producto> & { image_url?: string | null }) =>
  clienteApi.patch(`/products/${id}`, datos).then(r => r.data);

/**
 * Agrega una nueva variante a un producto existente.
 * Por ejemplo: al "Yogur Natural" le agrega la variante "1kg - $600".
 */
export const crearVariante = (productoId: number, datos: { name: string; price: number; stock: number }) =>
  clienteApi.post(`/products/${productoId}/variants`, datos).then(r => r.data);

/**
 * Actualiza los datos de una variante (nombre, precio, stock o estado).
 */
export const actualizarVariante = (id: number, datos: Partial<Variante>) =>
  clienteApi.patch(`/products/variants/${id}`, datos).then(r => r.data);
