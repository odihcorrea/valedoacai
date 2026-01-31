import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { CatalogProvider } from './context/CatalogContext'; // Contexto Unificado (Firebase)

// Importe do componente de Rota Privada (que criamos no passo anterior)
// Ele evita que a página recarregue para o login enquanto o Firebase carrega
import PrivateRoute from './components/PrivateRoute';

// Pages
import Login from './pages/Login';
import DashboardLayout from './layouts/DashboardLayout';
import DashboardHome from './pages/DashboardHome';
import SalesPoint from './pages/pos/SalesPoint'; // Ajustado path se necessário
import OrdersPage from './pages/admin/OrdersPage';
import DeliveryPage from './pages/admin/DeliveryPage';
import ManagementPage from './pages/admin/ManagementPage';
import CatalogPage from './pages/admin/CatalogPage';
import TeamManagement from './pages/admin/TeamManagement';
import SalesHistoryPage from './pages/admin/SalesHistoryPage';
import WaiterPage from './pages/waiter/WaiterPage';
import SettingsPage from './pages/admin/SettingsPage';
import DriverPage from './pages/driver/DriverPage';
import AccountingPage from './pages/admin/AccountingPage';

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        {/* CatalogProvider envolve tudo para fornecer dados do Firestore */}
        <CatalogProvider> 
          <BrowserRouter>
            <Routes>
              
              {/* Rota Pública (Login) */}
              <Route path="/" element={<Login />} />
              
              {/* --- APP DO GARÇOM --- */}
              <Route path="/garcom" element={
                <PrivateRoute>
                  <WaiterPage />
                </PrivateRoute>
              } />

              {/* --- APP DO ENTREGADOR --- */}
              <Route path="/entregador-app" element={
                <PrivateRoute>
                  <DriverPage />
                </PrivateRoute>
              } />

              {/* --- DASHBOARD ADMINISTRATIVO (Master/Atendente) --- */}
              <Route path="/dashboard" element={
                <PrivateRoute>
                  <DashboardLayout />
                </PrivateRoute>
              }>
                {/* Home do Dashboard */}
                <Route index element={<DashboardHome />} />
                
                {/* contador */}
                <Route path="contabilidade" element={<AccountingPage />} />
                
                {/* Operacional */}
                <Route path="pdv" element={<SalesPoint />} />
                <Route path="pedidos" element={<OrdersPage />} />
                <Route path="entregas" element={<DeliveryPage />} />
                
                {/* Gestão */}
                <Route path="catalogo" element={<CatalogPage />} /> 
                <Route path="equipe" element={<TeamManagement />} />
                <Route path="gerencia" element={<ManagementPage />} />
                <Route path="historico" element={<SalesHistoryPage />} />
                <Route path="configuracoes" element={<SettingsPage />} />
              </Route>

            </Routes>
          </BrowserRouter>
        </CatalogProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}