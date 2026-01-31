import { useState, useEffect, useMemo } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useCatalog } from '../../context/CatalogContext';
import { 
  Search, ShoppingCart, Plus, Minus, Trash2, 
  CreditCard, Banknote, QrCode, User, MapPin, 
  Coffee, X, CheckCircle, DollarSign, Lock, Unlock,
  Truck, IceCream, Star, ChevronRight, List, ArrowLeft, Bike, AlertCircle, Loader2, FileText, Save
} from 'lucide-react';
import { collection, addDoc, doc, onSnapshot, setDoc, query, where, getDocs, updateDoc } from 'firebase/firestore';
import { db } from '../../services/firebase';

export default function SalesPoint() {
  const { items } = useCatalog();
  const { user, usersList } = useAuth();

  // --- CONTROLE DE CAIXA ---
  const todayDate = new Date().toISOString().split('T')[0];
  const [cashierStatus, setCashierStatus] = useState('loading');
  const [cashierData, setCashierData] = useState(null);
  const [initialCash, setInitialCash] = useState('');

  // --- DADOS DO PEDIDO ---
  const [currentStep, setCurrentStep] = useState('loading');
  const [orderType, setOrderType] = useState(null);
  const [selectedTable, setSelectedTable] = useState(null);
  const [customerInfo, setCustomerInfo] = useState({ name: '', address: '' });
  const [cart, setCart] = useState([]);

  // --- UI ---
  const [selectedCategory, setSelectedCategory] = useState('Todos');
  const [searchTerm, setSearchTerm] = useState('');
  const [mobileTab, setMobileTab] = useState('catalog');
  const [notification, setNotification] = useState(null);

  // --- MODAIS ---
  const [infoModalOpen, setInfoModalOpen] = useState(false); 
  const [isProductModalOpen, setIsProductModalOpen] = useState(false);
  const [currentProduct, setCurrentProduct] = useState(null);
  const [commonQty, setCommonQty] = useState({}); 
  const [specialQty, setSpecialQty] = useState({}); 
  
  // --- PAGAMENTO E FECHAMENTO ---
  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false);
  const [isClosingModalOpen, setIsClosingModalOpen] = useState(false);
  const [closingReport, setClosingReport] = useState(null);
  const [paymentMethod, setPaymentMethod] = useState('');
  const [changeAmount, setChangeAmount] = useState('');
  const [successModal, setSuccessModal] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);

  // --- 1. DADOS COMPUTADOS ---
  const productsForSale = useMemo(() => items.filter(i => i.type === 'product' && i.available !== false), [items]);
  const freeAddons = useMemo(() => items.filter(i => i.type === 'ingredient' && i.price === 0), [items]);
  const paidAddons = useMemo(() => items.filter(i => i.type === 'ingredient' && i.price > 0), [items]);
  const categories = ['Todos', ...new Set(productsForSale.map(p => p.category))];

  // --- 2. MONITORAR CAIXA ---
  useEffect(() => {
    const docRef = doc(db, "cashiers", todayDate);
    const unsubscribe = onSnapshot(docRef, (docSnap) => {
      if (docSnap.exists()) {
        const data = docSnap.data();
        setCashierData(data);
        if (data.isOpen) {
          setCashierStatus('open');
          setCurrentStep(curr => (curr === 'loading' || curr === 'cashier') ? 'selection' : curr);
        } else {
          setCashierStatus('finished');
          setCurrentStep('cashier_finished');
        }
      } else {
        setCashierStatus('closed');
        setCurrentStep('cashier');
      }
    });
    return () => unsubscribe();
  }, [todayDate]);

  // --- HELPERS ---
  const showToast = (message, type = 'error') => {
    setNotification({ message, type });
    setTimeout(() => setNotification(null), 3000);
  };

  const formatCurrency = (val) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(val || 0);

  // --- AÇÕES DO CAIXA ---
  const handleOpenCashier = async () => {
    if (!initialCash) return showToast('Informe o valor inicial!', 'error');
    setIsProcessing(true);
    try {
      await setDoc(doc(db, "cashiers", todayDate), {
        date: todayDate,
        isOpen: true,
        openedBy: user.name,
        openedById: user.uid,
        initialCash: parseFloat(initialCash),
        openedAt: new Date().toISOString()
      });
    } catch (error) {
      showToast("Erro ao abrir caixa.", "error");
    } finally {
      setIsProcessing(false);
    }
  };

  const prepareClosingReport = async () => {
    setIsProcessing(true);
    try {
      const q = query(collection(db, "orders"), where("date", "==", todayDate), where("status", "==", "entregue"));
      const snapshot = await getDocs(q);
      const orders = snapshot.docs.map(d => d.data());

      const report = {
        totalSales: 0,
        methods: { dinheiro: 0, pix: 0, credito: 0, debito: 0 },
        sellers: {},
        couriers: {},
        ordersCount: orders.length
      };

      orders.forEach(order => {
        report.totalSales += order.total;
        const method = order.method ? order.method.toLowerCase() : 'dinheiro';
        if (report.methods[method] !== undefined) report.methods[method] += order.total;
        
        if (order.sellerId) {
          const sellerName = usersList.find(u => u.id === order.sellerId)?.name || 'Desconhecido';
          report.sellers[sellerName] = (report.sellers[sellerName] || 0) + order.total;
        }

        if (order.type === 'delivery' && method === 'dinheiro' && order.deliveryMan) {
          report.couriers[order.deliveryMan] = (report.couriers[order.deliveryMan] || 0) + order.total;
        }
      });

      setClosingReport(report);
      setIsClosingModalOpen(true);
    } catch (error) {
      showToast("Erro ao gerar relatório.", "error");
    } finally {
      setIsProcessing(false);
    }
  };

  const confirmCloseCashier = async () => {
    if(!window.confirm("Tem certeza que deseja fechar o caixa?")) return;
    setIsProcessing(true);
    try {
      await updateDoc(doc(db, "cashiers", todayDate), {
        isOpen: false,
        closedAt: new Date().toISOString(),
        closedBy: user.name,
        finalReport: closingReport
      });
      await addDoc(collection(db, "closures"), {
        date: todayDate,
        initialCash: cashierData.initialCash,
        totalSales: closingReport.totalSales,
        difference: 0,
        responsible: user.name,
        ...closingReport
      });
      setIsClosingModalOpen(false);
    } catch (error) {
      showToast("Erro ao fechar.", "error");
    } finally {
      setIsProcessing(false);
    }
  };

  // --- LÓGICA DE PEDIDOS ---
  const handleSelectService = (type, tableId = null) => {
    setOrderType(type);
    if (type === 'mesa') setSelectedTable(tableId);
    setInfoModalOpen(true);
  };

  const startSale = () => {
    setInfoModalOpen(false);
    setCurrentStep('pos');
  };

  const cancelOrder = () => {
    if (confirm('Cancelar pedido atual?')) {
      setCart([]);
      setCustomerInfo({ name: '', address: '' });
      setSelectedTable(null);
      setCurrentStep('selection');
    }
  };

  const saveDraft = async () => {
    if (cart.length === 0) return showToast("Carrinho vazio!", "error");
    setIsProcessing(true);

    const displayId = `#${Math.floor(Math.random() * 9000) + 1000}`;
    const draftOrder = {
      displayId,
      customer: orderType === 'mesa' ? `Mesa ${selectedTable}` : `${customerInfo.name || 'Cliente (Rascunho)'}`,
      address: customerInfo.address || '',
      items: cart.map(i => `${i.qty}x ${i.name}${i.description ? ` (${i.description})` : ''}`).join(', '),
      status: 'rascunho', // Status específico
      total: cartTotal,
      time: new Date().toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'}),
      date: todayDate,
      type: orderType,
      sellerId: user.uid,
      createdAt: new Date()
    };

    try {
      await addDoc(collection(db, "orders"), draftOrder);
      showToast("Rascunho salvo!", "success");
      setCart([]);
      setCustomerInfo({ name: '', address: '' });
      setCurrentStep('selection');
    } catch (e) {
      showToast("Erro ao salvar rascunho.", "error");
    } finally {
      setIsProcessing(false);
    }
  };

  const handleProductClick = (product) => {
    if (product.customizable) {
      setCurrentProduct(product);
      setCommonQty({});
      setSpecialQty({});
      setIsProductModalOpen(true);
    } else {
      addToCart(product);
      showToast(`${product.name} adicionado!`, 'success');
    }
  };

  const updateAddonQty = (type, item, delta) => {
    const setFunc = type === 'common' ? setCommonQty : setSpecialQty;
    setFunc(prev => {
      const name = item.name;
      const currentVal = prev[name] || 0;
      const newVal = Math.max(0, currentVal + delta);
      const newMap = { ...prev, [name]: newVal };
      if (newVal === 0) delete newMap[name];
      return newMap;
    });
  };

  const calculateItemTotal = () => {
    if (!currentProduct) return 0;
    let total = currentProduct.price;
    Object.entries(specialQty).forEach(([name, qty]) => {
      const addon = paidAddons.find(a => a.name === name);
      if (addon) total += addon.price * qty;
    });
    return total;
  };

  const addCustomizedToCart = () => {
    const finalPrice = calculateItemTotal();
    const commonDesc = Object.entries(commonQty).map(([k, v]) => `${v}x ${k}`).join(', ');
    const specialDesc = Object.entries(specialQty).map(([k, v]) => `${v}x ${k}`).join(', ');
    const fullDescription = [commonDesc, specialDesc].filter(Boolean).join(' | ');

    setCart([...cart, {
      ...currentProduct,
      id: Date.now(),
      price: finalPrice,
      description: fullDescription || 'Padrão',
      qty: 1
    }]);
    setIsProductModalOpen(false);
    showToast('Adicionado com sucesso!', 'success');
  };

  const addToCart = (product) => {
    setCart(prev => {
      const existing = prev.find(item => item.id === product.id && !item.description);
      if (existing) return prev.map(item => item.id === product.id ? { ...item, qty: item.qty + 1 } : item);
      return [...prev, { ...product, qty: 1 }];
    });
  };

  const updateQty = (id, delta) => setCart(prev => prev.map(item => item.id === id ? { ...item, qty: Math.max(1, item.qty + delta) } : item));
  const removeFromCart = (id) => setCart(prev => prev.filter(item => item.id !== id));
  const cartTotal = cart.reduce((acc, item) => acc + (item.price * item.qty), 0);

  const handleCheckout = () => {
    if (cart.length === 0) return showToast('Carrinho vazio!', 'error');
    setIsCheckoutOpen(true);
  };

  const confirmSale = async () => {
    setIsProcessing(true);
    const displayId = `#${Math.floor(Math.random() * 9000) + 1000}`;
    
    const newOrder = {
      displayId,
      customer: orderType === 'mesa' ? `Mesa ${selectedTable}` : `${customerInfo.name || 'Cliente Balcão'}`,
      address: customerInfo.address || '',
      items: cart.map(i => `${i.qty}x ${i.name}${i.description ? ` (${i.description})` : ''}`).join(', '),
      status: orderType === 'balcao' ? 'entregue' : 'novo', 
      total: cartTotal,
      time: new Date().toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'}),
      date: todayDate,
      type: orderType,
      method: paymentMethod,
      sellerId: user.uid,
      createdAt: new Date()
    };

    try {
      await addDoc(collection(db, "orders"), newOrder);
      setIsCheckoutOpen(false);
      setSuccessModal(true);
      setTimeout(() => {
        setSuccessModal(false);
        setCart([]);
        setCustomerInfo({ name: '', address: '' });
        setPaymentMethod('');
        setCurrentStep('selection');
      }, 2000);
    } catch (e) {
      showToast("Erro ao salvar venda", "error");
    } finally {
      setIsProcessing(false);
    }
  };

  // --- RENDERIZAÇÃO ---

  if (cashierStatus === 'loading') return <div className="h-screen flex items-center justify-center"><Loader2 className="animate-spin text-brand-primary" size={40}/></div>;

  if (cashierStatus === 'finished') {
    return (
      <div className="flex flex-col items-center justify-center h-[calc(100vh-100px)] text-center space-y-6 p-4">
        <div className="bg-red-100 p-8 rounded-full text-red-600"><Lock size={64} /></div>
        <h1 className="text-3xl font-bold text-gray-800 dark:text-white">Caixa Encerrado</h1>
        <p className="text-gray-500">O caixa de hoje ({todayDate}) já foi fechado.</p>
      </div>
    );
  }

  if (currentStep === 'cashier') {
    return (
      <div className="flex flex-col items-center justify-center h-[calc(100vh-100px)] text-center space-y-6 p-4 animate-in fade-in">
        <div className="bg-brand-primary/10 p-8 rounded-full">
          <Lock size={64} className="text-brand-primary dark:text-brand-gold" />
        </div>
        <div>
          <h1 className="text-3xl font-bold text-brand-dark dark:text-white">Abrir Caixa</h1>
          <p className="text-gray-500 dark:text-gray-400">Nenhum caixa aberto para o dia {todayDate}.</p>
        </div>
        <div className="bg-white dark:bg-surface-dark p-6 rounded-xl shadow-lg border border-gray-100 dark:border-brand-primary/20 w-full max-w-sm">
          <label className="block text-left text-sm font-bold mb-2 text-gray-700 dark:text-gray-300">Fundo de Troco (R$)</label>
          <input type="number" className="w-full p-3 border rounded-lg mb-4 text-xl font-bold bg-gray-50 dark:bg-[#151226] dark:text-white outline-none focus:ring-2 focus:ring-brand-primary"
            placeholder="0,00" value={initialCash} onChange={e => setInitialCash(e.target.value)} autoFocus />
          <button onClick={handleOpenCashier} disabled={isProcessing} className="w-full bg-green-600 hover:bg-green-700 text-white font-bold py-3 rounded-lg flex items-center justify-center gap-2 shadow-lg disabled:opacity-50">
            {isProcessing ? <Loader2 className="animate-spin"/> : <><Unlock size={20} /> INICIAR OPERAÇÃO</>}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-[calc(100vh-80px)] overflow-hidden animate-in fade-in duration-300 relative">
      
      {notification && (
        <div className={`fixed top-6 left-1/2 transform -translate-x-1/2 z-[100] px-6 py-3 rounded-full shadow-2xl flex items-center gap-3 animate-in slide-in-from-top-4 duration-300 border
          ${notification.type === 'error' ? 'bg-red-100 border-red-200 text-red-700' : 'bg-green-100 border-green-200 text-green-700'}`}>
          {notification.type === 'error' ? <AlertCircle size={20}/> : <CheckCircle size={20}/>}
          <span className="font-bold text-sm">{notification.message}</span>
        </div>
      )}

      {currentStep === 'selection' && (
        <>
          <button onClick={prepareClosingReport} className="absolute top-4 right-4 z-20 bg-red-500 hover:bg-red-600 text-white px-4 py-2 rounded-lg font-bold shadow-lg flex items-center gap-2 text-sm">
            <Lock size={16}/> Fechar Caixa
          </button>
          <div className="flex flex-col h-full gap-6 p-4 max-w-5xl mx-auto w-full pt-16">
            <div className="text-center">
              <h1 className="text-3xl font-bold text-brand-dark dark:text-white mb-2">Novo Atendimento</h1>
              <p className="text-gray-500">Caixa Aberto por: {cashierData?.openedBy}</p>
            </div>

            {infoModalOpen && (
              <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 animate-in zoom-in-95">
                <div className="bg-white dark:bg-surface-dark w-full max-w-md rounded-2xl p-6 shadow-2xl">
                  <h3 className="text-xl font-bold text-brand-dark dark:text-white mb-4">
                    {orderType === 'mesa' ? `Mesa ${selectedTable}` : 'Dados do Cliente'}
                  </h3>
                  <div className="space-y-3 mb-6">
                    <div>
                      <label className="text-sm font-bold text-gray-500 mb-1 block">Nome do Cliente</label>
                      <input className="w-full p-3 rounded-lg bg-gray-50 dark:bg-[#151226] border border-gray-200 dark:border-brand-primary/30 text-brand-dark dark:text-white outline-none focus:ring-2 focus:ring-brand-primary"
                        placeholder="Ex: João Silva" value={customerInfo.name} onChange={e => setCustomerInfo({...customerInfo, name: e.target.value})} autoFocus />
                    </div>
                    {orderType === 'delivery' && (
                      <div>
                        <label className="text-sm font-bold text-gray-500 mb-1 block">Endereço</label>
                        <input className="w-full p-3 rounded-lg bg-gray-50 dark:bg-[#151226] border border-gray-200 dark:border-brand-primary/30 text-brand-dark dark:text-white outline-none focus:ring-2 focus:ring-brand-primary"
                          placeholder="Rua, Número, Bairro..." value={customerInfo.address} onChange={e => setCustomerInfo({...customerInfo, address: e.target.value})} />
                      </div>
                    )}
                  </div>
                  <div className="flex gap-3">
                    <button onClick={() => setInfoModalOpen(false)} className="flex-1 py-3 text-gray-500 hover:bg-gray-100 dark:text-gray-400 dark:hover:bg-white/5 rounded-lg">Voltar</button>
                    <button onClick={() => startSale()} className="flex-1 py-3 bg-brand-primary text-white font-bold rounded-lg hover:bg-brand-accent transition shadow-lg">INICIAR PEDIDO</button>
                  </div>
                </div>
              </div>
            )}

            <div className="grid md:grid-cols-2 gap-6 h-full pb-10">
              <button onClick={() => handleSelectService('delivery')} className="group bg-white dark:bg-surface-dark border-2 border-transparent hover:border-brand-primary rounded-2xl shadow-sm p-8 flex flex-col items-center justify-center gap-4 transition-all">
                <div className="w-24 h-24 bg-blue-100 dark:bg-blue-900/20 rounded-full flex items-center justify-center text-blue-600 dark:text-blue-400 group-hover:scale-110 transition-transform"><Bike size={48} /></div>
                <div className="text-center"><h2 className="text-2xl font-bold text-brand-dark dark:text-white">Delivery / Retirada</h2></div>
              </button>
              <button onClick={() => handleSelectService('balcao')} className="group bg-white dark:bg-surface-dark border-2 border-transparent hover:border-brand-primary rounded-2xl shadow-sm p-8 flex flex-col items-center justify-center gap-4 transition-all">
                <div className="w-24 h-24 bg-green-100 dark:bg-green-900/20 rounded-full flex items-center justify-center text-green-600 dark:text-green-400 group-hover:scale-110 transition-transform"><Coffee size={48} /></div>
                <div className="text-center"><h2 className="text-2xl font-bold text-brand-dark dark:text-white">Balcão / Rápido</h2></div>
              </button>
            </div>
          </div>
        </>
      )}

      {currentStep === 'pos' && (
        <>
          <div className="bg-white dark:bg-surface-dark p-3 border-b border-gray-100 dark:border-brand-primary/20 flex justify-between items-center shrink-0">
            <button onClick={cancelOrder} className="flex items-center text-gray-500 hover:text-red-500 transition text-sm font-medium"><ArrowLeft size={18} className="mr-1" /> Voltar</button>
            <div className="flex items-center gap-4">
              <span className="px-3 py-1 bg-brand-light dark:bg-[#151226] rounded-full text-brand-dark dark:text-brand-gold font-bold text-sm border border-brand-primary/20">{orderType === 'mesa' ? `Mesa ${selectedTable}` : (orderType === 'delivery' ? 'Delivery' : 'Balcão')}</span>
              <span className="text-gray-500 dark:text-gray-400 text-sm font-medium hidden md:inline">Cliente: <span className="text-brand-dark dark:text-white">{customerInfo.name || 'Não Identificado'}</span></span>
            </div>
          </div>

          <div className="flex flex-1 overflow-hidden relative">
            <div className={`flex-1 flex-col gap-4 p-4 overflow-hidden ${mobileTab === 'catalog' ? 'flex' : 'hidden md:flex'}`}>
              <div className="bg-white dark:bg-surface-dark p-4 rounded-xl shadow-sm border border-gray-100 dark:border-brand-primary/20 shrink-0">
                <div className="flex gap-2 mb-3">
                  <div className="relative flex-1">
                    <Search className="absolute left-3 top-2.5 text-gray-400" size={20} />
                    <input className="w-full pl-10 pr-4 py-2 border border-gray-200 dark:border-brand-primary/30 rounded-lg bg-gray-50 dark:bg-[#151226] text-brand-dark dark:text-white outline-none focus:ring-2 focus:ring-brand-primary transition-colors"
                      placeholder="Buscar..." value={searchTerm} onChange={e => setSearchTerm(e.target.value)} />
                  </div>
                </div>
                <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-hide">
                  {categories.map(cat => (
                    <button key={cat} onClick={() => setSelectedCategory(cat)} className={`px-4 py-2 rounded-lg text-sm font-bold whitespace-nowrap transition-all ${selectedCategory === cat ? 'bg-brand-primary text-white shadow-md' : 'bg-gray-100 dark:bg-[#151226] text-gray-600 dark:text-gray-400 hover:bg-gray-200 dark:hover:bg-white/5'}`}>{cat}</button>
                  ))}
                </div>
              </div>

              <div className="flex-1 overflow-y-auto grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3 pr-2 pb-20 md:pb-0">
                {productsForSale.filter(p => (selectedCategory === 'Todos' || p.category === selectedCategory) && p.name.toLowerCase().includes(searchTerm.toLowerCase())).map(product => (
                  <div key={product.id} onClick={() => handleProductClick(product)} className="bg-white dark:bg-surface-dark p-4 rounded-xl shadow-sm border border-gray-100 dark:border-brand-primary/20 hover:border-brand-primary hover:shadow-md transition cursor-pointer flex flex-col justify-between h-full">
                    <div><span className="text-[10px] font-bold text-gray-400 uppercase">{product.category}</span><h3 className="font-bold text-gray-800 dark:text-white mt-1 mb-2 leading-tight">{product.name}</h3></div>
                    <div className="flex justify-between items-end mt-2"><span className="text-lg font-bold text-green-600 dark:text-green-400">R$ {product.price.toFixed(2)}</span><div className="bg-brand-light dark:bg-brand-primary/20 p-1.5 rounded-lg text-brand-primary dark:text-brand-gold"><Plus size={16} /></div></div>
                  </div>
                ))}
              </div>
            </div>

            <div className={`w-full md:w-[500px] lg:w-[600px] bg-white dark:bg-surface-dark md:rounded-xl shadow-lg border-l border-gray-100 dark:border-brand-primary/20 flex-col h-full ${mobileTab === 'cart' ? 'flex absolute inset-0 z-10 md:static' : 'hidden md:flex'}`}>
              <div className="flex-1 overflow-y-auto p-4 space-y-3 pb-20 md:pb-4">
                {cart.length === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center text-gray-300 dark:text-gray-600 space-y-2 opacity-50"><ShoppingCart size={48} /><p>Carrinho vazio</p></div>
                ) : (
                  cart.map(item => (
                    <div key={item.id} className="flex justify-between items-start group border-b border-dashed border-gray-200 dark:border-brand-primary/10 pb-2 last:border-0">
                      <div className="flex-1"><p className="font-bold text-gray-800 dark:text-white text-sm">{item.name}</p>{item.description && <p className="text-[10px] text-gray-500 dark:text-gray-400 mt-0.5 leading-tight">{item.description}</p>}<p className="text-xs text-green-600 dark:text-green-400 font-bold mt-1">R$ {item.price.toFixed(2)}</p></div>
                      <div className="flex items-center gap-2">
                        <div className="flex items-center gap-2 bg-gray-50 dark:bg-white/5 rounded-lg px-2 py-1">
                          <button onClick={() => updateQty(item.id, -1)} className="text-brand-primary dark:text-white"><Minus size={14} /></button>
                          <span className="text-sm font-bold w-4 text-center dark:text-white">{item.qty}</span>
                          <button onClick={() => updateQty(item.id, 1)} className="text-brand-primary dark:text-white"><Plus size={14} /></button>
                        </div>
                        <button onClick={() => removeFromCart(item.id)} className="text-gray-300 hover:text-red-500 p-1"><Trash2 size={16} /></button>
                      </div>
                    </div>
                  ))
                )}
              </div>
              <div className="p-4 bg-white dark:bg-surface-dark border-t border-gray-100 dark:border-brand-primary/20 shadow-[0_-5px_15px_rgba(0,0,0,0.05)]">
                <div className="flex justify-between items-center mb-4"><span className="text-gray-500 dark:text-gray-400 font-medium">Total</span><span className="text-2xl font-bold text-brand-dark dark:text-brand-gold">R$ {cartTotal.toFixed(2)}</span></div>
                <div className="flex gap-2">
                   <button onClick={saveDraft} disabled={isProcessing} className="flex-1 py-4 bg-gray-200 dark:bg-white/10 text-gray-600 dark:text-white font-bold rounded-xl shadow-md flex items-center justify-center gap-2 active:scale-95 transition"><Save size={20} /> RASCUNHO</button>
                   <button onClick={handleCheckout} className="flex-[2] py-4 bg-brand-primary hover:bg-brand-accent text-white font-bold rounded-xl shadow-lg flex items-center justify-center gap-2 active:scale-95 transition"><CheckCircle size={20} /> FINALIZAR VENDA</button>
                </div>
              </div>
            </div>
          </div>
        </>
      )}

      {isProductModalOpen && currentProduct && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 animate-in fade-in">
          <div className="bg-white dark:bg-surface-dark w-full max-w-2xl rounded-2xl shadow-2xl border border-gray-100 dark:border-brand-primary/20 flex flex-col max-h-[90vh]">
            <div className="p-4 border-b border-gray-100 dark:border-brand-primary/20 flex justify-between items-center bg-brand-light dark:bg-[#151226] rounded-t-2xl">
              <div><h3 className="text-xl font-bold text-brand-dark dark:text-white">{currentProduct.name}</h3><p className="text-sm text-gray-500 dark:text-gray-400">Personalize o item</p></div>
              <button onClick={() => setIsProductModalOpen(false)}><X className="text-gray-400 hover:text-red-500" /></button>
            </div>
            <div className="overflow-y-auto p-6 space-y-6 flex-1">
              {freeAddons.length > 0 && (
                <div>
                  <h4 className="font-bold text-brand-primary dark:text-brand-gold mb-3 flex items-center gap-2"><Star size={18} /> Grátis / Comuns</h4>
                  <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
                    {freeAddons.map(item => {
                      const qty = commonQty[item.name] || 0;
                      return (
                        <button key={item.id} onClick={() => updateAddonQty('common', item, 1)} className={`p-2 rounded-lg text-sm border transition-all flex justify-between items-center ${qty > 0 ? 'border-brand-primary bg-brand-primary/5 dark:bg-brand-primary/20' : 'border-gray-200 dark:border-gray-700'}`}>
                          <span className={`truncate flex-1 text-left dark:text-white`}>{item.name}</span>
                          <div className="flex items-center gap-1">{qty > 0 && <div onClick={(e)=>{e.stopPropagation();updateAddonQty('common',item,-1)}} className="p-1 text-red-500"><Minus size={14}/></div>}{qty > 0 && <span className="font-bold w-4 text-center dark:text-white">{qty}</span>}{qty === 0 && <Plus size={14} className="text-gray-400"/>}</div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
              {paidAddons.length > 0 && (
                <div>
                  <h4 className="font-bold text-brand-primary dark:text-brand-gold flex items-center gap-2 mb-3"><IceCream size={18} /> Especiais (Pagos)</h4>
                  <div className="grid grid-cols-2 gap-2">
                    {paidAddons.map(item => {
                      const qty = specialQty[item.name] || 0;
                      return (
                        <button key={item.id} onClick={() => updateAddonQty('special', item, 1)} className={`p-2 rounded-lg text-sm border transition-all flex flex-col items-start ${qty > 0 ? 'border-purple-500 bg-purple-50 dark:bg-purple-900/20' : 'border-gray-200 dark:border-gray-700'}`}>
                          <div className="flex justify-between w-full items-center mb-1"><span className={`font-medium dark:text-white`}>{item.name}</span></div>
                          <div className="flex justify-between items-center w-full"><span className="text-xs font-bold text-purple-600 dark:text-purple-300">+ R$ {item.price.toFixed(2)}</span><div className="flex items-center gap-1">{qty > 0 && <div onClick={(e)=>{e.stopPropagation();updateAddonQty('special',item,-1)}} className="p-1 text-red-500"><Minus size={14}/></div>}{qty > 0 && <span className="font-bold w-3 text-center text-xs dark:text-white">{qty}</span>}{qty === 0 && <Plus size={14} className="text-gray-400"/>}</div></div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
            <div className="p-4 border-t border-gray-100 dark:border-brand-primary/20 bg-gray-50 dark:bg-[#151226] rounded-b-2xl flex justify-between items-center">
              <div><p className="text-xs text-gray-500">Total</p><p className="text-2xl font-bold text-brand-dark dark:text-white">R$ {calculateItemTotal().toFixed(2)}</p></div>
              <button onClick={addCustomizedToCart} className="bg-brand-primary hover:bg-brand-accent text-white px-6 py-3 rounded-xl font-bold shadow-lg flex items-center gap-2 transition">ADICIONAR <ChevronRight size={20} /></button>
            </div>
          </div>
        </div>
      )}

      {isCheckoutOpen && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 animate-in fade-in">
          <div className="bg-white dark:bg-surface-dark w-full max-w-md rounded-2xl p-6 shadow-2xl border border-gray-100 dark:border-brand-primary/20">
            <div className="flex justify-between items-center mb-6 border-b border-gray-100 dark:border-white/10 pb-4"><h3 className="text-xl font-bold text-brand-dark dark:text-white">Pagamento</h3><button onClick={() => setIsCheckoutOpen(false)}><X className="text-gray-400" /></button></div>
            <div className="text-center mb-8"><p className="text-gray-500 dark:text-gray-400 text-sm">Valor Total</p><h2 className="text-4xl font-bold text-brand-dark dark:text-brand-gold">R$ {cartTotal.toFixed(2)}</h2></div>
            <div className="grid grid-cols-2 gap-3 mb-6">
              {[{id:'pix',label:'Pix',icon:QrCode},{id:'credito',label:'Crédito',icon:CreditCard},{id:'debito',label:'Débito',icon:CreditCard},{id:'dinheiro',label:'Dinheiro',icon:Banknote}].map(m=>(
                <button key={m.id} onClick={()=>setPaymentMethod(m.id)} className={`p-4 rounded-xl flex flex-col items-center justify-center gap-2 border-2 transition-all ${paymentMethod===m.id?'border-brand-primary bg-brand-primary/10 dark:bg-brand-primary/30':'border-transparent bg-gray-50 dark:bg-[#151226] hover:bg-gray-100 dark:hover:bg-white/10'}`}>
                  <m.icon size={24} className={paymentMethod===m.id?'text-brand-primary dark:text-brand-gold':'text-gray-500 dark:text-gray-400'}/><span className={`font-bold text-sm ${paymentMethod===m.id?'text-brand-primary dark:text-white':'text-gray-600 dark:text-gray-400'}`}>{m.label}</span>
                </button>
              ))}
            </div>
            {paymentMethod === 'dinheiro' && (
              <div className="mb-6">
                <label className="block text-sm font-bold text-gray-700 dark:text-gray-300 mb-2">Valor Recebido</label>
                <div className="flex gap-2">
                  <input type="number" className="flex-1 p-3 border rounded-lg bg-gray-50 dark:bg-[#151226] dark:text-white outline-none focus:ring-2 focus:ring-brand-primary font-bold text-lg" placeholder="0.00" value={changeAmount} onChange={e => setChangeAmount(e.target.value)} />
                  <div className="flex-1 bg-gray-100 dark:bg-white/5 rounded-lg flex flex-col items-center justify-center border border-gray-200 dark:border-white/10"><span className="text-xs text-gray-500">Troco:</span><span className="font-bold text-lg text-green-600">R$ {Math.max(0, Number(changeAmount) - cartTotal).toFixed(2)}</span></div>
                </div>
              </div>
            )}
            <button disabled={!paymentMethod || isProcessing} onClick={confirmSale} className="w-full py-4 bg-brand-primary disabled:opacity-50 disabled:cursor-not-allowed hover:bg-brand-accent text-white font-bold rounded-xl shadow-lg transition flex items-center justify-center gap-2">{isProcessing ? <Loader2 className="animate-spin" /> : 'CONFIRMAR PAGAMENTO'}</button>
          </div>
        </div>
      )}

      {isClosingModalOpen && closingReport && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 animate-in zoom-in-95">
          <div className="bg-white dark:bg-surface-dark w-full max-w-lg rounded-2xl shadow-2xl overflow-hidden max-h-[90vh] flex flex-col">
            <div className="bg-brand-dark p-6 text-white flex justify-between items-center shrink-0">
              <div className="flex items-center gap-3"><FileText size={24} /><div><h3 className="text-xl font-bold">Fechamento de Caixa</h3><p className="text-xs opacity-75">{new Date().toLocaleDateString()}</p></div></div><button onClick={() => setIsClosingModalOpen(false)}><X className="text-white/70 hover:text-white" /></button>
            </div>
            <div className="p-6 overflow-y-auto flex-1 space-y-6">
              <div className="bg-gray-50 dark:bg-[#151226] p-4 rounded-xl border border-gray-200 dark:border-brand-primary/20">
                <div className="flex justify-between items-center mb-2"><span className="text-gray-500 dark:text-gray-400">Vendas Totais</span><span className="text-2xl font-bold text-brand-dark dark:text-white">{formatCurrency(closingReport.totalSales)}</span></div>
                <div className="flex justify-between items-center text-sm"><span className="text-gray-500 dark:text-gray-400">Pedidos</span><span className="font-bold text-brand-primary dark:text-brand-gold">{closingReport.ordersCount}</span></div>
              </div>
              <div><h4 className="font-bold text-gray-700 dark:text-gray-300 mb-2 text-sm uppercase">Por Pagamento</h4><div className="space-y-2">{Object.entries(closingReport.methods).map(([method, val]) => (<div key={method} className="flex justify-between text-sm border-b dark:border-white/5 pb-1"><span className="capitalize text-gray-600 dark:text-gray-400">{method}</span><span className="font-bold dark:text-white">{formatCurrency(val)}</span></div>))}</div></div>
              <div><h4 className="font-bold text-gray-700 dark:text-gray-300 mb-2 text-sm uppercase">Vendas por Funcionário</h4><div className="space-y-2">{Object.entries(closingReport.sellers).map(([seller, val]) => (<div key={seller} className="flex justify-between text-sm border-b dark:border-white/5 pb-1"><span className="capitalize text-gray-600 dark:text-gray-400">{seller}</span><span className="font-bold dark:text-white">{formatCurrency(val)}</span></div>))}</div></div>
              {Object.keys(closingReport.couriers).length > 0 && (<div className="bg-orange-50 dark:bg-orange-900/10 p-3 rounded-lg border border-orange-200 dark:border-orange-900/30"><h4 className="font-bold text-orange-700 dark:text-orange-400 mb-2 text-sm uppercase flex items-center gap-2"><Truck size={14}/> A Receber de Entregadores</h4><div className="space-y-1">{Object.entries(closingReport.couriers).map(([courier, val]) => (<div key={courier} className="flex justify-between text-sm"><span className="text-orange-600 dark:text-orange-300">{courier}</span><span className="font-bold text-orange-800 dark:text-orange-200">{formatCurrency(val)}</span></div>))}</div></div>)}
            </div>
            <div className="p-4 border-t dark:border-white/10 shrink-0"><button onClick={confirmCloseCashier} disabled={isProcessing} className="w-full bg-red-600 hover:bg-red-700 text-white font-bold py-3 rounded-xl shadow-lg flex justify-center gap-2">{isProcessing ? <Loader2 className="animate-spin"/> : 'CONFIRMAR FECHAMENTO'}</button></div>
          </div>
        </div>
      )}

      {successModal && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/80 backdrop-blur-md animate-in fade-in">
          <div className="bg-white dark:bg-surface-dark p-8 rounded-full shadow-2xl flex flex-col items-center animate-in zoom-in duration-300">
            <div className="w-24 h-24 bg-green-100 dark:bg-green-900/30 rounded-full flex items-center justify-center mb-4 text-green-600 dark:text-green-400"><CheckCircle size={48} /></div>
            <h2 className="text-2xl font-bold text-brand-dark dark:text-white">Venda Realizada!</h2>
          </div>
        </div>
      )}

    </div>
  );
}