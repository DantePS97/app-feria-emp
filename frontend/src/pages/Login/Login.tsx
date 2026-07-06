import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import './Login.css';

/**
 * Página de login con teclado numérico PIN.
 * El usuario ingresa 4 dígitos y automáticamente intenta autenticarse.
 * Si el PIN es correcto, redirige según el rol (admin → dashboard, vendedor → catálogo).
 */
export default function Login() {
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [cargando, setCargando] = useState(false);

  // Obtenemos las funciones del contexto de autenticación
  const { iniciarSesion, usuario } = useAuth();
  const navigate = useNavigate();

  /**
   * Se ejecuta al tocar un dígito del teclado.
   * Cuando el PIN llega a 4 dígitos, intenta autenticarse automáticamente.
   */
  const manejarDigito = async (digito: string) => {
    const nuevoPin = pin + digito;
    setPin(nuevoPin);
    setError('');

    if (nuevoPin.length === 4) {
      setCargando(true);
      try {
        await iniciarSesion(nuevoPin);
        // Si llegamos acá, el login fue exitoso — la redirección ocurre abajo
      } catch {
        setError('PIN incorrecto');
        setPin('');
      } finally {
        setCargando(false);
      }
    }
  };

  // Si ya hay un usuario autenticado, redirigimos a su pantalla principal
  if (usuario) {
    navigate(usuario.role === 'admin' ? '/dashboard' : '/catalog');
    return null;
  }

  return (
    <div className="contenedor-login">
      <div className="tarjeta-login">
        <h1 className="titulo-login">🥛 Feria Lácteos</h1>
        <p className="subtitulo-login">Ingresá tu PIN</p>

        {/* Indicadores visuales de los 4 dígitos ingresados */}
        <div className="puntos-pin">
          {[0, 1, 2, 3].map(i => (
            <span key={i} className={`punto ${i < pin.length ? 'relleno' : ''}`} />
          ))}
        </div>

        {error && <p className="error-login">{error}</p>}

        {/* Teclado numérico 3×4 */}
        <div className="grilla-pin">
          {['1','2','3','4','5','6','7','8','9','','0','⌫'].map((d, i) => (
            <button
              key={i}
              className={`boton-pin ${d === '' ? 'vacio' : ''}`}
              disabled={cargando || d === '' || pin.length >= 4}
              onClick={() => {
                if (d === '⌫') setPin(p => p.slice(0, -1)); // Borrar último dígito
                else if (d) manejarDigito(d);
              }}
            >
              {d}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
