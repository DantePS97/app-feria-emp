import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  obtenerTodosLosProductos,
  crearProducto,
  actualizarProducto,
  crearVariante,
  actualizarVariante,
  subirImagen
} from '../../api/products';
import type { Producto, Variante } from '../../api/products';
import './Products.css';

// Tipado del estado del formulario de edición de producto
interface EstadoEdicionProducto {
  name: string;
  description: string;
  category: string;
  image_url: string;
  previstaImagen: string | null;  // URL temporal para mostrar la imagen antes de subirla
  subiendo: boolean;              // true mientras se sube la imagen al servidor
}

// Tipado del estado del formulario de edición de variante
interface EstadoEdicionVariante {
  name: string;
  price: string;
}

/**
 * Página de administración de productos.
 * Permite crear, editar y activar/desactivar productos y sus variantes.
 * También permite gestionar el stock de cada variante.
 */
export default function Products() {
  const navigate = useNavigate();
  const [productos, setProductos] = useState<Producto[]>([]);

  // ── Estado del formulario de nuevo producto ──────────────────────────
  const [mostrarNuevoProducto, setMostrarNuevoProducto] = useState(false);
  const [nuevoProducto, setNuevoProducto] = useState({ name: '', description: '', category: '', image_url: '' });
  const [previstaImagenNueva, setPrevistaImagenNueva] = useState<string | null>(null);
  const [subiendoNuevo, setSubiendoNuevo] = useState(false);
  const inputArchivoNuevo = useRef<HTMLInputElement>(null);

  // ── Estado del formulario de edición de producto existente ───────────
  const [idProductoEditando, setIdProductoEditando] = useState<number | null>(null);
  const [edicionProducto, setEdicionProducto] = useState<EstadoEdicionProducto | null>(null);
  const inputArchivoEdicion = useRef<HTMLInputElement>(null);

  // ── Estado de edición de variante ────────────────────────────────────
  const [idVarianteEditando, setIdVarianteEditando] = useState<number | null>(null);
  const [edicionVariante, setEdicionVariante] = useState<EstadoEdicionVariante | null>(null);

  // ── Estado de nueva variante por producto ────────────────────────────
  // Usamos un objeto con productId como clave para manejar múltiples formularios simultáneos
  const [nuevaVariante, setNuevaVariante] = useState<{ [pid: number]: { name: string; price: string; stock: string } }>({});

  /**
   * Carga todos los productos (activos e inactivos) desde el servidor.
   * Se llama al montar el componente y después de cada cambio.
   */
  const cargarDatos = () => obtenerTodosLosProductos().then(setProductos).catch(() => {});

  useEffect(() => { cargarDatos(); }, []);

  // ── Manejo de imágenes ───────────────────────────────────────────────

  /**
   * Maneja la selección de una imagen desde el input file.
   * Crea una URL de vista previa local y sube el archivo al servidor.
   * El modo 'new' aplica al formulario de creación, 'edit' al de edición.
   */
  const manejarSeleccionImagen = async (
    e: React.ChangeEvent<HTMLInputElement>,
    modo: 'new' | 'edit'
  ) => {
    const archivo = e.target.files?.[0];
    if (!archivo) return;
    // createObjectURL crea una URL temporal local para mostrar la imagen inmediatamente
    const previstaLocal = URL.createObjectURL(archivo);

    if (modo === 'new') {
      setPrevistaImagenNueva(previstaLocal);
      setSubiendoNuevo(true);
      try {
        const { url } = await subirImagen(archivo);
        // Guardamos la URL del servidor (no la local) para enviarla al crear el producto
        setNuevoProducto(p => ({ ...p, image_url: url }));
      } catch { setPrevistaImagenNueva(null); }
      finally { setSubiendoNuevo(false); }
    } else {
      setEdicionProducto(p => p ? { ...p, previstaImagen: previstaLocal, subiendo: true } : p);
      try {
        const { url } = await subirImagen(archivo);
        setEdicionProducto(p => p ? { ...p, image_url: url, subiendo: false } : p);
      } catch {
        setEdicionProducto(p => p ? { ...p, previstaImagen: null, subiendo: false } : p);
      }
    }
  };

  // ── CRUD Productos ───────────────────────────────────────────────────

  /**
   * Envía el formulario para crear un nuevo producto.
   * Después de crearlo, cierra el formulario y recarga la lista.
   */
  const manejarCrearProducto = async () => {
    if (!nuevoProducto.name) return;
    await crearProducto(nuevoProducto);
    setNuevoProducto({ name: '', description: '', category: '', image_url: '' });
    setPrevistaImagenNueva(null);
    setMostrarNuevoProducto(false);
    cargarDatos();
  };

  /**
   * Abre el formulario de edición pre-cargado con los datos actuales del producto.
   */
  const iniciarEdicionProducto = (p: Producto) => {
    setIdProductoEditando(p.id);
    setEdicionProducto({
      name: p.name,
      description: p.description ?? '',
      category: p.category ?? '',
      image_url: p.image_url ?? '',
      previstaImagen: p.image_url,
      subiendo: false,
    });
  };

  /**
   * Guarda los cambios del producto editado.
   */
  const manejarGuardarProducto = async () => {
    if (!edicionProducto || !idProductoEditando) return;
    await actualizarProducto(idProductoEditando, {
      name: edicionProducto.name,
      description: edicionProducto.description || null,
      category: edicionProducto.category || null,
      image_url: edicionProducto.image_url || null,
    });
    setIdProductoEditando(null);
    setEdicionProducto(null);
    cargarDatos();
  };

  /**
   * Alterna el estado activo/inactivo de un producto.
   * Un producto inactivo no aparece en el catálogo del vendedor.
   */
  const manejarToggleProducto = async (p: Producto) => {
    await actualizarProducto(p.id, { is_active: p.is_active ? 0 : 1 });
    cargarDatos();
  };

  // ── CRUD Variantes ───────────────────────────────────────────────────

  /**
   * Abre el formulario de edición de variante pre-cargado con sus datos actuales.
   */
  const iniciarEdicionVariante = (v: Variante) => {
    setIdVarianteEditando(v.id);
    setEdicionVariante({ name: v.name, price: String(v.price) });
  };

  /**
   * Guarda los cambios de nombre y precio de la variante.
   */
  const manejarGuardarVariante = async () => {
    if (!edicionVariante || !idVarianteEditando) return;
    await actualizarVariante(idVarianteEditando, {
      name: edicionVariante.name,
      price: Number(edicionVariante.price),
    });
    setIdVarianteEditando(null);
    setEdicionVariante(null);
    cargarDatos();
  };

  /**
   * Actualiza el stock de una variante directamente (con los botones + y −).
   */
  const manejarActualizarStock = async (varianteId: number, stock: number) => {
    await actualizarVariante(varianteId, { stock });
    cargarDatos();
  };

  /**
   * Crea una nueva variante para el producto indicado.
   */
  const manejarCrearVariante = async (productoId: number) => {
    const v = nuevaVariante[productoId];
    if (!v?.name || !v.price) return;
    await crearVariante(productoId, {
      name: v.name,
      price: Number(v.price),
      stock: Number(v.stock ?? 0)
    });
    // Limpiamos el formulario de esta variante específica
    setNuevaVariante(prev => ({ ...prev, [productoId]: { name: '', price: '', stock: '' } }));
    cargarDatos();
  };

  return (
    <div className="pagina-productos">
      <header className="encabezado-productos">
        <button className="boton-volver" onClick={() => navigate('/dashboard')}>← Dashboard</button>
        <h1>Productos</h1>
        <button className="boton-agregar" onClick={() => { setMostrarNuevoProducto(true); setPrevistaImagenNueva(null); }}>+ Nuevo</button>
      </header>

      {/* ── Formulario para crear nuevo producto ── */}
      {mostrarNuevoProducto && (
        <div className="formulario-nuevo-producto">
          <input placeholder="Nombre *" value={nuevoProducto.name}
            onChange={e => setNuevoProducto(p => ({ ...p, name: e.target.value }))} />
          <input placeholder="Descripción" value={nuevoProducto.description}
            onChange={e => setNuevoProducto(p => ({ ...p, description: e.target.value }))} />
          <input placeholder="Categoría (ej: Yogures)" value={nuevoProducto.category}
            onChange={e => setNuevoProducto(p => ({ ...p, category: e.target.value }))} />

          {/* Área de subida de imagen con vista previa */}
          <div className="area-subida-imagen" onClick={() => inputArchivoNuevo.current?.click()}>
            {previstaImagenNueva
              ? <img src={previstaImagenNueva} alt="vista previa" className="vista-previa-imagen" />
              : <div className="placeholder-imagen">
                  <span className="icono-imagen">🖼️</span>
                  <span className="etiqueta-imagen">{subiendoNuevo ? 'Subiendo...' : 'Toca para agregar imagen (opcional)'}</span>
                </div>
            }
            {previstaImagenNueva && !subiendoNuevo && (
              <button className="boton-quitar-imagen" onClick={e => {
                e.stopPropagation();
                setPrevistaImagenNueva(null);
                setNuevoProducto(p => ({ ...p, image_url: '' }));
              }}>
                ✕ Quitar imagen
              </button>
            )}
          </div>
          <input ref={inputArchivoNuevo} type="file" accept="image/*" style={{ display: 'none' }}
            onChange={e => manejarSeleccionImagen(e, 'new')} />

          <div className="acciones-formulario">
            <button onClick={() => { setMostrarNuevoProducto(false); setPrevistaImagenNueva(null); }} className="boton-cancelar">Cancelar</button>
            <button onClick={manejarCrearProducto} className="boton-guardar" disabled={subiendoNuevo}>Guardar</button>
          </div>
        </div>
      )}

      {/* ── Lista de productos ── */}
      <div className="lista-productos">
        {productos.map(producto => {
          const estaEditandoProducto = idProductoEditando === producto.id;

          return (
            <div key={producto.id} className={`item-producto ${!producto.is_active ? 'inactivo' : ''}`}>

              {/* ── Modo edición del producto ── */}
              {estaEditandoProducto && edicionProducto ? (
                <div className="formulario-editar-producto">
                  <p className="etiqueta-seccion-edicion">Editar producto</p>
                  <input className="input-edicion" placeholder="Nombre *" value={edicionProducto.name}
                    onChange={e => setEdicionProducto(p => p ? { ...p, name: e.target.value } : p)} />
                  <input className="input-edicion" placeholder="Descripción" value={edicionProducto.description}
                    onChange={e => setEdicionProducto(p => p ? { ...p, description: e.target.value } : p)} />
                  <input className="input-edicion" placeholder="Categoría" value={edicionProducto.category}
                    onChange={e => setEdicionProducto(p => p ? { ...p, category: e.target.value } : p)} />

                  <div className="area-subida-imagen" onClick={() => inputArchivoEdicion.current?.click()}>
                    {edicionProducto.previstaImagen
                      ? <img src={edicionProducto.previstaImagen} alt="vista previa" className="vista-previa-imagen" />
                      : <div className="placeholder-imagen">
                          <span className="icono-imagen">🖼️</span>
                          <span className="etiqueta-imagen">{edicionProducto.subiendo ? 'Subiendo...' : 'Toca para cambiar imagen'}</span>
                        </div>
                    }
                    {edicionProducto.previstaImagen && !edicionProducto.subiendo && (
                      <button className="boton-quitar-imagen" onClick={e => {
                        e.stopPropagation();
                        setEdicionProducto(p => p ? { ...p, previstaImagen: null, image_url: '' } : p);
                      }}>✕ Quitar imagen</button>
                    )}
                  </div>
                  <input ref={inputArchivoEdicion} type="file" accept="image/*" style={{ display: 'none' }}
                    onChange={e => manejarSeleccionImagen(e, 'edit')} />

                  <div className="acciones-formulario">
                    <button className="boton-cancelar" onClick={() => { setIdProductoEditando(null); setEdicionProducto(null); }}>Cancelar</button>
                    <button className="boton-guardar" onClick={manejarGuardarProducto} disabled={edicionProducto.subiendo}>Guardar</button>
                  </div>
                </div>
              ) : (
                /* ── Vista normal del producto ── */
                <div className="encabezado-item-producto">
                  <div className="item-producto-izquierda">
                    {producto.image_url && (
                      <img src={producto.image_url} alt={producto.name} className="miniatura-producto" />
                    )}
                    <div>
                      <span className="nombre-producto">{producto.name}</span>
                      {producto.category && <span className="categoria-producto">{producto.category}</span>}
                    </div>
                  </div>
                  <div className="acciones-producto">
                    <button className="boton-editar" onClick={() => iniciarEdicionProducto(producto)} title="Editar">✏️</button>
                    <button
                      className={`boton-toggle ${producto.is_active ? 'activo' : 'inactivo'}`}
                      onClick={() => manejarToggleProducto(producto)}
                    >
                      {producto.is_active ? 'Activo' : 'Inactivo'}
                    </button>
                  </div>
                </div>
              )}

              {/* ── Tabla de variantes del producto ── */}
              <div className="tabla-variantes">
                {producto.variants.map(v => {
                  const estaEditandoVariante = idVarianteEditando === v.id;
                  return (
                    <div key={v.id} className={`fila-variante-admin ${!v.is_active ? 'inactiva' : ''}`}>
                      {estaEditandoVariante && edicionVariante ? (
                        // Modo edición de variante
                        <>
                          <input
                            className="input-edicion-variante"
                            value={edicionVariante.name}
                            onChange={e => setEdicionVariante(ev => ev ? { ...ev, name: e.target.value } : ev)}
                            placeholder="Nombre"
                          />
                          <input
                            className="input-edicion-variante input-precio-variante"
                            type="number"
                            value={edicionVariante.price}
                            onChange={e => setEdicionVariante(ev => ev ? { ...ev, price: e.target.value } : ev)}
                            placeholder="Precio"
                          />
                          <button className="boton-guardar-variante" onClick={manejarGuardarVariante}>✓</button>
                          <button className="boton-cancelar-variante" onClick={() => { setIdVarianteEditando(null); setEdicionVariante(null); }}>✕</button>
                        </>
                      ) : (
                        // Vista normal de variante con control de stock
                        <>
                          <span className="nombre-variante">{v.name}</span>
                          <span className="precio-variante">${v.price.toFixed(2)}</span>
                          <div className="control-stock">
                            <button onClick={() => manejarActualizarStock(v.id, Math.max(0, v.stock - 1))}>−</button>
                            <span>{v.stock}</span>
                            <button onClick={() => manejarActualizarStock(v.id, v.stock + 1)}>+</button>
                          </div>
                          <button className="boton-editar-variante" onClick={() => iniciarEdicionVariante(v)} title="Editar">✏️</button>
                          <button
                            className={`boton-toggle-variante ${v.is_active ? 'activo' : 'inactivo'}`}
                            onClick={() => actualizarVariante(v.id, { is_active: v.is_active ? 0 : 1 }).then(cargarDatos)}
                          >
                            {v.is_active ? '✓' : '✗'}
                          </button>
                        </>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* ── Formulario para agregar nueva variante al producto ── */}
              <div className="formulario-nueva-variante">
                <input
                  placeholder="Variante (ej: Natural 500g)"
                  value={nuevaVariante[producto.id]?.name ?? ''}
                  onChange={e => setNuevaVariante(p => ({ ...p, [producto.id]: { ...p[producto.id], name: e.target.value } }))}
                />
                <input
                  placeholder="Precio"
                  type="number"
                  value={nuevaVariante[producto.id]?.price ?? ''}
                  onChange={e => setNuevaVariante(p => ({ ...p, [producto.id]: { ...p[producto.id], price: e.target.value } }))}
                />
                <input
                  placeholder="Stock"
                  type="number"
                  value={nuevaVariante[producto.id]?.stock ?? ''}
                  onChange={e => setNuevaVariante(p => ({ ...p, [producto.id]: { ...p[producto.id], stock: e.target.value } }))}
                />
                <button className="boton-agregar-variante" onClick={() => manejarCrearVariante(producto.id)}>+ Variante</button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
