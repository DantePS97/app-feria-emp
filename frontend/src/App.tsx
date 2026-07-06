import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { ProveedorAuth, useAuth } from './context/AuthContext';
import { ProveedorCarrito } from './context/CartContext';
import Login from './pages/Login/Login';
import Catalog from './pages/Catalog/Catalog';
import Cart from './pages/Cart/Cart';
import Receipt from './pages/Receipt/Receipt';
import Dashboard from './pages/Dashboard/Dashboard';
import Products from './pages/Products/Products';
import Users from './pages/Users/Users';

/**
 * Componente que protege rutas privadas.
 * Si el usuario no está autenticado, redirige al login.
 * Si el rol requerido no coincide con el rol del usuario, redirige a su pantalla principal.
 */
function RutaProtegida({ children, rol }: { children: React.ReactNode; rol?: 'admin' | 'vendor' }) {
  const { usuario } = useAuth();

  // Sin sesión → siempre al login
  if (!usuario) return <Navigate to="/" replace />;

  // Si se requiere un rol específico y el usuario tiene otro, redirigimos a su pantalla
  if (rol && usuario.role !== rol) {
    return <Navigate to={usuario.role === 'admin' ? '/dashboard' : '/catalog'} replace />;
  }

  return <>{children}</>;
}

/**
 * Define todas las rutas de la aplicación.
 * Las rutas sin `rol` solo requieren estar autenticado.
 * Las rutas con `rol="admin"` solo son accesibles por administradores.
 */
function RutasApp() {
  return (
    <Routes>
      {/* Pantalla pública: login con PIN */}
      <Route path="/" element={<Login />} />

      {/* Rutas para vendedores y admins */}
      <Route path="/catalog" element={<RutaProtegida><Catalog /></RutaProtegida>} />
      <Route path="/cart" element={<RutaProtegida><Cart /></RutaProtegida>} />
      <Route path="/receipt/:id" element={<RutaProtegida><Receipt /></RutaProtegida>} />

      {/* Rutas solo para administradores */}
      <Route path="/dashboard" element={<RutaProtegida rol="admin"><Dashboard /></RutaProtegida>} />
      <Route path="/products" element={<RutaProtegida rol="admin"><Products /></RutaProtegida>} />
      <Route path="/users" element={<RutaProtegida rol="admin"><Users /></RutaProtegida>} />

      {/* Cualquier ruta desconocida va al login */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

/**
 * Componente raíz de la aplicación.
 * Envuelve todo en los proveedores necesarios:
 * - BrowserRouter: maneja la navegación con React Router
 * - ProveedorAuth: provee el estado de sesión a todos los componentes
 * - ProveedorCarrito: provee el estado del carrito a todos los componentes
 */
export default function App() {
  return (
    <BrowserRouter>
      <ProveedorAuth>
        <ProveedorCarrito>
          <RutasApp />
        </ProveedorCarrito>
      </ProveedorAuth>
    </BrowserRouter>
  );
}
