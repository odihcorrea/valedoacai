import { useState, useMemo, useEffect, useRef } from 'react';
import { useAuth } from '../../context/AuthContext';
import { 
  collection, query, where, onSnapshot, doc, updateDoc, writeBatch, orderBy, addDoc, setDoc 
} from 'firebase/firestore';
import { db } from '../../services/firebase';
import { 
  Bike, MapPin, Navigation, CheckCircle, 
  DollarSign, LogOut, Wallet, ArrowRight, Package, Loader2, Clock, Timer, User, FileText, X, History, ClipboardList
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';

export default function DriverPage() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  
  // --- ESTADOS ---
  const [activeTab, setActiveTab] = useState('available'); 
  const [orders, setOrders] = useState([]);
  const [settlements, setSettlements] = useState([]); // Histórico de acertos
  const [loading, setLoading] = useState(true);
  const [notification, setNotification] = useState(null);
  
  // Modais
  const [selectedOrder, setSelectedOrder] = useState(null); 
  const [paymentModalOrder, setPaymentModalOrder] = useState(null); 
  const [settlementModalOpen, setSettlementModalOpen] = useState(false);
  
  // Estado para Pagamento Flexível
  const [finalPaymentMethod, setFinalPaymentMethod] = useState('');
  
  // Estado para Ajuste de Contas
  const [settlementPassword, setSettlementPassword] = useState('');
  const [receiverName, setReceiverName] = useState(''); // Quem recebeu o dinheiro
  const [settlementError, setSettlementError] = useState('');

  // Refs e Timer
  const [now, setNow] = useState(new Date());
  const prevAvailableCount = useRef(0);
  const locationInterval = useRef(null);

  // --- HELPERS ---
  const showToast = (msg, type = 'success') => {
    setNotification({ msg, type });
    setTimeout(() => setNotification(null), 3000);
  };

  const formatCurrency = (val) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(val || 0);

  const getElapsedTime = (startTimeISO) => {
    if (!startTimeISO) return "00:00";
    const start = new Date(startTimeISO);
    const diff = now - start;
    const minutes = Math.floor(diff / 60000);
    const seconds = Math.floor((diff % 60000) / 1000);
    return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
  };

  // --- 1. EFEITOS (GPS, SOM, DADOS) ---
  
  // Som de Notificação
  const playNotificationSound = () => {
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return;
      const ctx = new AudioContext();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.type = "sine";
      osc.frequency.setValueAtTime(600, ctx.currentTime);
      osc.frequency.setValueAtTime(800, ctx.currentTime + 0.1);
      gain.gain.setValueAtTime(0.1, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.00001, ctx.currentTime + 0.5);
      osc.start(ctx.currentTime);
      osc.stop(ctx.currentTime + 0.5);
    } catch(e) {}
  };

  // Rastreamento GPS
  useEffect(() => {
    const updateLocation = () => {
      if (!navigator.geolocation) return;
      navigator.geolocation.getCurrentPosition(
        async (position) => {
          const { latitude, longitude } = position.coords;
          try {
            await updateDoc(doc(db, "users", user.uid), {
              location: { lat: latitude, lng: longitude, updatedAt: new Date().toISOString() }
            });
          } catch(e) { console.error("Erro GPS", e); }
        },
        (error) => console.error("Erro GPS Permissão", error),
        { enableHighAccuracy: true }
      );
    };

    updateLocation();
    locationInterval.current = setInterval(updateLocation, 30000);
    const timer = setInterval(() => setNow(new Date()), 1000);
    
    return () => {
      clearInterval(locationInterval.current);
      clearInterval(timer);
    };
  }, [user.uid]);

  const openMapWithRoute = (address) => {
    if (!address) return showToast("Endereço inválido", "error");
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition((pos) => {
        const { latitude, longitude } = pos.coords;
        const url = `https://www.google.com/maps/dir/?api=1&origin=${latitude},${longitude}&destination=${encodeURIComponent(address)}&travelmode=driving`;
        window.open(url, '_blank');
      }, () => {
        const url = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`;
        window.open(url, '_blank');
      });
    } else {
      const url = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`;
      window.open(url, '_blank');
    }
  };

  // Carregar Pedidos
  useEffect(() => {
    const q = query(collection(db, "orders"), where("type", "==", "delivery"));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const list = snapshot.docs.map(doc => ({ 
        id: doc.id, 
        ...doc.data(),
        displayId: doc.data().displayId || doc.id.substring(0, 5)
      }));
      
      const currentAvailable = list.filter(o => (o.status === 'pronto' || o.status === 'rota') && !o.courierId).length;
      if (!loading && currentAvailable > prevAvailableCount.current) {
        playNotificationSound();
        showToast("Nova entrega disponível!", "success");
        if (navigator.vibrate) navigator.vibrate([200, 100, 200]);
      }
      prevAvailableCount.current = currentAvailable;

      setOrders(list);
      setLoading(false);
    });
    return () => unsubscribe();
  }, [loading]);

  // Carregar Histórico de Acertos (Settlements)
  useEffect(() => {
    if (!user?.uid) return;

    // Removemos o 'orderBy' da query do Firestore para evitar erro de índice
    const q = query(collection(db, "settlements"), where("courierId", "==", user.uid));
    
    const unsubscribe = onSnapshot(q, (snapshot) => {
        const list = snapshot.docs.map(doc => ({ 
            id: doc.id, 
            ...doc.data() 
        }));
        
        // Ordenamos aqui no Javascript (Mais recente primeiro)
        list.sort((a, b) => {
            const timeA = a.timestamp?.seconds || 0;
            const timeB = b.timestamp?.seconds || 0;
            return timeB - timeA;
        });

        setSettlements(list);
    }, (error) => {
        console.error("Erro ao buscar histórico:", error);
    });

    return () => unsubscribe();
  }, [user.uid]);

  // --- 2. FILTROS DE DADOS ---
  const myData = useMemo(() => {
    const today = new Date().toISOString().split('T')[0];

    return {
      available: orders.filter(o => (o.status === 'pronto' || o.status === 'rota') && !o.courierId),
      myRoute: orders.filter(o => o.status === 'saiu' && o.courierId === user.uid),
      delivered: orders.filter(o => o.status === 'entregue' && o.courierId === user.uid && o.date === today),
      // Pendente de Acerto: Dinheiro na mão
      pendingSettlement: orders.filter(o => 
        o.status === 'entregue' &&
        o.courierId === user.uid &&
        (!o.method || o.method === 'dinheiro') &&
        !o.driverSettled 
      )
    };
  }, [orders, user.uid]);

  // --- AÇÕES ---

  const handlePickup = async (order) => {
    try {
      const orderRef = doc(db, "orders", order.id);
      await updateDoc(orderRef, {
        status: 'saiu',
        pickupTime: new Date().toISOString(),
        courierId: user.uid,
        deliveryMan: user.name
      });
      showToast("Pedido pego!", "success");
    } catch (error) {
      showToast("Erro ao pegar pedido.", "error");
    }
  };

  const openPaymentModal = (order) => {
    setPaymentModalOrder(order);
    setFinalPaymentMethod(order.method || 'dinheiro');
  };

  const handleConfirmDelivery = async () => {
    if (!paymentModalOrder) return;
    try {
      const orderRef = doc(db, "orders", paymentModalOrder.id);
      await updateDoc(orderRef, {
        status: 'entregue',
        deliveryTime: new Date().toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'}),
        method: finalPaymentMethod
      });
      showToast("Entrega finalizada!", "success");
      setPaymentModalOrder(null);
      setSelectedOrder(null);
    } catch (error) {
      showToast("Erro ao finalizar.", "error");
    }
  };

  const handleSettlementAuth = async () => {
    if (!receiverName.trim()) {
        setSettlementError('Informe quem recebeu o dinheiro!');
        return;
    }
    if (settlementPassword !== 'dinheirorecebido123#') {
      setSettlementError('Senha incorreta! Peça ao atendente.');
      return;
    }

    try {
      const batch = writeBatch(db);
      const totalAmount = myData.pendingSettlement.reduce((a,b)=>a+b.total,0);
      
      // 1. Criar registro de acerto
      const settlementRef = doc(collection(db, "settlements"));
      batch.set(settlementRef, {
          courierId: user.uid,
          courierName: user.name,
          amount: totalAmount,
          receivedBy: receiverName,
          ordersCount: myData.pendingSettlement.length,
          timestamp: new Date(),
          date: new Date().toISOString().split('T')[0]
      });

      // 2. Atualizar pedidos
      myData.pendingSettlement.forEach(order => {
        const ref = doc(db, "orders", order.id);
        batch.update(ref, { 
            driverSettled: true,
            settlementId: settlementRef.id 
        });
      });
      
      await batch.commit();
      showToast("Ajuste realizado com sucesso!", "success");
      setSettlementModalOpen(false);
      setSettlementPassword('');
      setReceiverName('');
      setSettlementError('');
    } catch (error) {
      showToast("Erro ao realizar ajuste.", "error");
    }
  };

  if (loading) return <div className="min-h-screen flex items-center justify-center bg-gray-900 text-white"><Loader2 className="animate-spin" size={40}/></div>;

  return (
    <div className="min-h-screen bg-gray-100 dark:bg-[#0D0B1A] flex flex-col pb-20">
      
      {/* HEADER */}
      <div className="bg-blue-600 p-5 rounded-b-3xl shadow-lg relative z-10">
        <div className="flex justify-between items-center text-white mb-2">
          <div className="flex items-center gap-3">
            <div className="bg-white/20 p-2 rounded-full"><Bike size={24}/></div>
            <div>
              <p className="text-xs opacity-80 uppercase font-bold">App Entregador</p>
              <h2 className="text-xl font-bold">{user?.name?.split(' ')[0]}</h2>
            </div>
          </div>
          <button onClick={() => { logout(); navigate('/'); }} className="p-2 bg-white/10 rounded-full hover:bg-white/20"><LogOut size={20}/></button>
        </div>
        
        <div className="mt-4 flex gap-2">
          <div className="flex-1 bg-blue-700/50 p-2 rounded-lg text-center cursor-pointer" onClick={() => setActiveTab('available')}>
            <span className="text-xs text-blue-100 block">Disponíveis</span>
            <span className="font-bold text-white text-lg">{myData.available.length}</span>
          </div>
          <div className="flex-1 bg-blue-700/50 p-2 rounded-lg text-center border border-orange-400/50 cursor-pointer" onClick={() => setActiveTab('my_route')}>
            <span className="text-xs text-orange-200 block">Na Bag</span>
            <span className="font-bold text-white text-lg">{myData.myRoute.length}</span>
          </div>
        </div>
      </div>

      {/* TOAST */}
      {notification && (
        <div className={`fixed top-4 left-1/2 transform -translate-x-1/2 z-[100] px-6 py-3 rounded-full shadow-xl font-bold text-sm flex items-center gap-2 animate-in slide-in-from-top-4 border whitespace-nowrap
          ${notification.type === 'error' ? 'bg-red-600 border-red-800 text-white' : 'bg-gray-800 border-gray-700 text-white'}`}>
          <CheckCircle size={18} className={notification.type === 'error' ? 'text-white' : 'text-green-400'}/> {notification.msg}
        </div>
      )}

      {/* ABAS */}
      <div className="flex p-4 gap-2">
        <button onClick={() => setActiveTab('available')} className={`flex-1 py-3 font-bold text-xs uppercase rounded-xl transition-all ${activeTab === 'available' ? 'bg-white dark:bg-surface-dark text-blue-600 shadow-md' : 'text-gray-500'}`}>
          Disponíveis ({myData.available.length})
        </button>
        <button onClick={() => setActiveTab('my_route')} className={`flex-1 py-3 font-bold text-xs uppercase rounded-xl transition-all ${activeTab === 'my_route' ? 'bg-white dark:bg-surface-dark text-orange-600 shadow-md' : 'text-gray-500'}`}>
          Minha Rota ({myData.myRoute.length})
        </button>
        <button onClick={() => setActiveTab('finance')} className={`flex-1 py-3 font-bold text-xs uppercase rounded-xl transition-all ${activeTab === 'finance' ? 'bg-white dark:bg-surface-dark text-green-600 shadow-md' : 'text-gray-500'}`}>
          Financeiro
        </button>
      </div>

      {/* CONTEÚDO */}
      <div className="flex-1 overflow-y-auto px-4 space-y-4">
        
        {/* === ABA 1: DISPONÍVEIS === */}
        {activeTab === 'available' && (
          <div className="space-y-3">
            {myData.available.length === 0 ? (
              <div className="text-center py-20 opacity-50">
                <Package size={64} className="mx-auto mb-4 text-gray-300"/>
                <p className="font-bold text-gray-500">Nenhum pedido aguardando retirada.</p>
              </div>
            ) : (
              myData.available.map(order => (
                <div key={order.id} className="bg-white dark:bg-surface-dark rounded-xl p-4 shadow-sm border border-gray-100 dark:border-white/5 flex flex-col gap-3">
                  <div className="flex justify-between items-start">
                    <div>
                      <span className="text-xs font-bold text-brand-primary bg-brand-light px-2 py-0.5 rounded">{order.displayId}</span>
                      <h4 className="font-bold text-gray-700 dark:text-white mt-1">{order.customer}</h4>
                      <p className="text-xs text-gray-400 line-clamp-1 flex items-center gap-1"><MapPin size={12}/> {order.address || "Ver endereço..."}</p>
                    </div>
                    <div className="text-right">
                      <span className="block font-bold text-gray-600 dark:text-gray-300">{formatCurrency(order.total)}</span>
                      <span className="text-[10px] text-gray-400 uppercase">{order.method}</span>
                    </div>
                  </div>
                  <button onClick={() => handlePickup(order)} className="w-full bg-blue-600 text-white font-bold py-3 rounded-lg text-sm active:scale-95 flex items-center justify-center gap-2 shadow-lg shadow-blue-500/30">
                    <Bike size={18}/> PEGAR CORRIDA
                  </button>
                </div>
              ))
            )}
          </div>
        )}

        {/* === ABA 2: MINHA ROTA === */}
        {activeTab === 'my_route' && (
          <div className="space-y-3">
            {myData.myRoute.length === 0 ? (
              <div className="text-center py-20 opacity-50">
                <Bike size={64} className="mx-auto mb-4 text-gray-300"/>
                <p className="font-bold text-gray-500">Sua bag está vazia.</p>
              </div>
            ) : (
              myData.myRoute.map(order => (
                <div key={order.id} 
                     onClick={() => setSelectedOrder(order)}
                     className="bg-white dark:bg-surface-dark rounded-xl p-4 shadow-lg border-l-4 border-orange-500 relative cursor-pointer active:scale-[0.98] transition-transform">
                  
                  <div className="absolute top-4 right-4 bg-orange-100 text-orange-700 px-2 py-1 rounded-full text-xs font-bold flex items-center gap-1 animate-pulse">
                    <Timer size={12}/> {getElapsedTime(order.pickupTime)}
                  </div>

                  <div className="mb-2">
                    <h4 className="font-bold text-gray-800 dark:text-white text-lg">{order.customer}</h4>
                    <p className="text-xs text-gray-500">{order.displayId}</p>
                  </div>
                  
                  <div className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-300 mb-3">
                    <MapPin size={16} className="text-blue-500"/>
                    <span className="truncate">{order.address}</span>
                  </div>

                  <div className="flex justify-between items-center pt-2 border-t dark:border-white/10">
                    <span className="font-bold text-green-600">{formatCurrency(order.total)}</span>
                    <span className="text-xs text-blue-500 font-bold flex items-center gap-1">Ver Detalhes <ArrowRight size={12}/></span>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* === ABA 3: FINANCEIRO DETALHADO === */}
        {activeTab === 'finance' && (
          <div className="space-y-6 animate-in fade-in">
            
            {/* Card Principal: Dinheiro na Mão */}
            <div className="bg-gray-800 text-white p-6 rounded-2xl shadow-xl border-l-4 border-orange-500">
              <div className="flex items-center gap-3 mb-6 border-b border-gray-700 pb-4">
                <div className="bg-orange-500 p-2 rounded-lg text-white"><Wallet size={24}/></div>
                <div>
                  <h3 className="text-lg font-bold">Caixa Atual</h3>
                  <p className="text-xs text-gray-400">Dinheiro em mãos a repassar</p>
                </div>
              </div>
              
              <div className="space-y-4">
                <div className="flex justify-between items-center text-orange-400">
                  <span className="text-sm font-bold flex items-center gap-2"><DollarSign size={14}/> Total Pendente</span>
                  <span className="font-bold text-3xl">
                    {formatCurrency(myData.pendingSettlement.reduce((a,b) => a + b.total, 0))}
                  </span>
                </div>
                
                <button 
                  onClick={() => setSettlementModalOpen(true)}
                  disabled={myData.pendingSettlement.length === 0}
                  className="w-full bg-white/10 hover:bg-white/20 text-white font-bold py-3 rounded-lg text-sm transition disabled:opacity-50"
                >
                  REALIZAR AJUSTE DE CONTAS
                </button>
              </div>
            </div>

            {/* Lista de Pedidos Pendentes de Acerto */}
            {myData.pendingSettlement.length > 0 && (
                <div>
                    <h3 className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">Pedidos a Acertar (Dinheiro)</h3>
                    <div className="space-y-2">
                        {myData.pendingSettlement.map(order => (
                            <div key={order.id} className="bg-white dark:bg-surface-dark p-3 rounded-lg flex justify-between items-center border border-red-100 dark:border-red-900/30">
                                <div>
                                    <p className="font-bold text-sm text-gray-700 dark:text-white">{order.customer}</p>
                                    <p className="text-[10px] text-gray-400">{order.displayId}</p>
                                </div>
                                <span className="font-bold text-red-500">{formatCurrency(order.total)}</span>
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {/* Histórico de Acertos (Settlements) */}
            <div>
               <h3 className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-2 flex items-center gap-2"><History size={14}/> Histórico de Repasses</h3>
               {settlements.length === 0 ? (
                   <p className="text-center text-sm text-gray-400 py-4">Nenhum repasse registrado.</p>
               ) : (
                   <div className="space-y-3">
                       {settlements.map(s => (
                           <div key={s.id} className="bg-white dark:bg-surface-dark p-4 rounded-xl shadow-sm border border-green-100 dark:border-green-900/30">
                               <div className="flex justify-between items-start mb-2">
                                   <div>
                                       <span className="text-xs text-gray-400 block">{new Date(s.timestamp.seconds * 1000).toLocaleString()}</span>
                                       <span className="font-bold text-green-600 text-lg block">{formatCurrency(s.amount)}</span>
                                   </div>
                                   <span className="bg-green-100 text-green-800 text-[10px] font-bold px-2 py-1 rounded uppercase">Repassado</span>
                               </div>
                               <div className="text-xs text-gray-500 dark:text-gray-400 border-t pt-2 dark:border-white/5">
                                   Recebido por: <strong className="text-gray-700 dark:text-gray-200">{s.receivedBy}</strong>
                               </div>
                           </div>
                       ))}
                   </div>
               )}
            </div>

          </div>
        )}

      </div>

      {/* --- MODAL DETALHES DO PEDIDO --- */}
      {selectedOrder && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center animate-in fade-in">
          <div className="bg-white dark:bg-surface-dark w-full max-w-md rounded-t-3xl sm:rounded-3xl p-6 shadow-2xl relative h-[85vh] sm:h-auto flex flex-col">
            
            <button onClick={() => setSelectedOrder(null)} className="absolute top-4 right-4 bg-gray-100 dark:bg-white/10 p-2 rounded-full"><X size={20}/></button>
            
            <div className="text-center mb-6 pt-4">
              <div className="text-6xl font-black text-brand-dark dark:text-white tracking-tighter tabular-nums">
                {getElapsedTime(selectedOrder.pickupTime)}
              </div>
              <p className="text-sm text-orange-500 font-bold uppercase tracking-widest mt-1">Tempo de Rota</p>
            </div>

            <div className="flex-1 overflow-y-auto space-y-4 mb-4">
              <div className="bg-gray-50 dark:bg-[#151226] p-4 rounded-xl">
                <div className="flex items-center gap-2 mb-2 text-gray-500 text-xs uppercase font-bold"><User size={14}/> Cliente</div>
                <h3 className="text-xl font-bold text-gray-800 dark:text-white">{selectedOrder.customer}</h3>
              </div>

              <div className="bg-gray-50 dark:bg-[#151226] p-4 rounded-xl">
                <div className="flex items-center gap-2 mb-2 text-gray-500 text-xs uppercase font-bold"><MapPin size={14}/> Endereço</div>
                <p className="text-lg text-gray-700 dark:text-gray-300 leading-snug">{selectedOrder.address}</p>
                <button onClick={() => openMapWithRoute(selectedOrder.address)} className="mt-3 w-full bg-blue-100 text-blue-700 py-2 rounded-lg font-bold text-sm flex items-center justify-center gap-2 hover:bg-blue-200">
                  <Navigation size={16}/> Abrir Rota GPS
                </button>
              </div>

              <div className="bg-gray-50 dark:bg-[#151226] p-4 rounded-xl">
                <div className="flex items-center gap-2 mb-2 text-gray-500 text-xs uppercase font-bold"><FileText size={14}/> Itens</div>
                <p className="text-gray-600 dark:text-gray-400 text-sm">{selectedOrder.items}</p>
              </div>
            </div>

            <div className="border-t pt-4 dark:border-white/10">
              <div className="flex justify-between items-center mb-4 px-2">
                <span className="text-sm text-gray-500">Valor Total</span>
                <span className="text-2xl font-bold text-green-600">{formatCurrency(selectedOrder.total)}</span>
              </div>
              <button 
                onClick={() => { setPaymentModalOrder(selectedOrder); setSelectedOrder(null); }}
                className="w-full bg-green-600 text-white font-bold py-4 rounded-xl text-lg shadow-lg active:scale-95 transition-transform flex items-center justify-center gap-2"
              >
                <CheckCircle size={24}/> FINALIZAR ENTREGA
              </button>
            </div>
          </div>
        </div>
      )}

      {/* --- MODAL CONFIRMAÇÃO DE PAGAMENTO --- */}
      {paymentModalOrder && (
        <div className="fixed inset-0 z-[60] bg-black/80 flex items-center justify-center p-4 animate-in zoom-in-95">
          <div className="bg-white dark:bg-surface-dark w-full max-w-sm rounded-2xl p-6 shadow-2xl">
            <h3 className="text-xl font-bold text-center mb-2 dark:text-white">Confirmar Entrega</h3>
            <p className="text-center text-sm text-gray-500 mb-6">Como o cliente pagou?</p>
            
            <div className="space-y-3 mb-6">
                <button onClick={() => setFinalPaymentMethod('dinheiro')} className={`w-full p-3 rounded-xl border font-bold flex justify-between items-center ${finalPaymentMethod === 'dinheiro' ? 'bg-green-100 border-green-500 text-green-800' : 'border-gray-200 text-gray-600'}`}>
                    <span>Dinheiro</span> {finalPaymentMethod === 'dinheiro' && <CheckCircle size={16}/>}
                </button>
                <button onClick={() => setFinalPaymentMethod('pix')} className={`w-full p-3 rounded-xl border font-bold flex justify-between items-center ${finalPaymentMethod === 'pix' ? 'bg-blue-100 border-blue-500 text-blue-800' : 'border-gray-200 text-gray-600'}`}>
                    <span>Pix</span> {finalPaymentMethod === 'pix' && <CheckCircle size={16}/>}
                </button>
                <button onClick={() => setFinalPaymentMethod('cartao')} className={`w-full p-3 rounded-xl border font-bold flex justify-between items-center ${finalPaymentMethod === 'cartao' ? 'bg-purple-100 border-purple-500 text-purple-800' : 'border-gray-200 text-gray-600'}`}>
                    <span>Cartão</span> {finalPaymentMethod === 'cartao' && <CheckCircle size={16}/>}
                </button>
            </div>
            
            {finalPaymentMethod === 'dinheiro' && (
               <div className="bg-yellow-50 text-yellow-800 p-3 rounded-lg mb-6 text-sm text-center font-bold">
                   Receber: {formatCurrency(paymentModalOrder.total)}
                   {paymentModalOrder.changeNeeded && <span className="block text-xs font-normal">Troco p/ {paymentModalOrder.changeNeeded}</span>}
               </div>
            )}

            <div className="flex gap-3">
              <button onClick={() => setPaymentModalOrder(null)} className="flex-1 py-3 text-gray-500 font-bold border rounded-xl">Voltar</button>
              <button onClick={handleConfirmDelivery} className="flex-1 bg-green-600 text-white font-bold py-3 rounded-xl shadow-lg">
                CONFIRMAR
              </button>
            </div>
          </div>
        </div>
      )}

      {/* --- MODAL AJUSTE DE CONTAS (SENHA + NOME) --- */}
      {settlementModalOpen && (
        <div className="fixed inset-0 z-[60] bg-black/80 flex items-center justify-center p-4 animate-in zoom-in-95">
          <div className="bg-white dark:bg-surface-dark w-full max-w-sm rounded-2xl p-6 shadow-2xl">
            <div className="text-center mb-6">
              <div className="w-16 h-16 bg-green-100 text-green-600 rounded-full flex items-center justify-center mx-auto mb-3">
                <Wallet size={32}/>
              </div>
              <h3 className="text-xl font-bold dark:text-white">Confirmação de Caixa</h3>
              <p className="text-sm text-gray-500">Repasse o valor para um responsável.</p>
            </div>

            <div className="text-center py-4 border-y border-dashed border-gray-300 dark:border-gray-700 mb-6">
              <span className="text-3xl font-black text-brand-dark dark:text-white">
                {formatCurrency(myData.pendingSettlement.reduce((a,b)=>a+b.total,0))}
              </span>
              <p className="text-xs text-gray-400 mt-1 uppercase font-bold">Valor a Entregar</p>
            </div>

            <div className="space-y-3">
                <div>
                    <label className="text-xs font-bold text-gray-500 ml-1">Quem recebeu?</label>
                    <input 
                        type="text" 
                        className="w-full p-3 border rounded-xl bg-gray-50 dark:bg-black/20 dark:text-white outline-none" 
                        placeholder="Nome do Atendente/Master"
                        value={receiverName}
                        onChange={e => setReceiverName(e.target.value)}
                    />
                </div>
                <div>
                    <label className="text-xs font-bold text-gray-500 ml-1">Senha de Autorização</label>
                    <input 
                        type="password" 
                        className="w-full p-3 border rounded-xl text-center text-lg tracking-widest bg-gray-50 dark:bg-black/20 dark:text-white outline-none" 
                        placeholder="••••••"
                        value={settlementPassword}
                        onChange={e => setSettlementPassword(e.target.value)}
                    />
                </div>
            </div>
            
            {settlementError && <p className="text-xs text-red-500 text-center mt-3 font-bold">{settlementError}</p>}

            <div className="flex gap-3 mt-6">
              <button onClick={() => { setSettlementModalOpen(false); setSettlementError(''); setSettlementPassword(''); setReceiverName(''); }} className="flex-1 py-3 text-gray-500 font-bold border rounded-xl">Cancelar</button>
              <button onClick={handleSettlementAuth} className="flex-1 bg-brand-primary text-white font-bold py-3 rounded-xl shadow-lg">
                AUTORIZAR
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}