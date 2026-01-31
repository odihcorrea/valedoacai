import { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { useCatalog } from '../context/CatalogContext';
import { 
  collection, query, where, onSnapshot 
} from 'firebase/firestore';
import { db } from '../services/firebase';
import { 
  ShoppingBag, Truck, AlertTriangle, PlusCircle, 
  TrendingUp, Clock, CheckCircle, Zap, Layers, Settings, Loader2
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';

export default function DashboardHome() {
  const { user } = useAuth();
  const { items, loading: loadingCatalog } = useCatalog(); // Usa o catálogo unificado
  const navigate = useNavigate();

  // --- ESTADOS ---
  const [orders, setOrders] = useState([]);
  const [loadingOrders, setLoadingOrders] = useState(true);

  // --- 1. CARREGAR PEDIDOS DO DIA (FIREBASE) ---
  useEffect(() => {
    // Filtrar apenas pedidos de HOJE para o dashboard (opcional, mas recomendado)
    // Aqui pegamos todos para simplificar, mas em produção usaria `where("date", "==", today)`
    const q = query(collection(db, "orders"));
    
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const list = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      setOrders(list);
      setLoadingOrders(false);
    });

    return () => unsubscribe();
  }, []);

  // --- LÓGICA DE TEMPO E SAUDAÇÃO ---
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Bom dia' : hour < 18 ? 'Boa tarde' : 'Boa noite';

  const motivationalQuotes = [
    "Hoje é um dia perfeito para bater metas! 🚀",
    "O melhor açaí da cidade é o nosso! 💜",
    "Sorria, você faz a diferença aqui! ✨",
    "Vamos entregar felicidade hoje? 😋"
  ];
  const randomQuote = motivationalQuotes[Math.floor(Math.random() * motivationalQuotes.length)];

  // --- DADOS REAIS ---
  
  // 1. Pedidos (Contagem baseada nos dados do Firebase)
  const pendingOrders = orders.filter(o => o.status === 'novo').length;
  const preparingOrders = orders.filter(o => o.status === 'preparo' || o.status === 'pronto').length;
  const deliveryOrders = orders.filter(o => o.status === 'entregue').length;

  // 2. Estoque Crítico
  // Verifica se o item tem controle de estoque (stock existe) e se está baixo
  const lowStockItems = items.filter(i => (i.stock || 0) > 0 && (i.stock || 0) <= (i.minStock || 0));
  const outOfStockItems = items.filter(i => (i.stock || 0) === 0);

  // 3. Atalhos
  const shortcuts = [
    { 
      label: 'Novo Pedido', 
      icon: PlusCircle, 
      color: 'bg-brand-primary', 
      action: '/dashboard/pdv', 
      roles: ['master', 'atendente', 'garcom'] 
    },
    { 
      label: 'Pedidos/Entregas', 
      icon: Truck, 
      color: 'bg-blue-600', 
      action: '/dashboard/pedidos', 
      roles: ['master', 'entregador', 'atendente'] 
    },
    { 
      label: 'Catálogo & Estoque', 
      icon: Layers, 
      color: 'bg-purple-600', 
      action: '/dashboard/catalogo', 
      roles: ['master'] 
    },
    { 
      label: 'Configurações', 
      icon: Settings, 
      color: 'bg-gray-600', 
      action: '/dashboard/configuracoes', 
      roles: ['master'] 
    },
    { 
      label: 'Gerência', 
      icon: TrendingUp, 
      color: 'bg-green-600', 
      action: '/dashboard/gerencia', 
      roles: ['master'] 
    },
  ];

  if (loadingCatalog || loadingOrders) {
    return <div className="flex h-full items-center justify-center"><Loader2 className="animate-spin text-brand-primary" size={40}/></div>;
  }

  return (
    <div className="space-y-8 pb-20 animate-in fade-in duration-500">
      
      {/* --- HERO SECTION (Boas vindas) --- */}
      <div className="bg-gradient-to-r from-brand-dark via-brand-primary to-brand-accent rounded-3xl p-8 text-white shadow-xl relative overflow-hidden">
        <div className="relative z-10">
          <h1 className="text-3xl md:text-4xl font-bold mb-2">
            {greeting}, {user?.name?.split(' ')[0]}! 👋
          </h1>
          <p className="text-purple-100 text-lg opacity-90 font-medium">
            {randomQuote}
          </p>
          
          <div className="mt-6 flex gap-3">
            <span className="inline-flex items-center px-3 py-1 rounded-full bg-white/20 text-sm backdrop-blur-md border border-white/10">
              <span className="w-2 h-2 rounded-full bg-green-400 mr-2 animate-pulse"></span>
              Sistema Online
            </span>
            <span className="inline-flex items-center px-3 py-1 rounded-full bg-white/20 text-sm backdrop-blur-md border border-white/10 capitalize">
              Cargo: {user?.role}
            </span>
          </div>
        </div>
        
        {/* Elemento Decorativo de Fundo */}
        <div className="absolute top-0 right-0 -mt-4 -mr-4 w-48 h-48 bg-white/10 rounded-full blur-3xl"></div>
        <div className="absolute bottom-0 left-0 -mb-4 -ml-4 w-32 h-32 bg-brand-gold/20 rounded-full blur-2xl"></div>
        <ShoppingBag className="absolute right-10 bottom-[-20px] w-40 h-40 text-white/5 rotate-12" />
      </div>

      {/* --- STATUS EM TEMPO REAL (CARDS) --- */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        
        {/* Card: Novos Pedidos */}
        <div className="bg-white dark:bg-surface-dark p-5 rounded-2xl shadow-sm border border-gray-100 dark:border-brand-primary/20 flex items-center justify-between group hover:border-brand-primary/50 transition-all cursor-pointer"
             onClick={() => navigate('/dashboard/pedidos')}>
          <div>
            <p className="text-gray-500 dark:text-gray-400 font-medium text-sm">Fila de Pedidos</p>
            <h3 className="text-3xl font-bold text-brand-dark dark:text-white mt-1">{pendingOrders}</h3>
            <p className="text-xs text-brand-primary dark:text-brand-gold mt-1 font-bold animate-pulse">
              {pendingOrders > 0 ? 'Aguardando Aprovação' : 'Tudo limpo!'}
            </p>
          </div>
          <div className="p-4 bg-purple-50 dark:bg-brand-primary/20 rounded-xl text-brand-primary dark:text-brand-gold group-hover:scale-110 transition-transform">
            <Clock size={28} />
          </div>
        </div>

        {/* Card: Em Preparo */}
        <div className="bg-white dark:bg-surface-dark p-5 rounded-2xl shadow-sm border border-gray-100 dark:border-brand-primary/20 flex items-center justify-between">
          <div>
            <p className="text-gray-500 dark:text-gray-400 font-medium text-sm">Cozinha / Bar</p>
            <h3 className="text-3xl font-bold text-brand-dark dark:text-white mt-1">{preparingOrders}</h3>
            <p className="text-xs text-blue-500 mt-1 font-medium">Em produção agora</p>
          </div>
          <div className="p-4 bg-blue-50 dark:bg-blue-900/20 rounded-xl text-blue-600 dark:text-blue-400">
            <Zap size={28} />
          </div>
        </div>

        {/* Card: Entregas */}
        <div className="bg-white dark:bg-surface-dark p-5 rounded-2xl shadow-sm border border-gray-100 dark:border-brand-primary/20 flex items-center justify-between">
          <div>
            <p className="text-gray-500 dark:text-gray-400 font-medium text-sm">Entregas Hoje</p>
            <h3 className="text-3xl font-bold text-brand-dark dark:text-white mt-1">{deliveryOrders}</h3>
            <p className="text-xs text-green-500 mt-1 font-medium">Pedidos finalizados</p>
          </div>
          <div className="p-4 bg-green-50 dark:bg-green-900/20 rounded-xl text-green-600 dark:text-green-400">
            <CheckCircle size={28} />
          </div>
        </div>

        {/* Card: Alertas de Estoque */}
        {(user?.role === 'master' || lowStockItems.length > 0) && (
          <div 
            className={`p-5 rounded-2xl shadow-sm border flex items-center justify-between cursor-pointer transition-colors
              ${lowStockItems.length > 0 || outOfStockItems.length > 0
                ? 'bg-red-50 dark:bg-red-900/10 border-red-100 dark:border-red-900/30' 
                : 'bg-white dark:bg-surface-dark border-gray-100 dark:border-brand-primary/20'}`}
            onClick={() => navigate('/dashboard/catalogo')}
          >
            <div>
              <p className={`${lowStockItems.length > 0 ? 'text-red-600 dark:text-red-400' : 'text-gray-500 dark:text-gray-400'} font-medium text-sm`}>
                Alertas de Estoque
              </p>
              <h3 className={`text-3xl font-bold mt-1 ${lowStockItems.length > 0 ? 'text-red-700 dark:text-red-300' : 'text-brand-dark dark:text-white'}`}>
                {lowStockItems.length + outOfStockItems.length}
              </h3>
              <p className="text-xs mt-1 opacity-80 font-medium">
                {outOfStockItems.length > 0 ? `${outOfStockItems.length} itens esgotados!` : 'Itens abaixo do mínimo'}
              </p>
            </div>
            <div className={`p-4 rounded-xl ${lowStockItems.length > 0 ? 'bg-white/50 text-red-600' : 'bg-gray-50 dark:bg-white/5 text-gray-400'}`}>
              <AlertTriangle size={28} className={lowStockItems.length > 0 ? 'animate-bounce' : ''} />
            </div>
          </div>
        )}
      </div>

      {/* --- ATALHOS RÁPIDOS --- */}
      <div>
        <h2 className="text-xl font-bold text-brand-dark dark:text-white mb-4">Acesso Rápido</h2>
        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-4">
          {shortcuts.filter(s => s.roles.includes(user?.role)).map((item, idx) => (
            <button
              key={idx}
              onClick={() => navigate(item.action)}
              className="flex flex-col items-center justify-center p-6 bg-white dark:bg-surface-dark rounded-xl shadow-sm border border-gray-100 dark:border-brand-primary/20 hover:shadow-md hover:border-brand-primary/50 hover:-translate-y-1 transition-all group"
            >
              <div className={`w-14 h-14 rounded-full ${item.color} flex items-center justify-center text-white mb-3 shadow-lg group-hover:scale-110 transition-transform`}>
                <item.icon size={24} />
              </div>
              <span className="font-bold text-gray-700 dark:text-gray-200">{item.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* --- FEED DE ATIVIDADE RECENTE --- */}
      <div className="bg-white dark:bg-surface-dark rounded-2xl shadow-sm border border-gray-100 dark:border-brand-primary/20 p-6">
        <div className="flex justify-between items-center mb-6">
          <h2 className="text-lg font-bold text-brand-dark dark:text-white">Últimos Pedidos</h2>
          <button 
            onClick={() => navigate('/dashboard/pedidos')}
            className="text-sm text-brand-primary dark:text-brand-gold hover:underline font-medium"
          >
            Ver todos
          </button>
        </div>
        
        <div className="space-y-4">
          {/* Ordena por data (recente primeiro) e pega os 3 primeiros */}
          {orders.sort((a,b) => b.createdAt?.seconds - a.createdAt?.seconds).slice(0, 3).map((order) => (
            <div key={order.id} className="flex items-center justify-between p-3 hover:bg-gray-50 dark:hover:bg-brand-primary/5 rounded-lg transition-colors border-b border-gray-100 dark:border-brand-primary/10 last:border-0">
              <div className="flex items-center gap-4">
                <div className={`w-10 h-10 rounded-full flex items-center justify-center font-bold text-white text-xs shadow-md
                  ${order.type === 'delivery' ? 'bg-orange-500' : 'bg-blue-500'}`}>
                  {order.type === 'delivery' ? <Truck size={16} /> : <ShoppingBag size={16} />}
                </div>
                <div>
                  <h4 className="font-bold text-gray-800 dark:text-white text-sm">{order.customer}</h4>
                  <p className="text-xs text-gray-500 dark:text-gray-400 line-clamp-1">{order.items}</p>
                </div>
              </div>
              <div className="text-right">
                <span className={`text-xs font-bold px-2 py-1 rounded-full border capitalize
                  ${order.status === 'novo' ? 'bg-blue-100 text-blue-700 border-blue-200' : 
                    order.status === 'entregue' ? 'bg-green-100 text-green-700 border-green-200' : 'bg-yellow-100 text-yellow-700 border-yellow-200'}`}>
                  {order.status}
                </span>
                <p className="text-xs text-gray-400 mt-1">{order.time}</p>
              </div>
            </div>
          ))}
          {orders.length === 0 && <p className="text-center text-gray-400 text-sm py-4">Nenhum pedido hoje.</p>}
        </div>
      </div>

    </div>
  );
}