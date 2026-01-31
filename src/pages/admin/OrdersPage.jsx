import { useState, useMemo, useEffect, useRef } from 'react';
import { 
  collection, onSnapshot, addDoc, updateDoc, doc, query, orderBy, setDoc, getDocs, where, deleteDoc 
} from 'firebase/firestore';
import { db } from '../../services/firebase';
import { 
  Clock, CheckCircle, Truck, MoreVertical, 
  PlusCircle, Utensils, X, 
  ShoppingBag, Trash2, Plus, Minus, DollarSign, 
  CreditCard, Lock, Unlock, Wallet, 
  IceCream, Star, ChevronRight, AlertCircle, User, MapPin, Bike, Store, Loader2, Search, FileText, FileWarning, ClipboardList, Calculator, Banknote, RotateCcw, Printer
} from 'lucide-react';
import { useCatalog } from '../../context/CatalogContext'; 
import { useAuth } from '../../context/AuthContext';

export default function OrdersPage() {
  const { items, tables } = useCatalog(); 
  const { user, usersList } = useAuth();

  // --- CONTROLE DE CAIXA ---
  const todayDate = new Date().toISOString().split('T')[0];
  const [cashierStatus, setCashierStatus] = useState('loading'); 
  const [cashierData, setCashierData] = useState(null);
  const [initialCash, setInitialCash] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);

  // Estados de Fechamento Detalhado
  const [isClosingModalOpen, setIsClosingModalOpen] = useState(false);
  const [closingReport, setClosingReport] = useState(null);
  const [realValues, setRealValues] = useState({ dinheiro: '', pix: '', credito: '', debito: '' });
  const [closingObs, setClosingObs] = useState('');

  // Estados de Reabertura
  const [isReopenModalOpen, setIsReopenModalOpen] = useState(false);
  const [reopenReason, setReopenReason] = useState('');

  // --- DADOS ---
  const [orders, setOrders] = useState([]); 
  const [loadingOrders, setLoadingOrders] = useState(true);
  const prevOrdersCount = useRef(0);
  
  // --- UI FILTROS ---
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedTableFilter, setSelectedTableFilter] = useState(null);
  const [notification, setNotification] = useState(null);

  // --- SIDEBAR NOVO PEDIDO ---
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [activeOrderType, setActiveOrderType] = useState(null); 
  const [activeTableId, setActiveTableId] = useState(null);
  const [editingOrderId, setEditingOrderId] = useState(null);
  
  // Carrinho e Form
  const [cart, setCart] = useState([]);
  const [customerInfo, setCustomerInfo] = useState({ name: '', address: '' });
  // Delivery config
  const [deliveryPaymentType, setDeliveryPaymentType] = useState('entrega');
  const [deliveryMethod, setDeliveryMethod] = useState('dinheiro');
  const [deliveryChange, setDeliveryChange] = useState('');

  const [selectedCategory, setSelectedCategory] = useState('Todos');

  // --- MODAIS ---
  const [isServiceSelectionOpen, setIsServiceSelectionOpen] = useState(false); 
  const [isProductModalOpen, setIsProductModalOpen] = useState(false); 
  const [currentProduct, setCurrentProduct] = useState(null);
  const [commonQty, setCommonQty] = useState({}); 
  const [specialQty, setSpecialQty] = useState({}); 
  
  // Checkout
  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false);
  const [checkoutOrder, setCheckoutOrder] = useState(null);
  const [paymentMethod, setPaymentMethod] = useState('');
  const [successModal, setSuccessModal] = useState(false);

  // Pagamento/Desconto/Troco
  const [discount, setDiscount] = useState('');
  const [cashReceived, setCashReceived] = useState('');
  
  const [isWithdrawalMode, setIsWithdrawalMode] = useState(false); 
  const [withdrawalData, setWithdrawalData] = useState({ employee: '', reason: '' });
  
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [orderToDelete, setOrderToDelete] = useState(null);
  const [deleteReason, setDeleteReason] = useState('');

  const [isDraftsModalOpen, setIsDraftsModalOpen] = useState(false);

  // --- 1. DADOS COMPUTADOS ---
  const productsForSale = useMemo(() => items.filter(i => i.type === 'product' && i.available !== false), [items]);
  const categories = ['Todos', ...new Set(productsForSale.map(p => p.category))];
  const freeAddons = useMemo(() => items.filter(i => i.type === 'ingredient' && i.price === 0), [items]);
  const paidAddons = useMemo(() => items.filter(i => i.type === 'ingredient' && i.price > 0), [items]);

  // --- 2. EFEITOS ---
  useEffect(() => {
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
        osc.frequency.setValueAtTime(440, ctx.currentTime);
        osc.frequency.setValueAtTime(554.37, ctx.currentTime + 0.1);
        gain.gain.setValueAtTime(0.1, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.00001, ctx.currentTime + 0.5);
        osc.start(ctx.currentTime);
        osc.stop(ctx.currentTime + 0.5);
      } catch(e) {}
    };

    const q = query(collection(db, "orders"), orderBy("time", "desc")); 
    
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const list = snapshot.docs.map(doc => ({ 
        id: doc.id, 
        ...doc.data(),
        displayId: doc.data().displayId || doc.id.substring(0, 5) 
      }));
      
      const newOrdersCount = list.filter(o => o.status === 'novo').length;
      if (!loadingOrders && newOrdersCount > prevOrdersCount.current) {
        playNotificationSound();
        showToast("Novo pedido recebido!", "success");
      }
      prevOrdersCount.current = newOrdersCount;
      
      setOrders(list);
      setLoadingOrders(false);
    });

    return () => unsubscribe();
  }, [loadingOrders]);

  useEffect(() => {
    const docRef = doc(db, "cashiers", todayDate);
    const unsubscribe = onSnapshot(docRef, (docSnap) => {
      if (docSnap.exists()) {
        const data = docSnap.data();
        setCashierData(data);
        setCashierStatus(data.isOpen ? 'open' : 'finished');
      } else {
        setCashierStatus('closed');
      }
    });
    return () => unsubscribe();
  }, [todayDate]);

  // --- HELPERS ---
  const showToast = (message, type = 'success') => {
    setNotification({ message, type });
    setTimeout(() => setNotification(null), 3000);
  };

  const formatCurrency = (val) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(val || 0);

  // --- IMPRESSÃO DE CUPOM (RESTAURADA) ---
  const handlePrintOrder = (order) => {
    const printWindow = window.open('', '', 'width=350,height=600');
    
    const itemsHtml = order.items.split(',').map(item => 
      `<tr><td style="text-align: left;">${item.trim()}</td><td style="text-align: right;">-</td></tr>`
    ).join('');

    const htmlContent = `
      <html>
        <head>
          <style>
            body { font-family: 'Courier New', monospace; font-size: 12px; width: 80mm; margin: 0; padding: 10px; }
            .header { text-align: center; border-bottom: 1px dashed #000; padding-bottom: 5px; margin-bottom: 5px; }
            .title { font-size: 16px; font-weight: bold; margin: 5px 0; }
            .info { font-size: 10px; }
            .section { border-bottom: 1px dashed #000; padding: 5px 0; }
            table { width: 100%; }
            .total-row { font-weight: bold; font-size: 14px; }
            .footer { text-align: center; font-size: 10px; margin-top: 10px; }
          </style>
        </head>
        <body>
          <div class="header">
            <div class="title">${order.type === 'delivery' ? 'DELIVERY' : 'RETIRADA NO LOCAL'}</div>
            <div class="info">${order.date ? order.date.split('-').reverse().join('/') : ''} ${order.time}</div>
            <div class="info">Açaí System</div>
          </div>
          
          <div class="section" style="text-align: center; font-size: 14px; font-weight: bold;">
            ${order.displayId || 'Pedido'}
          </div>

          <div class="section">
            <div style="font-weight: bold; margin-bottom: 5px;">Itens</div>
            <table>${itemsHtml}</table>
          </div>

          <div class="section">
            <div><strong>Cliente:</strong> ${order.customer}</div>
            ${order.type === 'delivery' ? `<div><strong>Endereço:</strong> ${order.address}</div>` : ''}
            ${order.sellerId ? `<div><strong>Atendente:</strong> ${usersList.find(u=>u.id===order.sellerId)?.name || 'Balcão'}</div>` : ''}
          </div>

          <div class="section">
            <div style="font-weight: bold; margin-bottom: 5px;">Pagamento</div>
            <div>Forma: ${order.method || 'Pendente'}</div>
            ${order.isPrePaid ? '<div style="font-weight:bold;">* JÁ PAGO *</div>' : '<div>* Cobrar do cliente *</div>'}
          </div>

          <div class="section">
            <table>
              <tr><td>Subtotal:</td><td style="text-align: right;">${formatCurrency(order.total)}</td></tr>
              ${order.discount ? `<tr><td>Desconto:</td><td style="text-align: right;">- ${formatCurrency(order.discount)}</td></tr>` : ''}
              <tr class="total-row"><td>Total:</td><td style="text-align: right;">${formatCurrency(order.finalTotal || order.total)}</td></tr>
              ${order.changeGiven ? `<tr><td>Troco:</td><td style="text-align: right;">${formatCurrency(order.changeGiven)}</td></tr>` : ''}
            </table>
          </div>

          <div class="footer">
            Powered By: Açaí System
          </div>
        </body>
      </html>
    `;

    printWindow.document.write(htmlContent);
    printWindow.document.close();
    printWindow.focus();
    setTimeout(() => {
      printWindow.print();
      printWindow.close();
    }, 250);
  };

  // --- AÇÕES DO CAIXA ---
  
  const handleOpenCashier = async () => {
    if (!initialCash || parseFloat(initialCash) < 0) return showToast("Informe um valor inicial válido!", "error");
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
      showToast("Caixa aberto com sucesso!");
    } catch (error) {
      console.error(error);
      showToast("Erro ao abrir caixa.", "error");
    } finally {
      setIsProcessing(false);
    }
  };

  const handleReopenCashier = async () => {
    if(!reopenReason) return showToast("Justificativa obrigatória!", "error");
    setIsProcessing(true);
    try {
      await updateDoc(doc(db, "cashiers", todayDate), {
        isOpen: true,
        reopenedAt: new Date().toISOString(),
        reopenedBy: user.name,
        reopenReason: reopenReason
      });
      setIsReopenModalOpen(false);
      setReopenReason('');
      showToast("Caixa reaberto!", "success");
    } catch (error) {
      console.error(error);
      showToast("Erro ao reabrir caixa.", "error");
    } finally {
      setIsProcessing(false);
    }
  };

  const prepareClosingReport = async () => {
    // CORREÇÃO: VERIFICAR PEDIDOS PENDENTES ANTES DE FECHAR
    const pendingOrders = orders.filter(o => 
        ['novo', 'preparo', 'pronto', 'saiu', 'rota'].includes(o.status) && 
        o.date === todayDate
    );

    if (pendingOrders.length > 0) {
        return showToast(`Existem ${pendingOrders.length} pedidos em aberto! Finalize-os antes.`, "error");
    }

    setIsProcessing(true);
    try {
      const q = query(
          collection(db, "orders"), 
          where("date", "==", todayDate), 
          where("status", "in", ["entregue", "finalizado"])
      );
      const snapshot = await getDocs(q);
      const ordersDay = snapshot.docs.map(d => d.data());

      const systemTotals = {
        totalSales: 0,
        dinheiro: 0,
        pix: 0,
        credito: 0,
        debito: 0,
        withdrawals: 0
      };

      ordersDay.forEach(order => {
        const val = order.finalTotal || order.total || 0;

        if (order.method === 'retirada') {
            systemTotals.withdrawals += val;
            return;
        }

        systemTotals.totalSales += val;
        const method = (order.method || 'dinheiro').toLowerCase();
        
        if (method.includes('dinheiro')) systemTotals.dinheiro += val;
        else if (method.includes('pix')) systemTotals.pix += val;
        else if (method.includes('crédito') || method.includes('credito') || method === 'cartao') systemTotals.credito += val;
        else if (method.includes('débito') || method.includes('debito')) systemTotals.debito += val;
      });

      const initialCashVal = cashierData?.initialCash || 0;
      
      const report = {
        ordersCount: ordersDay.length,
        initialCash: initialCashVal,
        system: systemTotals,
        expectedDrawerCash: initialCashVal + systemTotals.dinheiro - systemTotals.withdrawals
      };

      setClosingReport(report);
      setRealValues({ dinheiro: '', pix: '', credito: '', debito: '' });
      setClosingObs('');
      setIsClosingModalOpen(true);
    } catch (error) {
      console.error(error);
      showToast("Erro ao gerar relatório.", "error");
    } finally {
      setIsProcessing(false);
    }
  };

  const confirmCloseCashier = async () => {
    if (!window.confirm("Confirma o fechamento e os valores informados?")) return;
    setIsProcessing(true);

    try {
        const realDinheiro = parseFloat(realValues.dinheiro) || 0;
        const realPix = parseFloat(realValues.pix) || 0;
        const realCredito = parseFloat(realValues.credito) || 0;
        const realDebito = parseFloat(realValues.debito) || 0;

        const differences = {
            dinheiro: realDinheiro - closingReport.expectedDrawerCash,
            pix: realPix - closingReport.system.pix,
            credito: realCredito - closingReport.system.credito,
            debito: realDebito - closingReport.system.debito
        };

        const finalData = {
            date: todayDate,
            closedAt: new Date().toISOString(),
            closedBy: user.name,
            initialCash: closingReport.initialCash,
            systemTotals: closingReport.system,
            realTotals: {
                dinheiro: realDinheiro,
                pix: realPix,
                credito: realCredito,
                debito: realDebito
            },
            differences: differences,
            observations: closingObs,
            totalSales: closingReport.system.totalSales
        };

        await updateDoc(doc(db, "cashiers", todayDate), {
            isOpen: false,
            finalReport: finalData
        });

        await addDoc(collection(db, "closures"), finalData);

        setIsClosingModalOpen(false);
        showToast("Caixa fechado com sucesso!", "success");
    } catch (error) {
        console.error("Erro fechamento:", error);
        showToast("Erro ao salvar fechamento.", "error");
    } finally {
        setIsProcessing(false);
    }
  };

  // --- LÓGICA DE PEDIDOS E KANBAN ---
  const handleTableClick = (tableNum) => {
    const isOccupied = occupiedTables.includes(Number(tableNum));
    if (isOccupied) {
      setSelectedTableFilter(selectedTableFilter === tableNum ? null : tableNum);
    } else {
      startOrder('mesa', tableNum);
    }
  };

  const startOrder = (type, tableId = null, existingOrder = null) => {
    setActiveOrderType(type);
    setActiveTableId(tableId);
    
    // Carregamento correto de rascunhos (Parse da string 'items')
    if (existingOrder) {
        setEditingOrderId(existingOrder.id);
        
        // Se tiver salvo o carrinho cru (rawCart), usa ele que é melhor
        if (existingOrder.rawCart) {
            setCart(existingOrder.rawCart);
        } else {
            // Tentativa de reconstruir o carrinho a partir da string 'items'
            const restoredCart = [];
            try {
                const itemsStr = existingOrder.items || '';
                const itemsArr = itemsStr.split(', ');
                
                itemsArr.forEach(itemStr => {
                    // Regex para separar qtd, nome e descrição
                    const match = itemStr.match(/^(\d+)x\s(.+?)(\s\(.+?\))?$/);
                    if (match) {
                        const qty = parseInt(match[1]);
                        const name = match[2];
                        const description = match[3] ? match[3].replace(/[()]/g, '').trim() : '';
                        
                        // Busca preço original se possível, senão usa 0 ou média
                        const originalItem = items.find(i => i.name === name);
                        const price = originalItem ? originalItem.price : 0; 

                        restoredCart.push({
                            id: Date.now() + Math.random(), 
                            name,
                            price, 
                            qty,
                            description
                        });
                    }
                });
            } catch (e) {
                console.error("Erro ao restaurar carrinho:", e);
            }
            setCart(restoredCart);
        }

        setCustomerInfo({ name: existingOrder.customer.replace('Cliente ', '').replace('Mesa ', ''), address: existingOrder.address || '' });
    } else {
        setEditingOrderId(null);
        setCart([]);
        setCustomerInfo({ name: '', address: '' });
    }
    
    setDeliveryPaymentType('entrega');
    setDeliveryMethod('dinheiro');
    setDeliveryChange('');

    setIsServiceSelectionOpen(false); 
    setIsDraftsModalOpen(false);
    setIsSidebarOpen(true); 
  };

  // --- CORREÇÃO: Função loadDraft ADICIONADA ---
  const loadDraft = (draft) => {
    setIsDraftsModalOpen(false);
    
    // Tenta extrair ID da mesa se for pedido de mesa
    let tableId = null;
    if (draft.type === 'mesa') {
        const match = draft.customer.match(/\d+/);
        if (match) tableId = parseInt(match[0]);
    }

    startOrder(draft.type, tableId, draft);
  };

  const handleProductClick = (product) => {
    if (product.customizable) {
      setCurrentProduct(product); setCommonQty({}); setSpecialQty({}); setIsProductModalOpen(true);
    } else {
      addToCart({ ...product, qty: 1, id: Date.now() });
      showToast('Adicionado', 'success');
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

  const addCustomizedToCart = () => {
    let total = currentProduct.price;
    Object.entries(specialQty).forEach(([name, qty]) => {
      const addon = paidAddons.find(a => a.name === name);
      if (addon) total += addon.price * qty;
    });
    const commonDesc = Object.entries(commonQty).map(([k, v]) => `${v}x ${k}`).join(', ');
    const specialDesc = Object.entries(specialQty).map(([k, v]) => `${v}x ${k}`).join(', ');
    const desc = [commonDesc, specialDesc].filter(Boolean).join(' | ');
    setCart([...cart, { ...currentProduct, id: Date.now(), price: total, description: desc, qty: 1 }]);
    setIsProductModalOpen(false);
    showToast('Adicionado!', 'success');
  };

  const addToCart = (item) => setCart([...cart, item]);
  const updateCartQty = (id, delta) => setCart(prev => prev.map(item => item.id === id ? { ...item, qty: Math.max(1, item.qty + delta) } : item));
  const cartTotal = cart.reduce((acc, item) => acc + (item.price * item.qty), 0);

  const saveOrder = async (targetStatus = 'novo') => {
    if (cart.length === 0) return showToast("Carrinho vazio!", "error");
    setIsProcessing(true);

    let method = '';
    let change = '';
    
    if (activeOrderType === 'delivery' && targetStatus !== 'rascunho') {
        if (!customerInfo.address) {
            setIsProcessing(false);
            return showToast("Endereço obrigatório!", "error");
        }
        if (deliveryPaymentType === 'agora') {
             if (!deliveryMethod) { setIsProcessing(false); return showToast("Selecione pagto", "error"); }
             method = deliveryMethod;
        } else {
            method = deliveryMethod; 
            change = deliveryChange;
        }
    }

    const displayId = editingOrderId ? orders.find(o => o.id === editingOrderId)?.displayId : `#${Math.floor(Math.random() * 9000) + 1000}`;
    
    const orderData = {
      displayId,
      customer: activeOrderType === 'mesa' ? `Mesa ${String(activeTableId).padStart(2, '0')}` : `${customerInfo.name || 'Cliente'}`,
      address: customerInfo.address || '',
      items: cart.map(i => `${i.qty}x ${i.name}${i.description ? ` (${i.description})` : ''}`).join(', '),
      status: targetStatus,
      total: cartTotal,
      time: new Date().toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'}),
      date: todayDate,
      type: activeOrderType,
      method: method, 
      changeNeeded: change,
      sellerId: user.uid,
      isPrePaid: deliveryPaymentType === 'agora' && activeOrderType === 'delivery',
      createdAt: new Date(),
      rawCart: cart // CORREÇÃO: Salvando o carrinho bruto para facilitar edição/rascunho
    };

    try {
      if (editingOrderId) {
          await updateDoc(doc(db, "orders", editingOrderId), orderData);
      } else {
          await addDoc(collection(db, "orders"), orderData);
      }
      setIsSidebarOpen(false);
      showToast(targetStatus === 'rascunho' ? "Rascunho salvo!" : "Pedido enviado!", "success");
    } catch (error) {
      showToast("Erro ao salvar.", "error");
    } finally {
      setIsProcessing(false);
    }
  };

  const handleOpenCheckout = (order) => {
    setCheckoutOrder(order);
    setPaymentMethod('');
    setCashReceived(''); 
    setDiscount(''); 
    setIsWithdrawalMode(false);
    setWithdrawalData({ employee: '', reason: '' });
    setIsCheckoutOpen(true);
  };

  const confirmPayment = async () => {
    if (!checkoutOrder) return;
    
    const isNewOrder = checkoutOrder.isNew === true;
    let targetStatus = isNewOrder ? 'novo' : 'finalizado'; 
    
    const discountVal = parseFloat(discount) || 0;
    const finalTotal = Math.max(0, checkoutOrder.total - discountVal);

    let paymentData = { finalTotal, discount: discountVal };

    if (isWithdrawalMode) {
        if(!withdrawalData.employee || !withdrawalData.reason) return showToast("Preencha dados!", "error");
        paymentData.method = 'retirada';
        paymentData.withdrawalEmployee = withdrawalData.employee;
        paymentData.withdrawalReason = withdrawalData.reason;
    } else {
        if(!paymentMethod) return showToast("Selecione pagamento!", "error");
        paymentData.method = paymentMethod;
        if (paymentMethod === 'Dinheiro') {
            paymentData.cashReceived = parseFloat(cashReceived) || 0;
            paymentData.changeGiven = Math.max(0, (parseFloat(cashReceived) || 0) - finalTotal);
        }
    }

    try {
      if (isNewOrder) {
          const displayId = `#${Math.floor(Math.random() * 9000) + 1000}`;
          await addDoc(collection(db, "orders"), {
              displayId,
              customer: checkoutOrder.customer,
              address: checkoutOrder.address,
              items: checkoutOrder.items,
              status: 'novo', 
              total: checkoutOrder.total,
              time: new Date().toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'}),
              date: todayDate,
              type: 'delivery',
              sellerId: checkoutOrder.sellerId,
              isPrePaid: true,
              createdAt: new Date(),
              rawCart: checkoutOrder.rawCart,
              ...paymentData
          });
          setIsSidebarOpen(false);
      } else {
          await updateDoc(doc(db, "orders", checkoutOrder.id), {
              status: 'finalizado',
              ...paymentData
          });
      }
      setIsCheckoutOpen(false);
      setSuccessModal(true);
      setTimeout(() => setSuccessModal(false), 2000);
    } catch (error) {
      showToast("Erro ao processar.", "error");
    }
  };

  const occupiedTables = useMemo(() => {
    const activeOrders = orders.filter(o => o.status !== 'finalizado' && o.status !== 'cancelado' && o.type === 'mesa');
    const ids = activeOrders.map(o => {
      const match = o.customer.match(/Mesa (\d+)/);
      return match ? parseInt(match[1]) : null;
    }).filter(Boolean);
    return [...new Set(ids)];
  }, [orders]);

  const filteredOrders = orders.filter(order => {
    const matchesSearch = order.customer?.toLowerCase().includes(searchTerm.toLowerCase()) || 
                          (order.displayId && order.displayId.toLowerCase().includes(searchTerm.toLowerCase()));
    let matchesTable = true;
    if (selectedTableFilter) matchesTable = order.customer.includes(`Mesa ${String(selectedTableFilter).padStart(2, '0')}`);
    return matchesSearch && matchesTable;
  });

  const moveOrder = async (id, newStatus) => {
    try { await updateDoc(doc(db, "orders", id), { status: newStatus }); } catch (e) { showToast("Erro", "error"); }
  };

  const handleRequestDelete = (order) => { setOrderToDelete(order); setDeleteReason(''); setIsDeleteModalOpen(true); };
  
  const confirmDeleteOrder = async () => {
    if (!deleteReason && orderToDelete.status !== 'rascunho') return showToast("Motivo é obrigatório!", "error");
    try {
      if (orderToDelete.status === 'rascunho') {
          // Exclusão física para rascunhos
          await deleteDoc(doc(db, "orders", orderToDelete.id));
          showToast("Rascunho excluído.", "success");
      } else {
          // Exclusão lógica (cancelamento) para pedidos normais
          await updateDoc(doc(db, "orders", orderToDelete.id), {
            status: 'cancelado',
            cancelReason: deleteReason,
            canceledBy: user.name,
            canceledAt: new Date().toISOString()
          });
          showToast("Pedido cancelado.", "success");
      }
      setIsDeleteModalOpen(false);
    } catch (error) {
      showToast("Erro ao cancelar.", "error");
    }
  };

  const KanbanColumn = ({ title, statusList, icon: Icon, color, bgHeader }) => (
    <div className="flex-1 min-w-[320px] bg-gray-100 dark:bg-black/20 rounded-xl flex flex-col h-full border border-gray-200 dark:border-white/10 overflow-hidden min-h-[75vh]">
      <div className={`p-3 flex items-center gap-2 border-b border-gray-200 dark:border-white/5 ${bgHeader}`}>
        <Icon size={18} className={color} />
        <h3 className={`font-bold text-sm uppercase tracking-wide ${color}`}>{title}</h3>
        <span className="ml-auto bg-white dark:bg-white/10 px-2 py-0.5 rounded text-xs font-bold shadow-sm text-gray-600 dark:text-gray-300">
          {filteredOrders.filter(o => statusList.includes(o.status)).length}
        </span>
      </div>
      <div className="p-3 space-y-3 overflow-y-auto flex-1 custom-scrollbar">
        {filteredOrders.filter(o => statusList.includes(o.status)).map(order => (
          <div key={order.id} className={`bg-white dark:bg-surface-dark p-4 rounded-lg shadow-sm border-l-4 ${order.status === 'entregue' ? 'border-gray-400 opacity-75' : order.status === 'saiu' ? 'border-orange-500' : 'border-blue-500'} relative group`}>
            
            {(order.status === 'novo' || order.status === 'preparo') && (
                <button onClick={(e) => { e.stopPropagation(); handleRequestDelete(order); }} className="absolute top-2 right-2 text-gray-400 hover:text-red-500 opacity-0 group-hover:opacity-100 transition-opacity">
                    <Trash2 size={16}/>
                </button>
            )}

            {/* BOTÃO DE IMPRESSÃO (RESTAURADO) */}
            {(order.status !== 'novo' && order.status !== 'saiu') && (
                <button onClick={(e) => { e.stopPropagation(); handlePrintOrder(order); }} className="absolute top-2 right-8 text-gray-400 hover:text-brand-primary opacity-0 group-hover:opacity-100 transition-opacity">
                    <Printer size={16}/>
                </button>
            )}

            <div className="flex justify-between mb-2">
              <span className="font-bold text-brand-dark dark:text-white">{order.displayId}</span>
              <span className="text-xs text-gray-400">{order.time}</span>
            </div>
            
            {order.isPrePaid && <span className="block w-fit mb-1 px-2 py-0.5 bg-green-100 text-green-700 text-[10px] font-bold rounded">PAGO</span>}

            <h4 className="font-bold text-lg mb-1 dark:text-white">{order.customer}</h4>
            <p className="text-xs text-gray-500 dark:text-gray-400 mb-3 line-clamp-3">{order.items}</p>
            
            {order.type === 'delivery' && !order.isPrePaid && (
              <div className="bg-blue-50 dark:bg-blue-900/20 p-2 rounded text-xs text-blue-700 dark:text-blue-300 mb-3 flex items-center gap-2">
                <Bike size={14}/> 
                {order.status === 'saiu' ? <strong>Saiu para entrega</strong> : (order.method === 'dinheiro' ? `Cobrar na entrega` : order.method)}
              </div>
            )}

            {order.status === 'saiu' && order.deliveryMan && (
                <div className="mb-2 text-xs bg-orange-100 text-orange-800 px-2 py-1 rounded">
                    Retirado por: <strong>{order.deliveryMan}</strong>
                </div>
            )}

            <div className="flex justify-between items-center border-t pt-3 dark:border-white/10">
              <span className="font-bold text-green-600">{formatCurrency(order.total)}</span>
              
              {statusList.includes('novo') && <button onClick={() => moveOrder(order.id, 'preparo')} className="bg-blue-600 text-white px-3 py-1 rounded text-xs font-bold hover:bg-blue-700 transition">ACEITAR</button>}
              {statusList.includes('preparo') && <button onClick={() => moveOrder(order.id, 'pronto')} className="bg-yellow-600 text-white px-3 py-1 rounded text-xs font-bold hover:bg-yellow-700 transition">PRONTO</button>}
              
              {(order.status === 'pronto' || order.status === 'entregue' || order.status === 'saiu') && (
                 <>
                    {order.type === 'mesa' && order.status === 'pronto' && (
                        <button onClick={() => moveOrder(order.id, 'entregue')} className="bg-green-600 text-white px-3 py-1 rounded text-xs font-bold hover:bg-green-700 transition">ENTREGAR NA MESA</button>
                    )}
                    {order.type === 'mesa' && order.status === 'entregue' && (
                        <button onClick={() => handleOpenCheckout(order)} className="bg-brand-primary text-white px-3 py-1 rounded text-xs font-bold hover:bg-brand-accent transition shadow-md">
                            RECEBER PAGAMENTO
                        </button>
                    )}
                    {order.type === 'delivery' && order.status === 'entregue' && (
                        <button onClick={async () => { try { await updateDoc(doc(db, "orders", order.id), { status: 'finalizado' }); showToast("Arquivado."); } catch (e) {} }} className="bg-gray-500 text-white px-3 py-1 rounded text-xs font-bold hover:bg-gray-600 transition">
                            ARQUIVAR
                        </button>
                    )}
                    {order.status === 'saiu' && <span className="text-xs text-orange-500 font-bold uppercase">EM ROTA</span>}
                 </>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );

  // --- RENDERIZAÇÃO ---
  if (cashierStatus === 'loading') return <div className="flex justify-center p-10"><Loader2 className="animate-spin text-brand-primary" size={40}/></div>;

  if (cashierStatus === 'closed' || cashierStatus === 'finished') {
    return (
      <div className="flex flex-col items-center justify-center h-[calc(100vh-100px)] text-center space-y-6 p-4 animate-in fade-in relative">
        <div className={`bg-${cashierStatus === 'finished' ? 'red' : 'brand-primary'}/10 p-8 rounded-full`}>
          <Lock size={64} className={cashierStatus === 'finished' ? 'text-red-500' : 'text-brand-primary dark:text-brand-gold'} />
        </div>
        <h1 className="text-3xl font-bold text-brand-dark dark:text-white">{cashierStatus === 'finished' ? 'Caixa Encerrado' : 'Caixa Fechado'}</h1>
        
        {cashierStatus === 'closed' && (
          <div className="bg-white dark:bg-surface-dark p-6 rounded-xl shadow-lg border border-gray-100 dark:border-brand-primary/20 w-full max-w-sm">
            <input type="number" className="w-full p-3 border rounded-lg mb-4 text-xl font-bold bg-gray-50 dark:bg-[#151226] dark:text-white outline-none" placeholder="Fundo R$ 0,00" value={initialCash} onChange={e => setInitialCash(e.target.value)} autoFocus />
            <button onClick={handleOpenCashier} disabled={isProcessing} className="w-full bg-green-600 hover:bg-green-700 text-white font-bold py-3 rounded-lg shadow-lg">
              {isProcessing ? <Loader2 className="animate-spin"/> : 'ABRIR OPERAÇÃO'}
            </button>
          </div>
        )}

        {cashierStatus === 'finished' && (
            <button onClick={() => setIsReopenModalOpen(true)} className="text-blue-500 hover:underline text-sm font-bold flex items-center gap-1 mt-4">
                <RotateCcw size={14}/> Reabrir Caixa
            </button>
        )}

        {isReopenModalOpen && (
          <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/80 p-4 animate-in fade-in">
              <div className="bg-white dark:bg-surface-dark w-full max-w-sm rounded-2xl p-6 shadow-2xl relative text-left">
                  <h3 className="text-xl font-bold text-center mb-2 dark:text-white">Reabrir Caixa</h3>
                  <p className="text-center text-gray-500 text-sm mb-4">Justifique a reabertura do caixa de hoje.</p>
                  <label className="text-xs font-bold text-gray-500">Motivo (Obrigatório)</label>
                  <input className="w-full p-2 border rounded mb-4 dark:bg-black/20 dark:text-white" placeholder="Ex: Esqueci de lançar uma venda..." value={reopenReason} onChange={e => setReopenReason(e.target.value)} autoFocus/>
                  <div className="flex gap-2">
                      <button onClick={() => setIsReopenModalOpen(false)} className="flex-1 py-2 border rounded text-gray-500 font-bold hover:bg-gray-50">Voltar</button>
                      <button onClick={handleReopenCashier} disabled={isProcessing} className="flex-1 py-2 bg-blue-600 text-white rounded font-bold hover:bg-blue-700 flex justify-center items-center">
                        {isProcessing ? <Loader2 className="animate-spin" size={18}/> : 'REABRIR'}
                      </button>
                  </div>
              </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="flex flex-col h-[calc(100vh-6rem)] gap-6 relative">
      
      {notification && (
        <div className={`fixed top-6 left-1/2 transform -translate-x-1/2 z-[100] px-6 py-3 rounded-full shadow-2xl flex items-center gap-3 animate-in slide-in-from-top-4 duration-300 border bg-white border-brand-primary text-brand-dark`}>
          <CheckCircle size={20} className="text-green-500"/>
          <span className="font-bold text-sm">{notification.message}</span>
        </div>
      )}

      {/* HEADER */}
      <div className="flex flex-col md:flex-row justify-between items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold text-brand-dark dark:text-white">Gerenciador de Pedidos</h1>
          <div className="flex gap-2 text-sm text-gray-500 dark:text-gray-400 mt-1">
             <span>{orders.length} pedidos hoje</span>
             <span>•</span>
             <button onClick={() => setIsDraftsModalOpen(true)} className="text-brand-primary font-bold hover:underline flex items-center gap-1">
                 <ClipboardList size={14}/> Rascunhos ({orders.filter(o => o.status === 'rascunho').length})
             </button>
          </div>
        </div>
        <div className="flex gap-3 w-full md:w-auto">
          <button onClick={prepareClosingReport} className="bg-red-500 hover:bg-red-600 text-white px-4 py-2 rounded-lg flex items-center gap-2 font-bold shadow-lg transition-all active:scale-95">
            <Lock size={18} /> <span className="hidden md:inline">Fechar Caixa</span>
          </button>
          <button onClick={() => setIsServiceSelectionOpen(true)} className="bg-brand-primary hover:bg-brand-accent text-white px-4 py-2 rounded-lg flex items-center gap-2 font-bold shadow-lg transition-all active:scale-95">
            <PlusCircle size={20} /> <span className="hidden md:inline">Novo Pedido</span>
          </button>
        </div>
      </div>

      {/* MAPA DE MESAS */}
      <div className="bg-white dark:bg-surface-dark p-4 rounded-xl shadow-sm border border-gray-100 dark:border-brand-primary/20">
        <div className="flex justify-between items-center mb-2">
          <h3 className="font-bold text-gray-700 dark:text-gray-200 text-sm flex items-center gap-2"><Utensils size={16} /> Mapa de Mesas</h3>
          {selectedTableFilter && <button onClick={() => setSelectedTableFilter(null)} className="text-xs text-red-500 hover:underline flex items-center"><X size={12} className="mr-1"/> Limpar Filtro</button>}
        </div>
        <div className="flex gap-2 overflow-x-auto pb-2 custom-scrollbar">
          {tables.map(table => {
            const tableNum = Number(table.tableNum);
            const isOccupied = occupiedTables.includes(tableNum);
            const isFiltered = selectedTableFilter === tableNum;
            return (
              <button key={table.id} onClick={() => handleTableClick(tableNum)}
                className={`flex-shrink-0 w-20 h-20 rounded-lg border-2 flex flex-col items-center justify-center gap-1 transition-all relative ${isOccupied ? 'bg-red-50 dark:bg-red-900/20 border-red-200 text-red-500' : 'bg-green-50 dark:bg-green-900/20 border-green-200 text-green-600 hover:bg-green-100'} ${isFiltered ? 'ring-2 ring-offset-2 ring-brand-primary scale-105' : ''}`}>
                <span className="font-bold text-lg">{tableNum}</span>
                <span className="text-[10px] uppercase font-bold tracking-tighter">{isOccupied ? 'Ocupada' : 'Livre'}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* KANBAN */}
      <div className="flex-1 overflow-x-auto pb-4">
        <div className="flex gap-4 h-full min-w-[1200px]">
          <KanbanColumn title="Novos Pedidos" statusList={['novo']} icon={Clock} color="text-blue-600 dark:text-blue-400" bgHeader="bg-blue-50 dark:bg-blue-900/10"/>
          <KanbanColumn title="Em Preparo" statusList={['preparo']} icon={MoreVertical} color="text-yellow-600 dark:text-yellow-400" bgHeader="bg-yellow-50 dark:bg-yellow-900/10"/>
          <KanbanColumn title="Pronto / Entrega" statusList={['pronto', 'saiu', 'entregue']} icon={CheckCircle} color="text-green-600 dark:text-green-400" bgHeader="bg-green-50 dark:bg-green-900/10"/>
        </div>
      </div>

      {/* MODAL DE FECHAMENTO DETALHADO */}
      {isClosingModalOpen && closingReport && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 overflow-y-auto">
           <div className="bg-white dark:bg-surface-dark w-full max-w-4xl rounded-2xl p-6 shadow-2xl relative animate-in fade-in">
              <button onClick={() => setIsClosingModalOpen(false)} className="absolute top-4 right-4 text-gray-400 hover:text-red-500"><X size={24}/></button>
              
              <h2 className="text-2xl font-bold mb-6 dark:text-white flex items-center gap-2">
                  <Calculator size={28} className="text-brand-primary"/> Conferência de Caixa
              </h2>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                  {/* COLUNA ESQUERDA: SISTEMA (ESPERADO) */}
                  <div className="bg-blue-50 dark:bg-blue-900/10 p-5 rounded-xl border border-blue-100 dark:border-blue-900/30">
                      <h3 className="font-bold text-blue-800 dark:text-blue-300 mb-4 border-b border-blue-200 pb-2">Valores no Sistema</h3>
                      
                      <div className="space-y-3 text-sm">
                          <div className="flex justify-between">
                              <span className="text-gray-600 dark:text-gray-400">Fundo de Caixa (Abertura):</span>
                              <span className="font-bold">{formatCurrency(closingReport.initialCash)}</span>
                          </div>
                          <div className="flex justify-between text-green-600">
                              <span>(+) Vendas em Dinheiro:</span>
                              <span className="font-bold">{formatCurrency(closingReport.system.dinheiro)}</span>
                          </div>
                          <div className="flex justify-between text-red-500">
                              <span>(-) Sangrias/Retiradas:</span>
                              <span className="font-bold">{formatCurrency(closingReport.system.withdrawals)}</span>
                          </div>
                          
                          <div className="border-t border-blue-200 my-2 pt-2 flex justify-between text-lg font-black text-blue-900 dark:text-white bg-white/50 dark:bg-black/20 p-2 rounded">
                              <span>= Dinheiro na Gaveta:</span>
                              <span>{formatCurrency(closingReport.expectedDrawerCash)}</span>
                          </div>

                          <div className="mt-4 pt-4 border-t border-blue-200">
                              <p className="text-xs text-gray-500 font-bold mb-2">Outros Métodos (Conferência)</p>
                              <div className="grid grid-cols-2 gap-2">
                                  <div className="bg-white/60 dark:bg-black/20 p-2 rounded flex justify-between"><span>Pix:</span> <strong>{formatCurrency(closingReport.system.pix)}</strong></div>
                                  <div className="bg-white/60 dark:bg-black/20 p-2 rounded flex justify-between"><span>Cartão:</span> <strong>{formatCurrency(closingReport.system.credito + closingReport.system.debito)}</strong></div>
                              </div>
                          </div>
                      </div>
                  </div>

                  {/* COLUNA DIREITA: CONFERÊNCIA (REAL) */}
                  <div className="bg-gray-50 dark:bg-[#151226] p-5 rounded-xl border border-gray-200 dark:border-white/10">
                      <h3 className="font-bold text-gray-800 dark:text-white mb-4 border-b pb-2">Valores Reais (Contagem)</h3>
                      
                      <div className="space-y-4">
                          <div>
                              <label className="block text-xs font-bold text-gray-500 mb-1">Dinheiro em Gaveta (Contado)</label>
                              <div className="flex items-center gap-2 bg-white dark:bg-black/20 border rounded-lg p-2">
                                  <Banknote size={18} className="text-green-600"/>
                                  <input 
                                      type="number" 
                                      className="w-full bg-transparent outline-none font-bold text-lg dark:text-white" 
                                      placeholder="0.00"
                                      value={realValues.dinheiro}
                                      onChange={e => setRealValues({...realValues, dinheiro: e.target.value})}
                                  />
                              </div>
                              {/* Diferença Dinheiro */}
                              <div className={`text-xs text-right mt-1 font-bold ${((parseFloat(realValues.dinheiro) || 0) - closingReport.expectedDrawerCash) >= 0 ? 'text-green-600' : 'text-red-500'}`}>
                                  Diferença: {formatCurrency((parseFloat(realValues.dinheiro) || 0) - closingReport.expectedDrawerCash)}
                              </div>
                          </div>

                          <div className="grid grid-cols-2 gap-4">
                              <div>
                                  <label className="block text-xs font-bold text-gray-500 mb-1">Total Pix</label>
                                  <input type="number" className="w-full p-2 border rounded dark:bg-black/20 dark:text-white" placeholder="0.00" value={realValues.pix} onChange={e => setRealValues({...realValues, pix: e.target.value})}/>
                              </div>
                              <div>
                                  <label className="block text-xs font-bold text-gray-500 mb-1">Total Cartões</label>
                                  <input type="number" className="w-full p-2 border rounded dark:bg-black/20 dark:text-white" placeholder="0.00" value={realValues.credito} onChange={e => setRealValues({...realValues, credito: e.target.value})}/>
                              </div>
                          </div>

                          <div>
                              <label className="block text-xs font-bold text-gray-500 mb-1">Observações do Fechamento</label>
                              <textarea 
                                  className="w-full p-2 border rounded h-20 text-sm dark:bg-black/20 dark:text-white" 
                                  placeholder="Justifique quebras ou sobras..."
                                  value={closingObs}
                                  onChange={e => setClosingObs(e.target.value)}
                              />
                          </div>
                      </div>
                  </div>
              </div>

              <div className="mt-6 flex gap-4 border-t pt-4">
                  <button onClick={() => setIsClosingModalOpen(false)} className="px-6 py-3 rounded-xl border font-bold text-gray-500 hover:bg-gray-50 transition">Cancelar</button>
                  <button onClick={confirmCloseCashier} className="flex-1 bg-red-600 hover:bg-red-700 text-white font-bold py-3 rounded-xl shadow-lg flex items-center justify-center gap-2 transition transform active:scale-95">
                      <CheckCircle size={20}/> CONFIRMAR FECHAMENTO
                  </button>
              </div>
           </div>
        </div>
      )}

      {/* Sidebar Novo Pedido e Outros Modais (Mantidos) */}
      {isSidebarOpen && (
        <>
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-40" onClick={() => setIsSidebarOpen(false)} />
          <div className="fixed top-0 right-0 h-full w-full md:w-[90%] lg:w-[85%] max-w-[1400px] bg-white dark:bg-surface-dark shadow-2xl z-50 transform transition-transform duration-300 ease-in-out flex flex-col">
            <div className="p-4 bg-brand-primary text-white flex justify-between items-center shadow-md shrink-0">
              <div><h2 className="text-xl font-bold flex items-center gap-2"><ShoppingBag /> Novo Pedido</h2></div>
              <button onClick={() => setIsSidebarOpen(false)} className="p-2 hover:bg-white/20 rounded-full transition"><X size={24} /></button>
            </div>
             <div className="flex flex-1 overflow-hidden">
                <div className="flex-1 flex flex-col gap-4 p-4 border-r dark:border-white/10 overflow-hidden bg-gray-50 dark:bg-transparent">
                  <div className="flex-1 overflow-y-auto grid grid-cols-2 md:grid-cols-4 gap-3 pr-2 custom-scrollbar">
                    {productsForSale.filter(p => (selectedCategory === 'Todos' || p.category === selectedCategory)).map(product => (
                      <div key={product.id} onClick={() => {
                          if (product.customizable) {
                            setCurrentProduct(product); setCommonQty({}); setSpecialQty({}); setIsProductModalOpen(true);
                          } else {
                            setCart(prev => [...prev, { ...product, qty: 1 }]);
                          }
                        }} className="bg-white dark:bg-surface-dark p-3 rounded-xl shadow-sm border cursor-pointer flex flex-col justify-between h-32">
                        <span className="text-[10px] font-bold text-gray-400 uppercase">{product.category}</span>
                        <h4 className="font-bold text-sm dark:text-white leading-tight">{product.name}</h4>
                        <div className="flex justify-between items-end"><span className="text-sm font-bold text-green-600">{formatCurrency(product.price)}</span><PlusCircle size={20} className="text-brand-primary"/></div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="w-[400px] bg-white dark:bg-surface-dark flex flex-col h-full shadow-lg z-10 shrink-0">
                   <div className="p-4 space-y-3 border-b dark:border-white/10">
                      <input className="w-full p-2 bg-gray-100 dark:bg-white/5 rounded border dark:border-white/10" placeholder="Nome do Cliente" value={customerInfo.name} onChange={e => setCustomerInfo({...customerInfo, name: e.target.value})} />
                      {activeOrderType === 'delivery' && (
                        <>
                            <input className="w-full p-2 bg-gray-100 dark:bg-white/5 rounded border dark:border-white/10" placeholder="Endereço" value={customerInfo.address} onChange={e => setCustomerInfo({...customerInfo, address: e.target.value})} />
                            <div className="bg-blue-50 dark:bg-blue-900/10 p-3 rounded-lg border border-blue-100 dark:border-blue-900/30">
                              <p className="text-xs font-bold text-blue-700 dark:text-blue-300 mb-2">PAGAMENTO (Info para Entregador)</p>
                              <div className="flex gap-2 mb-2">
                                <button onClick={() => setDeliveryPaymentType('entrega')} className={`flex-1 py-1 text-xs rounded border ${deliveryPaymentType === 'entrega' ? 'bg-blue-500 text-white' : 'bg-white text-gray-500'}`}>Na Entrega</button>
                                <button onClick={() => setDeliveryPaymentType('agora')} className={`flex-1 py-1 text-xs rounded border ${deliveryPaymentType === 'agora' ? 'bg-blue-500 text-white' : 'bg-white text-gray-500'}`}>Já Pago</button>
                              </div>
                              {deliveryPaymentType === 'entrega' ? (
                                <div className="flex gap-2">
                                  <select className="flex-1 text-xs p-1 rounded" value={deliveryMethod} onChange={e => setDeliveryMethod(e.target.value)}><option value="dinheiro">Dinheiro</option><option value="pix">Pix</option><option value="cartao">Cartão</option></select>
                                  {deliveryMethod === 'dinheiro' && <input className="flex-1 text-xs p-1 rounded border" placeholder="Troco p/..." value={deliveryChange} onChange={e => setDeliveryChange(e.target.value)} />}
                                </div>
                              ) : (
                                <div className="flex gap-2">
                                    <select className="flex-1 text-xs p-1 rounded" value={deliveryMethod} onChange={e => setDeliveryMethod(e.target.value)}><option value="pix">Pix (Pago)</option><option value="cartao">Cartão (Pago)</option><option value="dinheiro">Dinheiro (Pago)</option></select>
                                </div>
                              )}
                            </div>
                        </>
                      )}
                   </div>
                   
                   <div className="flex-1 overflow-y-auto p-4 space-y-2 custom-scrollbar">
                      {cart.map((item, idx) => (
                        <div key={idx} className="flex justify-between text-sm border-b pb-2">
                          <span>{item.qty}x {item.name}</span>
                          <div className="flex items-center gap-2">
                              <span className="font-bold">{formatCurrency(item.price)}</span>
                              <button onClick={() => setCart(cart.filter((_, i) => i !== idx))} className="text-red-500"><Trash2 size={16}/></button>
                          </div>
                        </div>
                      ))}
                   </div>

                   <div className="p-4 border-t shadow-lg grid grid-cols-2 gap-2">
                      <div className="col-span-2 flex justify-between items-center mb-2 font-bold text-lg">
                          <span>Total</span><span>{formatCurrency(cart.reduce((a,b) => a + b.price, 0))}</span>
                      </div>
                      <button onClick={() => saveOrder('rascunho')} disabled={isProcessing} className="py-3 bg-gray-200 text-gray-700 font-bold rounded-xl flex items-center justify-center gap-2"><ClipboardList size={18}/> Rascunho</button>
                      <button onClick={() => saveOrder('novo')} disabled={isProcessing} className="py-3 bg-green-600 text-white font-bold rounded-xl flex items-center justify-center gap-2"><CheckCircle size={18}/> Enviar</button>
                   </div>
                </div>
            </div>
          </div>
        </>
      )}

      {/* --- MODAIS EXTRAS --- */}
      
      {isServiceSelectionOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <div className="bg-white dark:bg-surface-dark p-6 rounded-2xl w-full max-w-sm">
             <h3 className="text-xl font-bold text-center mb-4 dark:text-white">Tipo de Pedido</h3>
             <div className="flex gap-4">
               <button onClick={() => startOrder('balcao')} className="flex-1 bg-orange-100 p-4 rounded-xl font-bold text-orange-700 flex flex-col items-center"><Store/> Balcão</button>
               <button onClick={() => startOrder('delivery')} className="flex-1 bg-blue-100 p-4 rounded-xl font-bold text-blue-700 flex flex-col items-center"><Bike/> Delivery</button>
             </div>
             <button onClick={() => setIsServiceSelectionOpen(false)} className="mt-4 w-full text-gray-500">Cancelar</button>
          </div>
        </div>
      )}

      {isDraftsModalOpen && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/80 p-4">
            <div className="bg-white dark:bg-surface-dark w-full max-w-md rounded-2xl p-6 shadow-2xl">
                <div className="flex justify-between items-center mb-4">
                    <h3 className="text-lg font-bold dark:text-white">Rascunhos</h3>
                    <button onClick={() => setIsDraftsModalOpen(false)}><X/></button>
                </div>
                <div className="space-y-2 max-h-[60vh] overflow-y-auto">
                    {orders.filter(o => o.status === 'rascunho').map(draft => (
                        <div key={draft.id} onClick={() => loadDraft(draft)} className="p-3 border rounded-lg hover:bg-gray-50 cursor-pointer relative group">
                            {/* Botão de Excluir Rascunho (RESTAURADO) */}
                            <button 
                                onClick={(e) => { e.stopPropagation(); handleRequestDelete(draft); }} 
                                className="absolute top-2 right-2 text-gray-400 hover:text-red-500 opacity-0 group-hover:opacity-100 transition-opacity"
                            >
                                <Trash2 size={16}/>
                            </button>

                            <div className="flex justify-between font-bold text-sm"><span>{draft.customer}</span> <span>{formatCurrency(draft.total)}</span></div>
                            <p className="text-xs text-gray-500">{draft.items}</p>
                            <span className="text-[10px] bg-gray-200 px-2 rounded">{draft.type}</span>
                        </div>
                    ))}
                    {orders.filter(o => o.status === 'rascunho').length === 0 && <p className="text-center text-gray-400">Nenhum rascunho.</p>}
                </div>
            </div>
        </div>
      )}

      {isDeleteModalOpen && (
          <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/80 p-4">
              <div className="bg-white dark:bg-surface-dark w-full max-w-sm rounded-2xl p-6 shadow-2xl">
                  <div className="text-center mb-4 text-red-600"><FileWarning size={48} className="mx-auto"/></div>
                  <h3 className="text-xl font-bold text-center mb-2 dark:text-white">
                      {orderToDelete?.status === 'rascunho' ? 'Excluir Rascunho?' : 'Cancelar Pedido?'}
                  </h3>
                  <p className="text-center text-gray-500 text-sm mb-4">Esta ação é irreversível.</p>
                  
                  {orderToDelete?.status !== 'rascunho' && (
                      <>
                          <label className="text-xs font-bold text-gray-500">Motivo (Obrigatório)</label>
                          <input className="w-full p-2 border rounded mb-4 dark:bg-black/20 dark:text-white" placeholder="Ex: Cliente desistiu..." value={deleteReason} onChange={e => setDeleteReason(e.target.value)} />
                      </>
                  )}

                  <div className="flex gap-2">
                      <button onClick={() => setIsDeleteModalOpen(false)} className="flex-1 py-2 border rounded text-gray-500 font-bold">Voltar</button>
                      <button onClick={confirmDeleteOrder} className="flex-1 py-2 bg-red-600 text-white rounded font-bold">
                          {orderToDelete?.status === 'rascunho' ? 'EXCLUIR' : 'CANCELAR PEDIDO'}
                      </button>
                  </div>
              </div>
          </div>
      )}

      {/* Modal Checkout */}
      {isCheckoutOpen && checkoutOrder && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <div className="bg-white dark:bg-surface-dark w-full max-w-sm rounded-2xl p-6 shadow-2xl">
            <h3 className="text-xl font-bold text-center mb-4 dark:text-white">Finalizar {checkoutOrder.customer}</h3>
            
            <div className="flex bg-gray-100 p-1 rounded-lg mb-4">
                <button onClick={() => setIsWithdrawalMode(false)} className={`flex-1 py-1 rounded text-xs font-bold ${!isWithdrawalMode ? 'bg-white shadow text-brand-primary' : 'text-gray-500'}`}>PAGAMENTO</button>
                <button onClick={() => setIsWithdrawalMode(true)} className={`flex-1 py-1 rounded text-xs font-bold ${isWithdrawalMode ? 'bg-white shadow text-orange-600' : 'text-gray-500'}`}>RETIRADA / CORTESIA</button>
            </div>

            <div className="bg-gray-50 p-3 rounded-lg mb-4">
                <div className="flex justify-between text-sm text-gray-500"><span>Subtotal:</span> <span>{formatCurrency(checkoutOrder.total)}</span></div>
                
                {!isWithdrawalMode && (
                    <div className="flex items-center justify-between mt-2 text-sm text-red-500">
                        <span className="flex items-center gap-1"><Minus size={12}/> Desconto (R$)</span>
                        <input type="number" className="w-20 p-1 border rounded text-right" placeholder="0.00" value={discount} onChange={e => setDiscount(e.target.value)}/>
                    </div>
                )}
                
                <div className="flex justify-between items-center mt-3 pt-3 border-t font-bold text-xl">
                    <span>Total Final:</span>
                    <span>{formatCurrency(Math.max(0, checkoutOrder.total - (parseFloat(discount) || 0)))}</span>
                </div>
            </div>
            
            {!isWithdrawalMode ? (
                <>
                    <div className="grid grid-cols-2 gap-3 mb-4">
                    {['Dinheiro', 'Pix', 'Crédito', 'Débito'].map(m => (
                        <button key={m} onClick={() => setPaymentMethod(m)} className={`p-3 rounded-xl border ${paymentMethod === m ? 'bg-brand-primary text-white border-brand-primary' : 'border-gray-200 text-gray-600'}`}>{m}</button>
                    ))}
                    </div>
                    
                    {paymentMethod === 'Dinheiro' && (
                        <div className="bg-yellow-50 p-3 rounded-lg border border-yellow-200 mb-4 text-sm text-yellow-900">
                            <label className="block font-bold mb-1">Valor Entregue:</label>
                            <input 
                                type="number" 
                                className="w-full p-2 border rounded" 
                                placeholder="R$ 0,00" 
                                value={cashReceived} 
                                onChange={e => setCashReceived(e.target.value)}
                            />
                            <div className="mt-2 flex justify-between font-bold">
                                <span>Troco:</span>
                                <span>{formatCurrency(Math.max(0, (parseFloat(cashReceived) || 0) - (checkoutOrder.total - (parseFloat(discount) || 0))))}</span>
                            </div>
                        </div>
                    )}

                    <button onClick={confirmPayment} disabled={!paymentMethod} className="w-full bg-green-600 text-white font-bold py-3 rounded-xl disabled:opacity-50">CONFIRMAR RECEBIMENTO</button>
                </>
            ) : (
                <>
                    <div className="space-y-3 mb-4">
                        <input className="w-full p-2 border rounded" placeholder="Nome do Funcionário/Pessoa" value={withdrawalData.employee} onChange={e => setWithdrawalData({...withdrawalData, employee: e.target.value})} />
                        <input className="w-full p-2 border rounded" placeholder="Motivo (Ex: Consumo Próprio)" value={withdrawalData.reason} onChange={e => setWithdrawalData({...withdrawalData, reason: e.target.value})} />
                    </div>
                    <button onClick={confirmPayment} disabled={!withdrawalData.employee || !withdrawalData.reason} className="w-full bg-orange-600 text-white font-bold py-3 rounded-xl disabled:opacity-50">CONFIRMAR RETIRADA</button>
                </>
            )}
            
            <button onClick={() => setIsCheckoutOpen(false)} className="w-full mt-2 text-gray-500 py-2">Cancelar</button>
          </div>
        </div>
      )}

      {isProductModalOpen && currentProduct && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/80 p-4">
           <div className="bg-white dark:bg-surface-dark w-full max-w-lg rounded-2xl p-6 h-[80vh] flex flex-col">
              <h3 className="font-bold text-xl mb-4 dark:text-white">{currentProduct?.name}</h3>
              <div className="flex-1 overflow-y-auto">
                 {freeAddons.map(add => (
                    <button key={add.id} onClick={() => updateAddonQty('common', add, 1)} className="block w-full text-left p-2 border mb-2 rounded flex justify-between">
                       <span>{add.name}</span>
                       {commonQty[add.name] > 0 && <span className="font-bold bg-brand-primary text-white px-2 rounded">{commonQty[add.name]}</span>}
                    </button>
                 ))}
                 {/* ... (Adicionais Pagos seguem a mesma lógica) ... */}
              </div>
              <button onClick={addCustomizedToCart} className="w-full bg-brand-primary text-white py-3 rounded-xl font-bold mt-4">Confirmar</button>
           </div>
        </div>
      )}

      {successModal && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/80 backdrop-blur-md animate-in fade-in">
          <div className="bg-white dark:bg-surface-dark p-8 rounded-full shadow-2xl flex flex-col items-center animate-in zoom-in duration-300">
            <CheckCircle size={48} className="text-green-600 mb-2"/>
            <h2 className="text-2xl font-bold text-brand-dark dark:text-white">Operação Realizada!</h2>
          </div>
        </div>
      )}

    </div>
  );
}