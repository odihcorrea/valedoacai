import { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { Outlet, useNavigate, useLocation } from 'react-router-dom';
import { 
  LogOut, LayoutDashboard, ShoppingBag, Truck, Users, BookOpen, 
  Menu, X, Moon, Sun, TrendingUp, Calendar, Settings, FileSpreadsheet // <--- Ícone Adicionado
} from 'lucide-react';

export default function DashboardLayout() {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  // Trava de segurança
  useEffect(() => {
    if (user?.role === 'garcom') {
      navigate('/garcom'); 
    }
    if (user?.role === 'entregador') {
      navigate('/entregador-app');
    }
  }, [user, navigate]);

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  const getMenuItems = () => {
    const items = [
      { label: 'Painel', icon: <LayoutDashboard size={20} />, roles: ['master', 'atendente', 'garcom'], path: '/dashboard' },
      { label: 'Pedidos', icon: <ShoppingBag size={20} />, roles: ['master', 'atendente', 'garcom', 'entregador'], path: '/dashboard/pedidos' },
      { label: 'Entregas', icon: <Truck size={20} />, roles: ['master', 'entregador', 'atendente'], path: '/dashboard/entregas' },
      { label: 'Equipe', icon: <Users size={20} />, roles: ['master'], path: '/dashboard/equipe' },
      { label: 'Catálogo', icon: <BookOpen size={20} />, roles: ['master'], path: '/dashboard/catalogo' },
      { 
        label: 'Histórico & Caixa', 
        icon: <Calendar size={20} />, 
        path: '/dashboard/historico', 
        roles: ['master'] 
      },
      // --- NOVA PÁGINA ADICIONADA AQUI ---
      { 
        label: 'Contabilidade', 
        icon: <FileSpreadsheet size={20} />, 
        path: '/dashboard/contabilidade', 
        roles: ['master'] 
      },
      { 
        label: 'Gerência', 
        icon: <TrendingUp size={20} />, 
        roles: ['master'], 
        path: '/dashboard/gerencia' 
      },
      { 
        label: 'Configurações', 
        icon: <Settings size={20} />, 
        path: '/dashboard/configuracoes', 
        roles: ['master'] 
      },
    ];
    return items.filter(item => item.roles.includes(user?.role));
  };

  return (
    <div className="flex h-screen overflow-hidden bg-bg-light dark:bg-bg-dark transition-colors duration-300">
      
      {/* Header Mobile */}
      <header className="md:hidden fixed top-0 w-full z-20 bg-brand-dark dark:bg-surface-dark text-white p-4 flex justify-between items-center shadow-md border-b border-brand-primary/20">
        <div className="flex items-center gap-3">
          <button onClick={() => setIsSidebarOpen(true)} className="p-1 text-brand-gold">
            <Menu size={28} />
          </button>
          <span className="font-bold text-lg text-white">Vale do Açaí</span>
        </div>
        <button onClick={toggleTheme} className="p-2 bg-white/10 rounded-full hover:bg-white/20 transition">
          {theme === 'dark' ? <Sun size={20} className="text-brand-gold" /> : <Moon size={20} />}
        </button>
      </header>

      {/* Sidebar Overlay */}
      {isSidebarOpen && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-30 md:hidden" onClick={() => setIsSidebarOpen(false)} />
      )}

      {/* Sidebar */}
      <aside className={`
        fixed md:static inset-y-0 left-0 z-40 w-64 
        bg-brand-dark dark:bg-surface-dark text-white flex flex-col shadow-2xl transition-all duration-300 ease-in-out border-r border-transparent dark:border-brand-primary/20
        ${isSidebarOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'}
      `}>
        <div className="p-6 text-center border-b border-brand-primary/30 relative">
          <h2 className="text-2xl font-bold tracking-wide hidden md:block text-white dark:text-brand-gold font-serif">Vale do Açaí</h2>
          <button onClick={() => setIsSidebarOpen(false)} className="md:hidden absolute top-4 right-4 text-gray-300"><X size={24} /></button>
          <span className="text-xs bg-brand-primary text-white font-bold px-3 py-1 rounded-full mt-3 inline-block capitalize shadow-md border border-brand-accent">
            {user?.role}
          </span>
        </div>

        <nav className="flex-1 p-4 space-y-2 overflow-y-auto custom-scrollbar">
          {getMenuItems().map((item, index) => {
            const isActive = location.pathname === item.path;
            return (
              <button 
                key={index} 
                onClick={() => { navigate(item.path); setIsSidebarOpen(false); }}
                className={`flex items-center w-full px-4 py-3 rounded-xl transition-all duration-200 text-left group
                  ${isActive 
                    ? 'bg-brand-primary dark:bg-brand-primary/40 text-white border-l-4 border-brand-gold shadow-lg' 
                    : 'hover:bg-brand-primary/20 text-gray-300 hover:text-white'
                  }`}
              >
                <span className={`mr-3 transition-colors ${isActive ? 'text-brand-gold' : 'text-gray-400 group-hover:text-white'}`}>
                  {item.icon}
                </span>
                <span className="font-medium">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-brand-primary/30 space-y-2 bg-black/10">
          <button 
            onClick={toggleTheme}
            className="hidden md:flex items-center w-full px-4 py-2 text-gray-300 hover:text-brand-gold hover:bg-white/5 rounded-lg transition-colors"
          >
            {theme === 'dark' ? <Sun size={20} className="mr-3 text-brand-gold" /> : <Moon size={20} className="mr-3" />}
            {theme === 'dark' ? 'Modo Claro' : 'Modo Escuro'}
          </button>
          <button onClick={handleLogout} className="flex items-center w-full px-4 py-2 text-red-300 hover:text-white hover:bg-red-500/20 rounded-lg transition-colors">
            <LogOut size={20} className="mr-3" /> Sair
          </button>
        </div>
      </aside>

      <main className="flex-1 overflow-auto p-4 md:p-8 pt-20 md:pt-8">
        <Outlet /> 
      </main>
    </div>
  );
}