import { createContext, useContext, useState } from 'react';
import type { ReactNode } from 'react';
import clienteApi from '../api/client';

// Tipado del usuario autenticado en el sistema
interface Usuario {
  id: number;
  name: string;
  role: 'admin' | 'vendor';
}

// Tipado de lo que expone el contexto a los componentes que lo consumen
interface ContextoAuth {
  usuario: Usuario | null;
  iniciarSesion: (pin: string) => Promise<void>;
  cerrarSesion: () => void;
}

// Creamos el contexto con null como valor por defecto.
// Si algún componente intenta usarlo fuera del Provider, lo detectamos en useAuth().
const ContextoAutenticacion = createContext<ContextoAuth | null>(null);

/**
 * Proveedor de autenticación que envuelve toda la aplicación.
 * Maneja el estado del usuario activo y lo persiste en sessionStorage
 * para que no se pierda al refrescar la página.
 *
 * sessionStorage (vs localStorage): los datos se borran al cerrar el tab/ventana.
 * Esto es apropiado para una sesión de caja: al cerrar el navegador, se cierra la sesión.
 */
export function ProveedorAuth({ children }: { children: ReactNode }) {
  // Intentamos recuperar el usuario del sessionStorage al montar el componente
  const [usuario, setUsuario] = useState<Usuario | null>(() => {
    const guardado = sessionStorage.getItem('user');
    return guardado ? JSON.parse(guardado) : null;
  });

  /**
   * Envía el PIN al servidor y guarda el usuario si la autenticación fue exitosa.
   * Lanza un error si el PIN es incorrecto (para que el componente lo maneje).
   */
  const iniciarSesion = async (pin: string) => {
    const { data } = await clienteApi.post<Usuario>('/auth/login', { pin });
    setUsuario(data);
    // Persistimos en sessionStorage para sobrevivir a un F5
    sessionStorage.setItem('user', JSON.stringify(data));
  };

  /**
   * Cierra la sesión del usuario actual: limpia el estado y el storage.
   */
  const cerrarSesion = () => {
    setUsuario(null);
    sessionStorage.removeItem('user');
  };

  return (
    <ContextoAutenticacion.Provider value={{ usuario, iniciarSesion, cerrarSesion }}>
      {children}
    </ContextoAutenticacion.Provider>
  );
}

/**
 * Hook para acceder al contexto de autenticación desde cualquier componente hijo.
 * Lanza un error claro si se usa fuera del ProveedorAuth.
 */
export function useAuth() {
  const ctx = useContext(ContextoAutenticacion);
  if (!ctx) throw new Error('useAuth debe usarse dentro de ProveedorAuth');
  return ctx;
}
