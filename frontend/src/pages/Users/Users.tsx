import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import clienteApi from '../../api/client';
import './Users.css';

// Tipado del usuario tal como lo devuelve el servidor
interface Usuario {
  id: number;
  name: string;
  role: 'admin' | 'vendor';
  is_active: number;  // 1 = activo, 0 = inactivo
}

/**
 * Página de gestión de usuarios (solo para administradores).
 * Permite crear nuevos vendedores o administradores y activar/desactivar usuarios existentes.
 */
export default function Users() {
  const navigate = useNavigate();
  const [usuarios, setUsuarios] = useState<Usuario[]>([]);
  const [formulario, setFormulario] = useState({ name: '', pin: '', confirmPin: '', role: 'vendor' });
  const [error, setError] = useState('');
  const [exito, setExito] = useState('');
  const [mostrarFormulario, setMostrarFormulario] = useState(false);

  /**
   * Carga la lista de usuarios desde el servidor.
   * Se llama al montar el componente y después de cada cambio.
   */
  const cargarUsuarios = () =>
    clienteApi.get<Usuario[]>('/auth/users').then(r => setUsuarios(r.data)).catch(() => {});

  // Cargamos los usuarios al montar el componente
  useEffect(() => { cargarUsuarios(); }, []);

  /**
   * Valida el formulario y crea un nuevo usuario en el servidor.
   * Verifica que el PIN sea de 4 dígitos y que coincida con la confirmación.
   */
  const manejarCreacion = async () => {
    setError('');
    setExito('');

    // Validaciones del lado del cliente antes de enviar al servidor
    if (!formulario.name.trim()) { setError('El nombre es obligatorio'); return; }
    if (formulario.pin.length !== 4 || !/^\d{4}$/.test(formulario.pin)) {
      setError('El PIN debe ser de 4 dígitos numéricos'); return;
    }
    if (formulario.pin !== formulario.confirmPin) { setError('Los PINs no coinciden'); return; }

    try {
      await clienteApi.post('/auth/users', {
        name: formulario.name,
        pin: formulario.pin,
        role: formulario.role
      });
      // Limpiamos el formulario y mostramos mensaje de éxito
      setFormulario({ name: '', pin: '', confirmPin: '', role: 'vendor' });
      setMostrarFormulario(false);
      setExito(`Usuario "${formulario.name}" creado correctamente`);
      cargarUsuarios(); // Recargamos la lista para ver el nuevo usuario
    } catch {
      setError('Error al crear el usuario');
    }
  };

  /**
   * Activa o desactiva un usuario.
   * Un usuario inactivo no puede iniciar sesión en el sistema.
   */
  const manejarToggle = async (usuario: Usuario) => {
    await clienteApi.patch(`/auth/users/${usuario.id}/toggle`);
    cargarUsuarios();
  };

  return (
    <div className="pagina-usuarios">
      <header className="encabezado-usuarios">
        <button className="boton-volver-usuarios" onClick={() => navigate('/dashboard')}>← Dashboard</button>
        <h1>Usuarios</h1>
        <button className="boton-nuevo-usuario" onClick={() => { setMostrarFormulario(true); setError(''); setExito(''); }}>
          + Nuevo
        </button>
      </header>

      {/* Mensaje de éxito al crear un usuario */}
      {exito && <div className="exito-usuarios">{exito}</div>}

      {/* ── Formulario de creación de usuario ── */}
      {mostrarFormulario && (
        <div className="tarjeta-formulario-usuario">
          <h2 className="titulo-formulario">Nuevo usuario</h2>

          <label className="etiqueta-campo">Nombre</label>
          <input
            className="input-campo"
            placeholder="Ej: María García"
            value={formulario.name}
            onChange={e => setFormulario(f => ({ ...f, name: e.target.value }))}
          />

          <label className="etiqueta-campo">Rol</label>
          <div className="opciones-rol">
            <button
              className={`boton-rol ${formulario.role === 'vendor' ? 'seleccionado' : ''}`}
              onClick={() => setFormulario(f => ({ ...f, role: 'vendor' }))}
            >🧑‍💼 Vendedor</button>
            <button
              className={`boton-rol ${formulario.role === 'admin' ? 'seleccionado' : ''}`}
              onClick={() => setFormulario(f => ({ ...f, role: 'admin' }))}
            >⚙️ Admin</button>
          </div>

          <label className="etiqueta-campo">PIN (4 dígitos)</label>
          <input
            className="input-campo campo-pin"
            placeholder="••••"
            type="password"
            inputMode="numeric"
            maxLength={4}
            value={formulario.pin}
            // Solo permitimos dígitos numéricos (filtramos letras con replace)
            onChange={e => setFormulario(f => ({ ...f, pin: e.target.value.replace(/\D/g, '') }))}
          />

          <label className="etiqueta-campo">Confirmar PIN</label>
          <input
            className="input-campo campo-pin"
            placeholder="••••"
            type="password"
            inputMode="numeric"
            maxLength={4}
            value={formulario.confirmPin}
            onChange={e => setFormulario(f => ({ ...f, confirmPin: e.target.value.replace(/\D/g, '') }))}
          />

          {error && <p className="error-formulario">{error}</p>}

          <div className="acciones-formulario-usuarios">
            <button className="boton-cancelar-usuarios" onClick={() => { setMostrarFormulario(false); setError(''); }}>
              Cancelar
            </button>
            <button className="boton-guardar-usuarios" onClick={manejarCreacion}>
              Crear usuario
            </button>
          </div>
        </div>
      )}

      {/* ── Lista de usuarios existentes ── */}
      <div className="lista-usuarios">
        {usuarios.map(usuario => (
          <div key={usuario.id} className={`tarjeta-usuario ${!usuario.is_active ? 'inactivo' : ''}`}>
            <div className="avatar-usuario">
              {/* Diferente ícono según el rol del usuario */}
              {usuario.role === 'admin' ? '⚙️' : '🧑‍💼'}
            </div>
            <div className="info-usuario">
              <span className="nombre-usuario">{usuario.name}</span>
              <span className={`insignia-rol-usuario ${usuario.role}`}>
                {usuario.role === 'admin' ? 'Admin' : 'Vendedor'}
              </span>
            </div>
            {/* Botón para activar/desactivar el usuario */}
            <button
              className={`boton-toggle-usuario ${usuario.is_active ? 'activo' : 'inactivo'}`}
              onClick={() => manejarToggle(usuario)}
            >
              {usuario.is_active ? 'Activo' : 'Inactivo'}
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
