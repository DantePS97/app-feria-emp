import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { obtenerProductos } from '../../api/products';
import type { Producto } from '../../api/products';
import { useCarrito } from '../../context/CartContext';
import { useAuth } from '../../context/AuthContext';
import './Catalog.css';

/**
 * Página principal del catálogo de productos para vendedores.
 * Muestra todos los productos activos con sus variantes disponibles.
 * Permite buscar por nombre, filtrar por categoría y agregar ítems al carrito.
 */
export default function Catalog() {
  const [productos, setProductos] = useState<Producto[]>([]);
  const [filtroTexto, setFiltroTexto] = useState('');
  const { agregar, items, total } = useCarrito();
  const { usuario, cerrarSesion } = useAuth();
  const navigate = useNavigate();

  // Carga los productos del servidor al montar el componente.
  useEffect(() => {
    obtenerProductos().then(setProductos).catch(() => {});
  }, []);

  // Extraemos las categorías únicas de los productos para los filtros
  const categorias = [...new Set(productos.map(p => p.category).filter(Boolean))] as string[];
  const [categoriaActiva, setCategoriaActiva] = useState<string | null>(null);

  // Filtramos los productos según el texto ingresado y la categoría seleccionada
  const productosFiltrados = productos.filter(p => {
    const coincideTexto = p.name.toLowerCase().includes(filtroTexto.toLowerCase());
    const coincideCategoria = !categoriaActiva || p.category === categoriaActiva;
    return coincideTexto && coincideCategoria;
  });

  // Calculamos el total de unidades en el carrito para mostrar el botón
  const cantidadEnCarrito = items.reduce((s, i) => s + i.quantity, 0);

  return (
    <div className="pagina-catalogo">
      <header className="encabezado-catalogo">
        <div className="izquierda-encabezado-catalogo">
          <span className="usuario-catalogo">👤 {usuario?.name}</span>
          <button className="boton-salir" onClick={cerrarSesion}>Salir</button>
        </div>
        {/* El botón del carrito muestra la cantidad y el total; está deshabilitado si está vacío */}
        <button className="boton-carrito" onClick={() => navigate('/cart')} disabled={cantidadEnCarrito === 0}>
          🛒 {cantidadEnCarrito > 0 ? `${cantidadEnCarrito} ítem(s) · $${total.toFixed(2)}` : 'Carrito vacío'}
        </button>
      </header>

      <div className="filtros-catalogo">
        <input
          className="buscador-catalogo"
          placeholder="Buscar producto..."
          value={filtroTexto}
          onChange={e => setFiltroTexto(e.target.value)}
        />
        {/* Pastillas de categorías para filtrado rápido */}
        <div className="pastillas-categoria">
          <button
            className={`pastilla ${!categoriaActiva ? 'activa' : ''}`}
            onClick={() => setCategoriaActiva(null)}
          >Todos</button>
          {categorias.map(c => (
            <button
              key={c}
              className={`pastilla ${categoriaActiva === c ? 'activa' : ''}`}
              onClick={() => setCategoriaActiva(c)}
            >{c}</button>
          ))}
        </div>
      </div>

      <div className="grilla-catalogo">
        {productosFiltrados.map(producto => (
          <div key={producto.id} className="tarjeta-producto">
            {producto.image_url && (
              <img src={producto.image_url} alt={producto.name} className="imagen-tarjeta-producto" />
            )}
            <h3 className="nombre-producto-catalogo">{producto.name}</h3>
            {producto.description && <p className="descripcion-producto">{producto.description}</p>}

            {/* Lista de variantes activas del producto */}
            <div className="lista-variantes">
              {producto.variants.filter(v => v.is_active).map(variante => {
                const enCarrito = items.find(i => i.variant_id === variante.id);
                const sinStock = variante.stock === 0;
                return (
                  <div key={variante.id} className={`fila-variante ${sinStock ? 'sin-stock' : ''}`}>
                    <div className="info-variante">
                      <span className="nombre-variante-catalogo">{variante.name}</span>
                      <span className="precio-variante-catalogo">${variante.price.toFixed(2)}</span>
                      <span className="stock-variante">Stock: {variante.stock}</span>
                    </div>
                    <button
                      className="boton-agregar-catalogo"
                      disabled={sinStock}
                      onClick={() => agregar({
                        variant_id: variante.id,
                        variant_name: variante.name,
                        product_name: producto.name,
                        price: variante.price,
                      })}
                    >
                      {/* Mostramos la cantidad en carrito si ya fue agregado */}
                      {enCarrito ? `+1 (${enCarrito.quantity})` : sinStock ? 'Sin stock' : 'Agregar'}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
