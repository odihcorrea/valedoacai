import { useState, useMemo, useEffect, useRef } from 'react';
import { useCatalog } from '../../context/CatalogContext';
import { useAuth } from '../../context/AuthContext';
import { 
  collection, onSnapshot, addDoc, query, updateDoc, doc
} from 'firebase/firestore';
import { db } from '../../services/firebase';
import { 
  Search, Plus, Minus, Trash2, CheckCircle, ChevronLeft, User, MessageSquare, 
  Bike, Utensils, X, Star, IceCream, LogOut, MapPin, AlertCircle, Info, Loader2,
  ShoppingCart, List, Clock, ChefHat, BellRing
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';

export default function WaiterPage() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const { items, tables } = useCatalog(); 

  // --- ESTADOS ---
  const [currentView, setCurrentView] = useState('home'); 
  const [activeTab, setActiveTab] = useState('tables'); 
  const [notification, setNotification] = useState(null);
  
  // Dados
  const [activeOrders, setActiveOrders] = useState([]);
  const [loadingOrders, setLoadingOrders] = useState(true);
  
  // REF para controle de som (notificar apenas novas mudanças para 'pronto')
  const prevProntoCount = useRef(0);

  // Pedido Atual
  const [orderType, setOrderType] = useState('mesa'); 
  const [selectedTable, setSelectedTable] = useState(null);
  const [customerInfo, setCustomerInfo] = useState({ name: '', obs: '', address: '' });
  const [cart, setCart] = useState([]);
  
  // Config Delivery
  const [deliveryPaymentType, setDeliveryPaymentType] = useState('entrega');
  const [deliveryMethod, setDeliveryMethod] = useState('dinheiro');
  const [deliveryChange, setDeliveryChange] = useState('');

  // UI Auxiliar
  const [selectedCategory, setSelectedCategory] = useState('Todos');
  const [searchTerm, setSearchTerm] = useState(''); 
  const [isProductModalOpen, setIsProductModalOpen] = useState(false);
  const [tableDetailModal, setTableDetailModal] = useState(null); 
  const [isSending, setIsSending] = useState(false); 
  
  // Produto em Edição
  const [currentProduct, setCurrentProduct] = useState(null);
  const [commonQty, setCommonQty] = useState({});
  const [specialQty, setSpecialQty] = useState({});

  // --- 1. DADOS COMPUTADOS ---
  const productsForSale = useMemo(() => items.filter(i => i.type === 'product' && i.available !== false), [items]);
  const categories = ['Todos', ...new Set(productsForSale.map(p => p.category))];
  const freeAddons = useMemo(() => items.filter(i => i.type === 'ingredient' && i.price === 0), [items]);
  const paidAddons = useMemo(() => items.filter(i => i.type === 'ingredient' && i.price > 0), [items]);

  // Conta quantos pedidos de MESA estão prontos aguardando retirada
  const ordersReadyCount = useMemo(() => {
    return activeOrders.filter(o => o.status === 'pronto' && o.type === 'mesa').length;
  }, [activeOrders]);

  // --- 2. SOM DE ALERTA ---
  const playAlertSound = () => {
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return;
      const ctx = new AudioContext();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      
      // Som de "Chamada" (Dois bipes agudos)
      osc.type = "square";
      
      // Bipe 1
      osc.frequency.setValueAtTime(880, ctx.currentTime); // Lá
      gain.gain.setValueAtTime(0.1, ctx.currentTime);
      gain.gain.setValueAtTime(0, ctx.currentTime + 0.1);

      // Bipe 2
      osc.frequency.setValueAtTime(880, ctx.currentTime + 0.2);
      gain.gain.setValueAtTime(0.1, ctx.currentTime + 0.2);
      gain.gain.exponentialRampToValueAtTime(0.00001, ctx.currentTime + 0.6);

      osc.start(ctx.currentTime);
      osc.stop(ctx.currentTime + 0.6);
    } catch(e) { console.error("Erro audio", e); }
  };

  // --- 3. MONITORAR PEDIDOS (REALTIME) ---
  useEffect(() => {
    const q = query(collection(db, "orders")); 
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const list = snapshot.docs.map(doc => ({ 
        id: doc.id, 
        ...doc.data(),
        displayId: doc.data().displayId || doc.id.substring(0, 5)
      }));
      
      const relevant = list.filter(o => 
        ['novo', 'preparo', 'pronto', 'saiu', 'entregue'].includes(o.status)
      );
      
      relevant.sort((a, b) => {
        const priority = { pronto: 1, preparo: 2, novo: 3, saiu: 4, entregue: 5 };
        return (priority[a.status] || 99) - (priority[b.status] || 99);
      });

      // LÓGICA DE NOTIFICAÇÃO SONORA
      // Conta quantos pedidos 'mesa' estão 'pronto'
      const currentProntoCount = relevant.filter(o => o.status === 'pronto' && o.type === 'mesa').length;
      
      // Se não estiver carregando e o número de prontos aumentou
      if (!loadingOrders && currentProntoCount > prevProntoCount.current) {
        playAlertSound();
        // Se estiver em outra aba, avisa visualmente também
        showToast(`🔔 ${currentProntoCount} pedido(s) pronto(s) para levar!`, "warning");
        if (navigator.vibrate) navigator.vibrate([200, 100, 200]); // Vibrar celular
      }
      prevProntoCount.current = currentProntoCount;

      setActiveOrders(relevant);
      setLoadingOrders(false);
    });
    return () => unsubscribe();
  }, [loadingOrders]);

  const isTableOccupied = (tableNum) => {
    return activeOrders.some(o => 
      o.type === 'mesa' && 
      o.status !== 'finalizado' && 
      o.customer === `Mesa ${String(tableNum).padStart(2, '0')}`
    );
  };

  // --- AÇÕES ---
  const showToast = (message, type = 'success') => {
    setNotification({ message, type });
    setTimeout(() => setNotification(null), 4000);
  };

  const formatCurrency = (val) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(val || 0);

  const handleMarkAsDelivered = async (orderId) => {
    try {
      await updateDoc(doc(db, "orders", orderId), { status: 'entregue' });
      showToast("Pedido entregue na mesa!", "success");
    } catch (error) {
      showToast("Erro ao atualizar.", "error");
    }
  };

  const handleSelectTable = (tableNum) => {
    if (isTableOccupied(tableNum)) {
      setTableDetailModal(tableNum);
      return;
    }
    setOrderType('mesa');
    setSelectedTable(tableNum);
    setCustomerInfo({ name: '', obs: '', address: '' });
    setCurrentView('setup');
  };

  const handleSelectNoTable = (type) => {
    setOrderType(type);
    setSelectedTable(null);
    setCustomerInfo({ name: '', obs: '', address: '' });
    setDeliveryPaymentType('entrega');
    setCurrentView('setup');
  };

  const finishOrder = async () => {
    if (cart.length === 0) return showToast("Carrinho vazio!", "error");
    
    let method = '';
    let change = '';
    if (orderType === 'delivery') {
        if (!customerInfo.address) return showToast("Endereço obrigatório!", "error");
        if (deliveryPaymentType === 'entrega') {
            method = deliveryMethod;
            change = deliveryChange;
        } else {
            method = 'Pago no Caixa';
        }
    }
    
    setIsSending(true);
    const displayId = `#${Math.floor(Math.random() * 9000) + 1000}`;
    const newOrder = {
      displayId,
      customer: orderType === 'mesa' ? `Mesa ${String(selectedTable).padStart(2, '0')}` : `${customerInfo.name || 'Cliente'}`,
      items: cart.map(i => `${i.qty}x ${i.name}${i.description ? ` (${i.description})` : ''}`).join(', '),
      status: 'novo',
      total: cart.reduce((acc, item) => acc + (item.price * item.qty), 0),
      time: new Date().toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'}),
      date: new Date().toISOString().split('T')[0],
      type: orderType,
      address: customerInfo.address || '',
      obs: customerInfo.obs || '',
      sellerId: user.uid,
      method, changeNeeded: change,
      isPrePaid: deliveryPaymentType === 'agora' && orderType === 'delivery',
      createdAt: new Date()
    };

    try {
      await addDoc(collection(db, "orders"), newOrder);
      showToast("Pedido enviado para a cozinha!", "success");
      setCart([]);
      setCustomerInfo({ name: '', obs: '', address: '' });
      setCurrentView('home');
      setActiveTab('orders'); 
    } catch (error) {
      showToast("Erro ao enviar pedido.", "error");
    } finally {
      setIsSending(false);
    }
  };

  // Produtos
  const handleProductClick = (product) => {
    if (product.customizable) {
      setCurrentProduct(product); setCommonQty({}); setSpecialQty({}); setIsProductModalOpen(true);
    } else {
      setCart(prev => [...prev, { ...product, qty: 1, id: Date.now() }]);
      showToast(`${product.name} adicionado!`, 'success');
    }
  };

  const updateAddonQty = (type, item, delta) => {
    const setFunc = type === 'common' ? setCommonQty : setSpecialQty;
    setFunc(prev => {
      const current = prev[item.name] || 0;
      const newVal = Math.max(0, current + delta);
      const newMap = { ...prev, [item.name]: newVal };
      if (newVal === 0) delete newMap[item.name];
      return newMap;
    });
  };

  const addCustomizedToCart = () => {
    let total = currentProduct.price;
    Object.entries(specialQty).forEach(([name, qty]) => {
      const addon = paidAddons.find(a => a.name === name);
      if (addon) total += addon.price * qty;
    });
    const desc = [...Object.entries(commonQty).map(e=>`${e[1]}x ${e[0]}`), ...Object.entries(specialQty).map(e=>`${e[1]}x ${e[0]}`)].join(', ');
    setCart(prev => [...prev, { ...currentProduct, id: Date.now(), price: total, description: desc, qty: 1 }]);
    setIsProductModalOpen(false);
    showToast("Adicionado!", "success");
  };

  const updateCartQty = (id, delta) => setCart(prev => prev.map(item => item.id === id ? { ...item, qty: Math.max(1, item.qty + delta) } : item));
  const cartTotal = cart.reduce((acc, item) => acc + (item.price * item.qty), 0);

  // --- RENDERIZAÇÃO ---

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-[#0D0B1A] flex flex-col relative overflow-hidden">
      
      {/* TOAST FLUTUANTE */}
      {notification && (
        <div className={`fixed top-4 left-1/2 transform -translate-x-1/2 z-[100] px-6 py-3 rounded-full shadow-2xl flex items-center gap-2 animate-in slide-in-from-top-4 duration-300 border font-bold text-sm whitespace-nowrap 
          ${notification.type === 'warning' ? 'bg-orange-100 border-orange-500 text-orange-800' : 'bg-white border-green-500 text-green-700'}`}>
          {notification.type === 'warning' ? <BellRing size={18} className="animate-pulse"/> : <CheckCircle size={18}/>}
          {notification.message}
        </div>
      )}

      {/* --- HOME VIEW (Mesas ou Pedidos) --- */}
      {currentView === 'home' && (
        <div className="pb-24 animate-in fade-in h-full flex flex-col">
          {/* Header */}
          <div className="bg-brand-primary p-5 rounded-b-3xl shadow-lg shrink-0">
            <div className="flex justify-between items-center text-white">
              <div>
                <p className="text-xs opacity-80">Olá, Garçom</p>
                <h2 className="text-xl font-bold">{user?.name?.split(' ')[0]}</h2>
              </div>
              <button onClick={() => { logout(); navigate('/'); }} className="p-2 bg-white/20 rounded-full hover:bg-white/30"><LogOut size={18}/></button>
            </div>
          </div>

          {/* CONTEÚDO PRINCIPAL (Muda com a Aba) */}
          <div className="flex-1 overflow-y-auto px-4 pt-6">
            
            {/* --- ABA MESAS --- */}
            {activeTab === 'tables' && (
              <>
                <h3 className="text-gray-500 dark:text-gray-400 font-bold mb-3 uppercase text-xs tracking-wider">Mapa de Mesas</h3>
                {loadingOrders ? (
                  <div className="text-center py-10"><Loader2 className="animate-spin mx-auto text-brand-primary"/></div>
                ) : (
                  <div className="grid grid-cols-3 gap-3">
                    {tables.map(table => {
                      const tableNum = Number(table.tableNum);
                      const occupied = isTableOccupied(tableNum);
                      return (
                        <button key={table.id} onClick={() => handleSelectTable(tableNum)}
                          className={`aspect-square rounded-2xl flex flex-col items-center justify-center shadow-sm border-2 transition-all active:scale-95 relative overflow-hidden ${occupied ? 'bg-red-50 border-red-200 text-red-500' : 'bg-white dark:bg-[#151226] border-transparent text-gray-700 dark:text-white'}`}>
                          <span className="text-2xl font-bold">{tableNum}</span>
                          <span className={`text-[10px] font-bold uppercase mt-1 ${occupied ? 'text-red-500' : 'text-green-500'}`}>{occupied ? 'Ocupada' : 'Livre'}</span>
                          {occupied && <div className="absolute top-1 right-1"><Info size={14}/></div>}
                        </button>
                      );
                    })}
                  </div>
                )}
                <div className="mt-8">
                  <h3 className="text-gray-500 dark:text-gray-400 font-bold mb-3 uppercase text-xs tracking-wider">Ações Rápidas</h3>
                  <div className="flex gap-3">
                    <button onClick={() => handleSelectNoTable('balcao')} className="flex-1 bg-orange-100 text-orange-700 p-4 rounded-xl flex flex-col items-center justify-center font-bold active:scale-95 shadow-sm"><Utensils className="mb-2"/> Balcão</button>
                    <button onClick={() => handleSelectNoTable('delivery')} className="flex-1 bg-blue-100 text-blue-700 p-4 rounded-xl flex flex-col items-center justify-center font-bold active:scale-95 shadow-sm"><Bike className="mb-2"/> Delivery</button>
                  </div>
                </div>
              </>
            )}

            {/* --- ABA PEDIDOS (STATUS) --- */}
            {activeTab === 'orders' && (
              <div className="space-y-4 pb-4">
                <h3 className="text-gray-500 dark:text-gray-400 font-bold mb-1 uppercase text-xs tracking-wider">Acompanhamento</h3>
                
                {/* Alerta Visual de Pedidos Prontos */}
                {ordersReadyCount > 0 && (
                    <div className="bg-green-100 border-l-4 border-green-500 text-green-700 p-4 mb-4 rounded shadow-md animate-pulse">
                        <p className="font-bold flex items-center gap-2"><BellRing size={20}/> {ordersReadyCount} pedido(s) pronto(s) para retirar!</p>
                    </div>
                )}

                {activeOrders.map(order => (
                  <div key={order.id} className={`bg-white dark:bg-surface-dark p-4 rounded-xl shadow-sm border-l-4 relative ${order.status === 'pronto' ? 'ring-2 ring-green-400' : ''}`}
                       style={{ borderLeftColor: order.status === 'pronto' ? '#22c55e' : order.status === 'preparo' ? '#eab308' : '#3b82f6' }}>
                    
                    <div className="flex justify-between items-start mb-2">
                      <div>
                        <span className="text-xs font-bold text-gray-400">#{order.displayId}</span>
                        <h4 className="font-bold text-gray-800 dark:text-white text-lg">{order.customer}</h4>
                        <span className="text-xs text-gray-500">{order.items}</span>
                      </div>
                      <div className={`px-2 py-1 rounded text-xs font-bold uppercase
                        ${order.status === 'novo' ? 'bg-blue-100 text-blue-700' :
                          order.status === 'preparo' ? 'bg-yellow-100 text-yellow-700' :
                          order.status === 'pronto' ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-600'}`}>
                        {order.status === 'novo' ? 'Enviado' : order.status}
                      </div>
                    </div>

                    {/* Barra de Progresso Visual */}
                    <div className="w-full bg-gray-100 h-1.5 rounded-full mt-3 overflow-hidden">
                       <div className={`h-full transition-all duration-500 
                         ${order.status === 'novo' ? 'w-1/4 bg-blue-500' :
                           order.status === 'preparo' ? 'w-2/4 bg-yellow-500' :
                           order.status === 'pronto' ? 'w-full bg-green-500' : 'w-full bg-gray-400'}`}>
                       </div>
                    </div>

                    {/* Botão de Ação: Se estiver PRONTO, Garçom entrega na mesa */}
                    {order.status === 'pronto' && order.type === 'mesa' && (
                       <button onClick={() => handleMarkAsDelivered(order.id)} className="w-full mt-3 bg-green-600 text-white font-bold py-3 rounded-lg text-sm shadow-md active:scale-95 flex items-center justify-center gap-2 animate-bounce">
                         <CheckCircle size={18}/> LEVAR PARA MESA
                       </button>
                    )}

                    {order.status === 'pronto' && order.type === 'delivery' && (
                       <div className="mt-2 text-xs text-center text-gray-500 italic">Aguardando Entregador...</div>
                    )}
                  </div>
                ))}
                {activeOrders.length === 0 && (
                   <div className="text-center py-10 opacity-50"><ChefHat size={48} className="mx-auto mb-2"/> <p>Cozinha vazia por enquanto.</p></div>
                )}
              </div>
            )}

          </div>

          {/* BOTTOM NAVIGATION */}
          <div className="fixed bottom-0 left-0 right-0 bg-white dark:bg-surface-dark border-t dark:border-white/10 flex justify-around p-2 z-20 shadow-lg">
             <button onClick={() => setActiveTab('tables')} className={`flex flex-col items-center gap-1 p-2 rounded-xl flex-1 transition ${activeTab === 'tables' ? 'text-brand-primary bg-brand-primary/10' : 'text-gray-400'}`}>
                <Utensils size={24}/>
                <span className="text-[10px] font-bold">Mesas / Novo</span>
             </button>
             <button onClick={() => setActiveTab('orders')} className={`flex flex-col items-center gap-1 p-2 rounded-xl flex-1 transition relative ${activeTab === 'orders' ? 'text-brand-primary bg-brand-primary/10' : 'text-gray-400'}`}>
                <div className="relative">
                   <List size={24}/>
                   {ordersReadyCount > 0 && (
                      <span className="absolute -top-2 -right-2 bg-red-500 text-white w-5 h-5 rounded-full text-xs flex items-center justify-center font-bold animate-pulse">
                         {ordersReadyCount}
                      </span>
                   )}
                </div>
                <span className="text-[10px] font-bold">Pedidos</span>
             </button>
          </div>
        </div>
      )}

      {/* --- VIEW 2: SETUP --- */}
      {currentView === 'setup' && (
        <div className="flex flex-col h-full animate-in slide-in-from-right-4">
          <div className="p-4 border-b dark:border-white/10 flex items-center bg-white dark:bg-[#151226]">
            <button onClick={() => setCurrentView('home')} className="p-2 -ml-2 text-gray-500"><ChevronLeft size={28}/></button>
            <h2 className="text-xl font-bold ml-2 dark:text-white">{orderType === 'mesa' ? `Mesa ${selectedTable}` : orderType === 'balcao' ? 'Balcão' : 'Delivery'}</h2>
          </div>

          <div className="p-6 flex-1 flex flex-col gap-5 bg-white dark:bg-[#0D0B1A]">
            <div>
              <label className="flex items-center gap-2 text-sm font-bold text-gray-500 mb-2"><User size={16}/> Cliente</label>
              <input className="w-full p-4 bg-gray-50 dark:bg-[#151226] dark:text-white rounded-xl border-none outline-none focus:ring-2 focus:ring-brand-primary text-lg shadow-inner"
                placeholder="Nome..." value={customerInfo.name} onChange={e => setCustomerInfo({...customerInfo, name: e.target.value})}/>
            </div>

            {orderType === 'delivery' && (
              <>
                <div>
                  <label className="flex items-center gap-2 text-sm font-bold text-gray-500 mb-2"><MapPin size={16}/> Endereço</label>
                  <input className="w-full p-4 bg-gray-50 dark:bg-[#151226] dark:text-white rounded-xl border-none outline-none focus:ring-2 focus:ring-brand-primary text-lg shadow-inner"
                    placeholder="Rua..." value={customerInfo.address} onChange={e => setCustomerInfo({...customerInfo, address: e.target.value})}/>
                </div>
                
                {/* Config Pagamento Delivery */}
                <div className="bg-blue-50 dark:bg-blue-900/10 p-4 rounded-xl border border-blue-100 dark:border-blue-900/30">
                   <p className="flex items-center gap-2 text-sm font-bold text-blue-700 dark:text-blue-300 mb-3"><DollarSign size={16}/> Pagamento</p>
                   
                   <div className="flex gap-2 mb-3">
                      <button onClick={() => setDeliveryPaymentType('entrega')} className={`flex-1 py-2 text-xs font-bold rounded-lg border transition ${deliveryPaymentType === 'entrega' ? 'bg-blue-600 text-white' : 'bg-white text-gray-500'}`}>Na Entrega</button>
                      <button onClick={() => setDeliveryPaymentType('agora')} className={`flex-1 py-2 text-xs font-bold rounded-lg border transition ${deliveryPaymentType === 'agora' ? 'bg-blue-600 text-white' : 'bg-white text-gray-500'}`}>Pagar no Caixa</button>
                   </div>

                   {deliveryPaymentType === 'entrega' && (
                      <div className="space-y-2">
                        <select className="w-full p-2 text-sm rounded-lg border" value={deliveryMethod} onChange={e => setDeliveryMethod(e.target.value)}>
                            <option value="dinheiro">Dinheiro</option>
                            <option value="pix">Pix (Maquininha)</option>
                            <option value="cartao">Cartão</option>
                        </select>
                        {deliveryMethod === 'dinheiro' && (
                            <input className="w-full p-2 text-sm rounded-lg border" placeholder="Troco p/..." value={deliveryChange} onChange={e => setDeliveryChange(e.target.value)} />
                        )}
                      </div>
                   )}
                   {deliveryPaymentType === 'agora' && (
                       <p className="text-xs text-blue-600 italic">Cliente deve pagar no caixa antes do envio.</p>
                   )}
                </div>
              </>
            )}

            <div>
              <label className="flex items-center gap-2 text-sm font-bold text-gray-500 mb-2"><MessageSquare size={16}/> Observação</label>
              <textarea className="w-full p-4 bg-gray-50 dark:bg-[#151226] dark:text-white rounded-xl border-none outline-none focus:ring-2 focus:ring-brand-primary shadow-inner"
                rows={3} placeholder="Ex: Sem cebola..." value={customerInfo.obs} onChange={e => setCustomerInfo({...customerInfo, obs: e.target.value})}/>
            </div>

            <button onClick={() => setCurrentView('menu')} className="mt-auto w-full bg-brand-primary text-white font-bold py-4 rounded-xl shadow-lg text-lg active:scale-95 transition-transform">
              Ir para Cardápio
            </button>
          </div>
        </div>
      )}

      {/* --- VIEW 3: MENU & CART --- */}
      {(currentView === 'menu' || currentView === 'cart') && (
        <div className="flex flex-col h-full bg-gray-50 dark:bg-[#0D0B1A] animate-in fade-in">
          <div className="bg-white dark:bg-surface-dark shadow-sm z-10 shrink-0">
            <div className="p-3 flex items-center justify-between">
              <button onClick={() => setCurrentView('home')} className="p-2 -ml-2 text-gray-500"><X size={24}/></button>
              <div className="text-center">
                <h3 className="font-bold text-brand-dark dark:text-white">{orderType === 'mesa' ? `Mesa ${selectedTable}` : 'Pedido'}</h3>
                <p className="text-xs text-gray-500 truncate max-w-[150px]">{customerInfo.name || 'Sem nome'}</p>
              </div>
              <div className="w-8"></div>
            </div>
            
            <div className="px-4 pb-3">
               <div className="relative mb-3">
                  <Search className="absolute left-3 top-2.5 text-gray-400" size={20} />
                  <input className="w-full pl-10 pr-4 py-2 border border-gray-200 dark:border-brand-primary/30 rounded-lg bg-gray-50 dark:bg-[#151226] text-brand-dark dark:text-white outline-none focus:ring-2 focus:ring-brand-primary"
                    placeholder="Buscar..." value={searchTerm} onChange={e => setSearchTerm(e.target.value)} />
               </div>
               <div className="flex gap-2 overflow-x-auto scrollbar-hide">
                 {categories.map(cat => (
                    <button key={cat} onClick={() => setSelectedCategory(cat)} className={`px-4 py-2 rounded-full text-sm font-bold whitespace-nowrap transition-colors ${selectedCategory === cat ? 'bg-brand-primary text-white shadow-md' : 'bg-gray-100 dark:bg-[#151226] text-gray-600 dark:text-gray-400'}`}>{cat}</button>
                 ))}
               </div>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-4 pb-32">
            <div className="grid grid-cols-1 gap-3">
              {productsForSale.filter(p => (selectedCategory === 'Todos' || p.category === selectedCategory) && p.name.toLowerCase().includes(searchTerm.toLowerCase())).map(product => (
                <div key={product.id} onClick={() => handleProductClick(product)} className="bg-white dark:bg-surface-dark p-4 rounded-xl shadow-sm flex justify-between items-center active:bg-gray-50 dark:active:bg-brand-primary/10 transition-colors">
                  <div><h4 className="font-bold text-gray-800 dark:text-white">{product.name}</h4><p className="text-green-600 font-bold mt-1">R$ {Number(product.price).toFixed(2)}</p></div>
                  <button className="bg-brand-light dark:bg-brand-primary/20 text-brand-primary dark:text-brand-gold p-3 rounded-full"><Plus size={20}/></button>
                </div>
              ))}
            </div>
          </div>

          {cart.length > 0 && (
            <div className={`fixed bottom-0 left-0 right-0 bg-white dark:bg-surface-dark border-t dark:border-white/10 p-4 shadow-[0_-5px_20px_rgba(0,0,0,0.1)] z-30 transition-all duration-300 ${currentView === 'cart' ? 'h-[60vh] rounded-t-3xl' : 'h-auto'}`}>
              <div className="flex justify-between items-center mb-3 cursor-pointer" onClick={() => setCurrentView(currentView === 'menu' ? 'cart' : 'menu')}>
                <div className="flex flex-col"><span className="text-gray-500 text-xs font-bold uppercase">Resumo</span><span className="text-brand-dark dark:text-white text-xl font-bold">R$ {cartTotal.toFixed(2)}</span></div>
                {currentView === 'menu' ? <span className="bg-brand-primary text-white px-3 py-1 rounded-full text-xs font-bold">{cart.length} itens</span> : <button className="bg-gray-100 p-2 rounded-full"><X size={16}/></button>}
              </div>
              
              {currentView === 'cart' ? (
                <div className="flex flex-col h-full pb-16">
                  <div className="flex-1 overflow-y-auto space-y-3 pr-2">
                    {cart.map((item, idx) => (
                      <div key={idx} className="flex justify-between items-start border-b dark:border-white/10 pb-2">
                        <div><p className="font-bold text-sm dark:text-white">{item.name}</p>{item.description && <p className="text-xs text-gray-500 max-w-[200px]">{item.description}</p>}</div>
                        <div className="flex items-center gap-3"><span className="font-bold text-sm dark:text-white">R$ {item.price.toFixed(2)}</span><button onClick={() => setCart(cart.filter((_,i)=>i!==idx))} className="text-red-500 p-1"><Trash2 size={18}/></button></div>
                      </div>
                    ))}
                  </div>
                  <div className="pt-4 mt-auto">
                    <button onClick={finishOrder} disabled={isSending} className="w-full py-4 bg-green-600 text-white font-bold rounded-xl shadow-md text-lg active:scale-95 disabled:opacity-50 flex justify-center gap-2">
                      {isSending ? <Loader2 className="animate-spin" /> : 'ENVIAR PEDIDO'}
                    </button>
                  </div>
                </div>
              ) : (
                <button onClick={() => setCurrentView('cart')} className="w-full bg-brand-primary text-white font-bold py-4 rounded-xl shadow-lg flex justify-center gap-2 active:scale-95">
                  <ShoppingCart size={20} /> Ver Carrinho ({cart.length})
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {/* --- MODAL DETALHES --- */}
      {tableDetailModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-surface-dark w-full max-w-sm rounded-2xl p-6 shadow-2xl relative">
            <button onClick={() => setTableDetailModal(null)} className="absolute top-4 right-4 text-gray-400 hover:text-white"><X size={24}/></button>
            <div className="text-center mb-6"><div className="w-16 h-16 bg-red-100 dark:bg-red-900/20 text-red-500 rounded-full flex items-center justify-center mx-auto mb-3"><Utensils size={32}/></div><h3 className="text-2xl font-bold text-brand-dark dark:text-white">Mesa {tableDetailModal}</h3><p className="text-sm text-red-500 font-bold uppercase tracking-wide">Ocupada</p></div>
            <div className="bg-gray-50 dark:bg-[#151226] rounded-xl p-4 mb-4 max-h-[200px] overflow-y-auto">
              {activeOrders.filter(o => o.customer === `Mesa ${String(tableDetailModal).padStart(2, '0')}`).map(order => (
                <div key={order.id} className="border-b dark:border-white/10 last:border-0 pb-2 mb-2"><div className="flex justify-between items-start mb-1"><span className="font-bold text-sm dark:text-white">{order.displayId}</span><span className="text-xs bg-yellow-100 text-yellow-800 px-2 rounded-full capitalize">{order.status}</span></div><p className="text-xs text-gray-500 dark:text-gray-400 mb-1">{order.items}</p><p className="text-xs font-bold text-green-600 text-right">R$ {order.total.toFixed(2)}</p></div>
              ))}
            </div>
            <button onClick={() => { setTableDetailModal(null); setOrderType('mesa'); setSelectedTable(tableDetailModal); setCurrentView('menu'); }} className="w-full bg-brand-primary text-white font-bold py-3 rounded-xl shadow-lg mb-2">Adicionar Itens</button>
            <button onClick={() => setTableDetailModal(null)} className="w-full text-gray-500 py-3 font-bold">Voltar</button>
          </div>
        </div>
      )}

      {/* --- MODAL PERSONALIZAÇÃO --- */}
      {isProductModalOpen && currentProduct && (
        <div className="fixed inset-0 z-50 bg-white dark:bg-[#0D0B1A] flex flex-col animate-in slide-in-from-bottom-10">
          <div className="p-4 border-b dark:border-white/10 flex justify-between items-center bg-gray-50 dark:bg-[#151226]">
            <div><h3 className="text-lg font-bold text-brand-dark dark:text-white">{currentProduct.name}</h3><p className="text-xs text-gray-500">Personalize o item</p></div>
            <button onClick={() => setIsProductModalOpen(false)} className="bg-gray-200 dark:bg-white/10 p-2 rounded-full"><X size={20}/></button>
          </div>
          <div className="flex-1 overflow-y-auto p-4 pb-24">
             {freeAddons.length > 0 && (
                <div className="mb-6"><h4 className="font-bold text-brand-primary dark:text-brand-gold mb-3 flex items-center gap-2"><Star size={16}/> Comuns</h4>
                <div className="grid grid-cols-2 gap-2">{freeAddons.map(item => (<button key={item.id} onClick={() => updateAddonQty('common', item, 1)} className="p-3 rounded-lg border flex justify-between"><span>{item.name}</span><div className="flex gap-1">{commonQty[item.name] > 0 && <span className="bg-brand-primary text-white w-5 h-5 rounded-full flex items-center justify-center text-xs">{commonQty[item.name]}</span>}</div></button>))}</div></div>
             )}
             {paidAddons.length > 0 && (
                <div><h4 className="font-bold text-brand-primary dark:text-brand-gold mb-3 flex items-center gap-2"><IceCream size={16}/> Especiais</h4>
                <div className="grid grid-cols-2 gap-2">{paidAddons.map(item => (<button key={item.id} onClick={() => updateAddonQty('special', item, 1)} className="p-3 rounded-lg border flex flex-col items-start"><div className="w-full flex justify-between"><span>{item.name}</span><span className="text-xs font-bold">+R${item.price}</span></div><div className="flex w-full justify-end mt-2 gap-1">{specialQty[item.name] > 0 && <span className="bg-purple-600 text-white w-5 h-5 rounded-full flex items-center justify-center text-xs">{specialQty[item.name]}</span>}</div></button>))}</div></div>
             )}
          </div>
          <div className="p-4 border-t bg-white dark:bg-[#151226] absolute bottom-0 left-0 right-0 shadow-lg">
            <button onClick={addCustomizedToCart} className="w-full bg-brand-primary text-white font-bold py-4 rounded-xl shadow-lg">Confirmar e Adicionar</button>
          </div>
        </div>
      )}
    </div>
  );
}