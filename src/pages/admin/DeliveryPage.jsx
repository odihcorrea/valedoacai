import { useState, useEffect, useMemo } from 'react';
import { 
  collection, query, where, onSnapshot, doc, getDoc, writeBatch, orderBy 
} from 'firebase/firestore';
import { db } from '../../services/firebase';
import { 
  Truck, MapPin, Clock, CheckCircle, Navigation, 
  User, Loader2, DollarSign, Timer, AlertCircle, X, ExternalLink, Bike, Wallet, History, ArrowRight, CreditCard, QrCode
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

export default function DeliveryPage() {
  const { user } = useAuth();

  // --- ESTADOS ---
  const [currentView, setCurrentView] = useState('logistics'); // 'logistics' | 'financial'
  const [deliveries, setDeliveries] = useState([]);
  const [couriers, setCouriers] = useState([]); 
  const [settlements, setSettlements] = useState([]); 
  const [loading, setLoading] = useState(true);
  const [filterStatus, setFilterStatus] = useState('todos');
  
  const [now, setNow] = useState(new Date());
  const [trackingCourier, setTrackingCourier] = useState(null); 

  // --- 1. BUSCAR DADOS ---
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 60000);

    const qCouriers = query(collection(db, "users"), where("role", "==", "entregador"));
    const unsubCouriers = onSnapshot(qCouriers, (snapshot) => {
      const list = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      setCouriers(list);
    });

    const qOrders = query(collection(db, "orders"), where("type", "==", "delivery"));
    const unsubOrders = onSnapshot(qOrders, (snapshot) => {
      const list = snapshot.docs.map(doc => ({ 
        id: doc.id, 
        ...doc.data(),
        displayId: doc.data().displayId || doc.id.substring(0, 5) 
      }));
      
      list.sort((a, b) => {
        const priority = { 'saiu': 1, 'rota': 2, 'pronto': 3, 'novo': 4, 'entregue': 5, 'finalizado': 6 };
        return (priority[a.status] || 99) - (priority[b.status] || 99);
      });
      
      setDeliveries(list.filter(d => d.status !== 'cancelado'));
      setLoading(false);
    });

    const qSettlements = query(collection(db, "settlements"), orderBy("timestamp", "desc"));
    const unsubSettlements = onSnapshot(qSettlements, (snapshot) => {
        const list = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
        setSettlements(list);
    });

    return () => {
      clearInterval(timer);
      unsubCouriers();
      unsubOrders();
      unsubSettlements();
    };
  }, []);

  // --- HELPERS ---
  const formatCurrency = (val) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(val || 0);

  const getElapsedTime = (startTimeISO) => {
    if (!startTimeISO) return "-";
    const start = new Date(startTimeISO);
    const diff = now - start;
    const minutes = Math.floor(diff / 60000);
    if (minutes < 60) return `${minutes} min`;
    const hours = Math.floor(minutes / 60);
    const mins = minutes % 60;
    return `${hours}h ${mins}m`;
  };

  const openTrackingModal = (courierId) => {
    const courier = couriers.find(c => c.id === courierId);
    if (courier) setTrackingCourier(courier);
    else alert("Dados do entregador não encontrados.");
  };

  const getStatusInfo = (status) => {
    switch(status) {
      case 'novo': return { label: 'Aguard. Cozinha', color: 'bg-gray-100 text-gray-600 border-gray-200', icon: Clock };
      case 'preparo': return { label: 'Em Preparo', color: 'bg-yellow-50 text-yellow-700 border-yellow-200', icon: Loader2 };
      case 'pronto': return { label: 'Aguard. Retirada', color: 'bg-blue-50 text-blue-700 border-blue-200', icon: Package };
      case 'rota': return { label: 'Aguard. Retirada', color: 'bg-blue-50 text-blue-700 border-blue-200', icon: Package };
      case 'saiu': return { label: 'EM ROTA', color: 'bg-orange-100 text-orange-700 border-orange-200 animate-pulse', icon: Bike };
      case 'entregue': return { label: 'Entregue', color: 'bg-green-100 text-green-700 border-green-200', icon: CheckCircle };
      case 'finalizado': return { label: 'Finalizado', color: 'bg-gray-200 text-gray-600 border-gray-300', icon: CheckCircle };
      default: return { label: status, color: 'bg-gray-100', icon: AlertCircle };
    }
  };

  const handleAdminSettlement = async (courierId, amount, pendingOrders) => {
      if (amount <= 0) return;
      if (!window.confirm(`Confirma o recebimento de ${formatCurrency(amount)} deste entregador?`)) return;

      try {
          const batch = writeBatch(db);
          const settlementRef = doc(collection(db, "settlements"));
          batch.set(settlementRef, {
              courierId: courierId,
              courierName: couriers.find(c => c.id === courierId)?.name || 'Desconhecido',
              amount: amount,
              receivedBy: `${user.name} (Admin)`,
              ordersCount: pendingOrders.length,
              timestamp: new Date(),
              date: new Date().toISOString().split('T')[0],
              type: 'manual_admin'
          });

          pendingOrders.forEach(order => {
              const ref = doc(db, "orders", order.id);
              batch.update(ref, { 
                  driverSettled: true,
                  settlementId: settlementRef.id,
                  settledAt: new Date()
              });
          });

          await batch.commit();
          alert("Baixa realizada com sucesso!");
      } catch (error) {
          console.error(error);
          alert("Erro ao realizar baixa.");
      }
  };

  // --- DADOS COMPUTADOS ---
  const stats = {
    waiting: deliveries.filter(d => ['novo', 'preparo', 'pronto', 'rota'].includes(d.status)).length,
    onRoute: deliveries.filter(d => d.status === 'saiu').length,
    completed: deliveries.filter(d => ['entregue', 'finalizado'].includes(d.status)).length,
    activeCouriers: couriers.length
  };

  const couriersFinancials = useMemo(() => {
    const today = new Date().toISOString().split('T')[0];

    return couriers.map(c => {
        // 1. Dinheiro Pendente (A ser repassado ao caixa)
        const pendingCashOrders = deliveries.filter(d => 
            d.courierId === c.id && 
            d.status === 'entregue' && 
            d.method === 'dinheiro' && 
            !d.driverSettled
        );
        const cashInHand = pendingCashOrders.reduce((acc, curr) => acc + curr.total, 0);
        
        // 2. Métodos Recebidos HOJE (Conferência)
        const ordersToday = deliveries.filter(d => 
            d.courierId === c.id && 
            (d.status === 'entregue' || d.status === 'finalizado') &&
            d.date === today
        );

        const deliveriesTodayCount = ordersToday.length;

        // Somatórios por método
        const pixReceived = ordersToday
            .filter(d => d.method === 'pix')
            .reduce((acc, curr) => acc + curr.total, 0);

        const cardReceived = ordersToday
            .filter(d => ['cartao', 'credito', 'debito'].includes(d.method))
            .reduce((acc, curr) => acc + curr.total, 0);

        return {
            ...c,
            pendingCashOrders,
            cashInHand,
            deliveriesToday: deliveriesTodayCount,
            pixReceived,
            cardReceived
        };
    });
  }, [couriers, deliveries]);

  const filteredDeliveries = deliveries.filter(d => {
    if (filterStatus === 'todos') return true;
    if (filterStatus === 'ativos') return ['novo', 'preparo', 'pronto', 'rota', 'saiu'].includes(d.status);
    if (filterStatus === 'rota') return d.status === 'saiu';
    if (filterStatus === 'finalizados') return ['entregue', 'finalizado'].includes(d.status);
    return true;
  });

  if (loading) return <div className="flex justify-center items-center h-64 text-brand-primary"><Loader2 className="animate-spin" size={40}/></div>;

  return (
    <div className="space-y-6 pb-20 animate-in fade-in">
      
      {/* --- HEADER E STATS --- */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="md:col-span-1 bg-orange-500 p-6 rounded-xl shadow-lg text-white relative overflow-hidden">
          <div className="relative z-10">
            <h2 className="text-lg font-bold opacity-90">Em Rota</h2>
            <div className="text-4xl font-bold mt-2 flex items-baseline gap-2">
              {stats.onRoute} 
              <span className="text-sm font-normal opacity-75">entregas</span>
            </div>
          </div>
          <Bike className="absolute right-[-10px] bottom-[-10px] opacity-20 text-white w-32 h-32 transform -rotate-12" />
        </div>

        <div className="bg-white dark:bg-surface-dark p-4 rounded-xl shadow-sm border border-gray-100 dark:border-brand-primary/20 flex items-center justify-between">
          <div><p className="text-sm text-gray-500">Aguardando</p><p className="text-2xl font-bold text-gray-800 dark:text-white">{stats.waiting}</p></div>
          <div className="p-2 bg-blue-100 text-blue-600 rounded-lg"><Clock size={24} /></div>
        </div>

        <div className="bg-white dark:bg-surface-dark p-4 rounded-xl shadow-sm border border-gray-100 dark:border-brand-primary/20 flex items-center justify-between">
          <div><p className="text-sm text-gray-500">Finalizados</p><p className="text-2xl font-bold text-gray-800 dark:text-white">{stats.completed}</p></div>
          <div className="p-2 bg-green-100 text-green-600 rounded-lg"><CheckCircle size={24} /></div>
        </div>
        
        <div className="bg-white dark:bg-surface-dark p-4 rounded-xl shadow-sm border border-gray-100 dark:border-brand-primary/20 flex items-center justify-between">
          <div><p className="text-sm text-gray-500">Entregadores</p><p className="text-2xl font-bold text-gray-800 dark:text-white">{stats.activeCouriers}</p></div>
          <div className="p-2 bg-purple-100 text-purple-600 rounded-lg"><User size={24} /></div>
        </div>
      </div>

      {/* --- MENU DE VISUALIZAÇÃO --- */}
      <div className="flex bg-gray-100 dark:bg-surface-dark p-1 rounded-xl w-fit border dark:border-brand-primary/20">
          <button onClick={() => setCurrentView('logistics')} className={`px-6 py-2 rounded-lg text-sm font-bold transition-all flex items-center gap-2 ${currentView === 'logistics' ? 'bg-white dark:bg-brand-primary shadow text-brand-primary dark:text-white' : 'text-gray-500'}`}>
            <Navigation size={16}/> Logística
          </button>
          <button onClick={() => setCurrentView('financial')} className={`px-6 py-2 rounded-lg text-sm font-bold transition-all flex items-center gap-2 ${currentView === 'financial' ? 'bg-white dark:bg-brand-primary shadow text-green-600 dark:text-white' : 'text-gray-500'}`}>
            <Wallet size={16}/> Financeiro
          </button>
      </div>

      {/* ======================= VISÃO LOGÍSTICA ======================= */}
      {currentView === 'logistics' && (
        <>
            <div className="flex flex-col md:flex-row justify-between items-center gap-4 bg-white dark:bg-surface-dark p-4 rounded-xl shadow-sm border border-gray-100 dark:border-brand-primary/20">
                <h2 className="font-bold text-lg text-brand-dark dark:text-white flex items-center gap-2"><Navigation size={20} className="text-brand-primary" /> Rotas Ativas</h2>
                <div className="flex gap-2 w-full md:w-auto">
                {['todos', 'ativos', 'rota', 'finalizados'].map(st => (
                    <button key={st} onClick={() => setFilterStatus(st)} className={`px-4 py-2 rounded-lg text-sm font-bold capitalize transition-colors ${filterStatus === st ? 'bg-brand-primary text-white shadow-md' : 'bg-gray-100 dark:bg-[#151226] text-gray-500'}`}>{st}</button>
                ))}
                </div>
            </div>

            <div className="hidden md:block bg-white dark:bg-surface-dark rounded-xl shadow-sm overflow-hidden border border-gray-100 dark:border-brand-primary/20">
                <table className="w-full text-left">
                <thead className="bg-gray-50 dark:bg-[#151226] text-gray-500 dark:text-gray-300 border-b border-gray-200 dark:border-brand-primary/20 text-xs uppercase">
                    <tr><th className="p-4">Pedido</th><th className="p-4">Cliente / Endereço</th><th className="p-4">Pagamento</th><th className="p-4">Entregador</th><th className="p-4">Status</th><th className="p-4 text-center">Rastreio</th></tr>
                </thead>
                <tbody className="divide-y divide-gray-100 dark:divide-brand-primary/10">
                    {filteredDeliveries.map(delivery => {
                    const statusInfo = getStatusInfo(delivery.status); const StatusIcon = statusInfo.icon;
                    return (
                        <tr key={delivery.id} className="hover:bg-gray-50 dark:hover:bg-brand-primary/5 transition-colors text-sm">
                        <td className="p-4"><span className="font-bold text-brand-primary dark:text-brand-gold text-lg block">{delivery.displayId}</span><span className="text-xs text-gray-400">{delivery.time}</span></td>
                        <td className="p-4 max-w-xs"><div className="font-bold text-gray-800 dark:text-white">{delivery.customer}</div><div className="text-gray-500 dark:text-gray-400 flex items-start gap-1 truncate" title={delivery.address}><MapPin size={14} className="mt-0.5 shrink-0" /> {delivery.address || 'Sem endereço'}</div></td>
                        <td className="p-4"><div className="flex flex-col"><span className="font-bold text-gray-700 dark:text-gray-300">{formatCurrency(delivery.total)}</span><span className="text-xs uppercase text-gray-500 bg-gray-100 px-1 rounded w-fit">{delivery.method || 'Dinheiro'}</span>{delivery.isPrePaid && <span className="text-[10px] text-green-600 font-bold">PAGO ONLINE</span>}</div></td>
                        <td className="p-4">{delivery.courierId ? (<div className="flex items-center gap-2"><div className="bg-purple-100 text-purple-700 p-1.5 rounded-full"><User size={14}/></div><span className="font-medium text-gray-700 dark:text-gray-200">{delivery.deliveryMan || 'Entregador'}</span></div>) : (<span className="text-gray-400 italic text-xs">Aguardando...</span>)}</td>
                        <td className="p-4"><div className={`inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-bold border ${statusInfo.color}`}><StatusIcon size={14}/> {statusInfo.label}</div>{delivery.status === 'saiu' && (<div className="mt-1 text-xs font-mono text-orange-600 font-bold flex items-center gap-1"><Timer size={12}/> {getElapsedTime(delivery.pickupTime)}</div>)}</td>
                        <td className="p-4 text-center">{delivery.courierId ? (<button onClick={() => openTrackingModal(delivery.courierId)} className="text-blue-500 hover:bg-blue-50 p-2 rounded-full transition"><MapPin size={20}/></button>) : (<span className="text-gray-300">-</span>)}</td>
                        </tr>
                    );
                    })}
                </tbody>
                </table>
            </div>
            
            {/* Lista Mobile */}
            <div className="md:hidden space-y-4">
                {filteredDeliveries.map(delivery => {
                    const statusInfo = getStatusInfo(delivery.status);
                    return (
                        <div key={delivery.id} className="bg-white dark:bg-surface-dark p-4 rounded-xl shadow-sm border border-gray-100 dark:border-brand-primary/20">
                            <div className="flex justify-between items-start mb-2"><div><span className="font-bold text-brand-primary dark:text-brand-gold">{delivery.displayId}</span><h4 className="font-bold text-gray-800 dark:text-white">{delivery.customer}</h4></div><div className={`px-2 py-1 rounded text-xs font-bold border ${statusInfo.color}`}>{statusInfo.label}</div></div>
                            <p className="text-sm text-gray-500 mb-2 truncate"><MapPin size={14} className="inline mr-1"/> {delivery.address}</p>
                            <div className="flex justify-between items-center bg-gray-50 dark:bg-[#151226] p-2 rounded-lg mb-2"><div><p className="text-xs text-gray-400">Entregador</p><p className="font-bold text-sm text-gray-700 dark:text-white">{delivery.deliveryMan || '...'}</p></div>{delivery.courierId && (<button onClick={() => openTrackingModal(delivery.courierId)} className="text-blue-500"><MapPin size={20}/></button>)}</div>
                            <div className="flex justify-between items-center border-t pt-2 dark:border-white/10"><span className="font-bold text-green-600">{formatCurrency(delivery.total)}</span>{delivery.status === 'saiu' && (<span className="text-xs font-mono font-bold text-orange-500 flex items-center gap-1"><Timer size={12}/> {getElapsedTime(delivery.pickupTime)}</span>)}</div>
                        </div>
                    )
                })}
            </div>
        </>
      )}

      {/* ======================= VISÃO FINANCEIRO ======================= */}
      {currentView === 'financial' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              
              {/* COLUNA ESQUERDA: CARDS DOS ENTREGADORES */}
              <div className="lg:col-span-2 space-y-4">
                  <h3 className="font-bold text-gray-700 dark:text-white flex items-center gap-2"><DollarSign size={20}/> Caixas dos Entregadores</h3>
                  
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {couriersFinancials.map(c => (
                          <div key={c.id} className="bg-white dark:bg-surface-dark p-5 rounded-xl shadow-sm border border-gray-100 dark:border-brand-primary/20 relative overflow-hidden">
                              <div className="flex items-center gap-3 mb-4">
                                  <div className="bg-purple-100 text-purple-700 p-2 rounded-full"><User size={24}/></div>
                                  <div>
                                      <h4 className="font-bold text-lg text-gray-800 dark:text-white">{c.name}</h4>
                                      <p className="text-xs text-gray-500">{c.deliveriesToday} entregas hoje</p>
                                  </div>
                              </div>
                              
                              <div className="bg-gray-50 dark:bg-[#151226] p-3 rounded-lg mb-4 space-y-3">
                                  <div className="border-b border-gray-200 dark:border-white/10 pb-2">
                                      <p className="text-xs text-gray-500 uppercase font-bold">A Repassar (Dinheiro)</p>
                                      <p className={`text-2xl font-black ${c.cashInHand > 0 ? 'text-red-500' : 'text-green-500'}`}>
                                          {formatCurrency(c.cashInHand)}
                                      </p>
                                  </div>
                                  
                                  <div className="grid grid-cols-2 gap-2 text-sm">
                                      <div>
                                          <p className="text-xs text-gray-400 flex items-center gap-1"><QrCode size={12}/> Pix Hoje</p>
                                          <p className="font-bold text-blue-600">{formatCurrency(c.pixReceived)}</p>
                                      </div>
                                      <div>
                                          <p className="text-xs text-gray-400 flex items-center gap-1"><CreditCard size={12}/> Cartão Hoje</p>
                                          <p className="font-bold text-purple-600">{formatCurrency(c.cardReceived)}</p>
                                      </div>
                                  </div>
                              </div>

                              <button 
                                  onClick={() => handleAdminSettlement(c.id, c.cashInHand, c.pendingCashOrders)}
                                  disabled={c.cashInHand <= 0}
                                  className="w-full py-2 bg-green-600 hover:bg-green-700 disabled:bg-gray-300 disabled:text-gray-500 text-white font-bold rounded-lg transition shadow-md flex items-center justify-center gap-2"
                              >
                                  <Wallet size={16}/> Receber Valor
                              </button>
                          </div>
                      ))}
                      {couriersFinancials.length === 0 && <p className="text-gray-400 italic">Nenhum entregador cadastrado.</p>}
                  </div>
              </div>

              {/* COLUNA DIREITA: HISTÓRICO GERAL */}
              <div className="bg-white dark:bg-surface-dark p-5 rounded-xl shadow-sm border border-gray-100 dark:border-brand-primary/20 h-fit max-h-[80vh] flex flex-col">
                  <h3 className="font-bold text-gray-700 dark:text-white flex items-center gap-2 mb-4"><History size={20}/> Histórico de Repasses</h3>
                  <div className="overflow-y-auto pr-2 space-y-3 custom-scrollbar flex-1">
                      {settlements.map(s => (
                          <div key={s.id} className="border-b border-gray-100 dark:border-white/5 pb-3 last:border-0">
                              <div className="flex justify-between items-start mb-1">
                                  <div>
                                      <p className="font-bold text-sm text-gray-800 dark:text-white">{s.courierName}</p>
                                      <p className="text-xs text-gray-400">{new Date(s.timestamp?.seconds * 1000).toLocaleString()}</p>
                                  </div>
                                  <span className="font-bold text-green-600">{formatCurrency(s.amount)}</span>
                              </div>
                              <div className="flex items-center gap-1 text-xs text-gray-500 bg-gray-50 dark:bg-white/5 px-2 py-1 rounded w-fit">
                                  <CheckCircle size={10} className="text-green-500"/> 
                                  Recebido por: {s.receivedBy}
                              </div>
                          </div>
                      ))}
                      {settlements.length === 0 && <p className="text-center text-sm text-gray-400">Sem histórico recente.</p>}
                  </div>
              </div>
          </div>
      )}

      {/* --- MODAL DE RASTREAMENTO --- */}
      {trackingCourier && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 animate-in fade-in">
          <div className="bg-white dark:bg-surface-dark w-full max-w-sm rounded-2xl shadow-2xl p-6 relative">
            <button onClick={() => setTrackingCourier(null)} className="absolute top-4 right-4 text-gray-400 hover:text-red-500"><X size={24}/></button>
            <div className="text-center mb-6">
              <div className="w-20 h-20 bg-blue-100 text-blue-600 rounded-full flex items-center justify-center mx-auto mb-3 border-4 border-white shadow-md"><User size={40}/></div>
              <h3 className="text-xl font-bold text-gray-800 dark:text-white">{trackingCourier.name}</h3>
              <p className="text-sm text-gray-500">Entregador</p>
            </div>
            <div className="bg-gray-50 dark:bg-[#151226] p-4 rounded-xl mb-4 text-sm space-y-2">
              <div className="flex justify-between"><span className="text-gray-500">Status:</span><span className="font-bold text-green-600">Online</span></div>
              <div className="flex justify-between"><span className="text-gray-500">Última atualização:</span><span className="font-bold text-gray-700 dark:text-white">{trackingCourier.location?.updatedAt ? new Date(trackingCourier.location.updatedAt).toLocaleTimeString() : 'Desconhecido'}</span></div>
            </div>
            {trackingCourier.location ? (
              <a href={`https://www.google.com/maps/search/?api=1&query=${trackingCourier.location.lat},${trackingCourier.location.lng}`} target="_blank" rel="noreferrer" className="block w-full bg-blue-600 text-white font-bold py-3 rounded-xl text-center shadow-lg hover:bg-blue-700 transition flex items-center justify-center gap-2"><ExternalLink size={18}/> ABRIR NO MAPA</a>
            ) : (
              <div className="bg-red-50 text-red-600 p-3 rounded-xl text-center text-sm font-bold border border-red-100 flex items-center justify-center gap-2"><AlertCircle size={18}/> Localização indisponível</div>
            )}
          </div>
        </div>
      )}

    </div>
  );
}