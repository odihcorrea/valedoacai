import { useState, useMemo, useEffect } from 'react';
import { 
  collection, query, where, onSnapshot, orderBy 
} from 'firebase/firestore';
import { db } from '../../services/firebase';
import { 
  Calendar, Search, DollarSign, TrendingUp, 
  ShoppingBag, ChevronDown, ChevronUp, FileText, 
  CreditCard, Wallet, AlertCircle, CheckCircle, Loader2, Lock, Banknote, AlertTriangle
} from 'lucide-react';

export default function SalesHistoryPage() {
  const [activeTab, setActiveTab] = useState('sales'); 
  const [dateFilter, setDateFilter] = useState(new Date().toISOString().split('T')[0]); 
  const [searchTerm, setSearchTerm] = useState('');
  const [expandedRow, setExpandedRow] = useState(null); // Para vendas
  const [expandedClosure, setExpandedClosure] = useState(null); // Para fechamentos
  
  const [salesHistory, setSalesHistory] = useState([]);
  const [closuresHistory, setClosuresHistory] = useState([]);
  const [loading, setLoading] = useState(true);

  // --- 1. CARREGAR DADOS ---
  useEffect(() => {
    setLoading(true);

    // A. Vendas
    const qSales = query(collection(db, "orders"), where("status", "in", ["entregue", "finalizado"]));
    const unsubSales = onSnapshot(qSales, (snapshot) => {
      const list = snapshot.docs.map(doc => {
        const data = doc.data();
        return { 
          id: doc.id, 
          ...data,
          date: data.date || new Date().toISOString().split('T')[0] 
        };
      });
      // Ordenação JS para garantir
      list.sort((a, b) => b.time?.localeCompare(a.time));
      setSalesHistory(list);
    });

    // B. Fechamentos
    const qClosures = query(collection(db, "closures"), orderBy("closedAt", "desc"));
    const unsubClosures = onSnapshot(qClosures, (snapshot) => {
      const list = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      setClosuresHistory(list);
      setLoading(false);
    });

    return () => {
      unsubSales();
      unsubClosures();
    };
  }, []);

  // --- FILTROS ---
  const filteredSales = useMemo(() => {
    return salesHistory.filter(sale => {
      const matchesDate = sale.date === dateFilter;
      const term = searchTerm.toLowerCase();
      const matchesSearch = (sale.customer || '').toLowerCase().includes(term) || (sale.displayId || '').toLowerCase().includes(term);
      return matchesDate && matchesSearch;
    });
  }, [salesHistory, dateFilter, searchTerm]);

  const filteredClosures = useMemo(() => {
    // Filtra fechamentos pela data selecionada
    return closuresHistory.filter(closure => closure.date === dateFilter);
  }, [closuresHistory, dateFilter]);

  // --- HELPERS ---
  const formatCurrency = (value) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value || 0);

  const getMethodBadge = (method) => {
    const safeMethod = method ? method.toLowerCase() : 'dinheiro';
    if (safeMethod.includes('pix')) return <span className="text-green-600 bg-green-50 px-2 py-1 rounded text-xs font-bold">Pix</span>;
    if (safeMethod.includes('credito') || safeMethod.includes('crédito')) return <span className="text-blue-600 bg-blue-50 px-2 py-1 rounded text-xs font-bold">Crédito</span>;
    if (safeMethod.includes('debito') || safeMethod.includes('débito')) return <span className="text-orange-600 bg-orange-50 px-2 py-1 rounded text-xs font-bold">Débito</span>;
    return <span className="text-gray-600 bg-gray-50 px-2 py-1 rounded text-xs font-bold">Dinheiro</span>;
  };

  // --- TOTAIS DO DIA (VENDAS) ---
  const dailyTotal = filteredSales.reduce((acc, curr) => acc + (curr.finalTotal || curr.total || 0), 0);
  const salesCount = filteredSales.length;
  const ticketAverage = salesCount > 0 ? dailyTotal / salesCount : 0;

  if (loading) return <div className="flex justify-center p-10"><Loader2 className="animate-spin text-brand-primary" size={40}/></div>;

  return (
    <div className="space-y-6 pb-20 animate-in fade-in">
      
      {/* HEADER E CONTROLES */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold text-brand-dark dark:text-white">Financeiro & Histórico</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400">Auditoria de vendas e caixas.</p>
        </div>
        
        <div className="flex flex-col sm:flex-row gap-3 w-full md:w-auto">
          <div className="relative">
            <Calendar className="absolute left-3 top-2.5 text-gray-400" size={20} />
            <input 
              type="date"
              className="w-full sm:w-auto pl-10 pr-4 py-2 border border-gray-200 dark:border-brand-primary/30 rounded-lg bg-white dark:bg-[#151226] text-brand-dark dark:text-white outline-none cursor-pointer font-bold"
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
            />
          </div>
          
          {activeTab === 'sales' && (
            <div className="relative">
              <Search className="absolute left-3 top-2.5 text-gray-400" size={20} />
              <input 
                className="w-full sm:w-64 pl-10 pr-4 py-2 border border-gray-200 dark:border-brand-primary/30 rounded-lg bg-white dark:bg-[#151226] text-brand-dark dark:text-white outline-none focus:ring-2 focus:ring-brand-primary"
                placeholder="Buscar pedido..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
          )}
        </div>
      </div>

      {/* CARDS DE RESUMO (SÓ PARA VENDAS) */}
      {activeTab === 'sales' && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-white dark:bg-surface-dark p-5 rounded-xl shadow-sm border border-gray-100 dark:border-brand-primary/20 flex items-center justify-between">
            <div><p className="text-gray-500 text-sm font-medium">Faturamento do Dia</p><h3 className="text-2xl font-bold text-green-600">{formatCurrency(dailyTotal)}</h3></div>
            <div className="p-3 bg-green-50 rounded-lg text-green-600"><DollarSign size={24} /></div>
            </div>
            <div className="bg-white dark:bg-surface-dark p-5 rounded-xl shadow-sm border border-gray-100 dark:border-brand-primary/20 flex items-center justify-between">
            <div><p className="text-gray-500 text-sm font-medium">Pedidos</p><h3 className="text-2xl font-bold text-brand-dark dark:text-white">{salesCount}</h3></div>
            <div className="p-3 bg-blue-50 rounded-lg text-blue-600"><ShoppingBag size={24} /></div>
            </div>
            <div className="bg-white dark:bg-surface-dark p-5 rounded-xl shadow-sm border border-gray-100 dark:border-brand-primary/20 flex items-center justify-between">
            <div><p className="text-gray-500 text-sm font-medium">Ticket Médio</p><h3 className="text-2xl font-bold text-purple-600">{formatCurrency(ticketAverage)}</h3></div>
            <div className="p-3 bg-purple-50 rounded-lg text-purple-600"><TrendingUp size={24} /></div>
            </div>
        </div>
      )}

      {/* ABAS */}
      <div className="flex border-b border-gray-200 dark:border-brand-primary/20">
        <button onClick={() => setActiveTab('sales')} className={`px-6 py-3 font-bold text-sm border-b-2 transition ${activeTab === 'sales' ? 'border-brand-primary text-brand-primary dark:text-brand-gold' : 'border-transparent text-gray-500'}`}>Histórico de Vendas</button>
        <button onClick={() => setActiveTab('closures')} className={`px-6 py-3 font-bold text-sm border-b-2 transition ${activeTab === 'closures' ? 'border-brand-primary text-brand-primary dark:text-brand-gold' : 'border-transparent text-gray-500'}`}>Fechamentos de Caixa</button>
      </div>

      {/* CONTEÚDO */}
      <div className="bg-white dark:bg-surface-dark rounded-xl shadow-sm border border-gray-100 dark:border-brand-primary/20 overflow-hidden">
        
        {/* --- TABELA DE VENDAS --- */}
        {activeTab === 'sales' && (
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead className="bg-gray-50 dark:bg-[#151226] text-gray-500 text-xs uppercase font-bold border-b border-gray-200 dark:border-brand-primary/20">
                <tr>
                  <th className="p-4">Pedido</th>
                  <th className="p-4">Horário</th>
                  <th className="p-4">Cliente</th>
                  <th className="p-4">Pagamento</th>
                  <th className="p-4">Total</th>
                  <th className="p-4 text-center">Detalhes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-brand-primary/10">
                {filteredSales.map(sale => (
                  <tbody key={sale.id}>
                    <tr className="hover:bg-gray-50 dark:hover:bg-white/5 transition cursor-pointer" onClick={() => setExpandedRow(expandedRow === sale.id ? null : sale.id)}>
                      <td className="p-4 font-bold text-brand-primary dark:text-brand-gold">{sale.displayId || sale.id.substring(0,6)}</td>
                      <td className="p-4 text-sm text-gray-600 dark:text-gray-300">{sale.time}</td>
                      <td className="p-4 font-medium text-gray-800 dark:text-white">{sale.customer}</td>
                      <td className="p-4">{getMethodBadge(sale.method)}</td>
                      <td className="p-4 font-bold text-green-600">{formatCurrency(sale.finalTotal || sale.total)}</td>
                      <td className="p-4 text-center text-gray-400">{expandedRow === sale.id ? <ChevronUp size={18} className="mx-auto"/> : <ChevronDown size={18} className="mx-auto"/>}</td>
                    </tr>
                    {expandedRow === sale.id && (
                      <tr className="bg-gray-50 dark:bg-black/20">
                        <td colSpan="6" className="p-4">
                          <div className="flex flex-col sm:flex-row gap-4 text-sm">
                            <div className="flex-1">
                              <p className="font-bold text-gray-500 mb-1 uppercase text-xs">Itens</p>
                              <p className="text-gray-800 dark:text-gray-200">{sale.items}</p>
                            </div>
                            {sale.discount > 0 && (
                                <div>
                                    <p className="font-bold text-gray-500 mb-1 uppercase text-xs">Desconto</p>
                                    <p className="text-red-500 font-bold">- {formatCurrency(sale.discount)}</p>
                                </div>
                            )}
                            {sale.changeGiven > 0 && (
                                <div>
                                    <p className="font-bold text-gray-500 mb-1 uppercase text-xs">Troco</p>
                                    <p className="text-gray-800 dark:text-white font-bold">{formatCurrency(sale.changeGiven)}</p>
                                </div>
                            )}
                          </div>
                        </td>
                      </tr>
                    )}
                  </tbody>
                ))}
                {filteredSales.length === 0 && <div className="p-8 text-center text-gray-400">Nenhuma venda encontrada.</div>}
              </tbody>
            </table>
          </div>
        )}

        {/* --- TABELA DE FECHAMENTOS (ATUALIZADA) --- */}
        {activeTab === 'closures' && (
          <div className="p-6 space-y-6">
            {filteredClosures.length === 0 ? (
              <div className="text-center text-gray-400 py-10 border-2 border-dashed border-gray-200 rounded-xl">
                <FileText size={48} className="mx-auto mb-3 opacity-20" />
                <p>Nenhum fechamento registrado nesta data.</p>
              </div>
            ) : (
              filteredClosures.map(closure => {
                  // Calcula o saldo total das diferenças para mostrar status rápido
                  const totalDiff = Object.values(closure.differences || {}).reduce((a, b) => a + b, 0);
                  const isExpanded = expandedClosure === closure.id;

                  return (
                    <div key={closure.id} className="border border-gray-200 dark:border-brand-primary/20 rounded-xl overflow-hidden shadow-sm transition-all hover:shadow-md">
                      
                      {/* Cabeçalho do Card */}
                      <div className="bg-gray-50 dark:bg-[#151226] p-4 flex flex-col md:flex-row justify-between items-center gap-4 cursor-pointer" 
                           onClick={() => setExpandedClosure(isExpanded ? null : closure.id)}>
                        <div className="flex items-center gap-3">
                            <div className="bg-white dark:bg-white/10 p-2 rounded-full text-brand-primary dark:text-brand-gold border border-gray-200 dark:border-white/10">
                                <Lock size={20}/>
                            </div>
                            <div>
                                <h3 className="font-bold text-brand-dark dark:text-white">Fechamento #{closure.id.substring(0,6)}</h3>
                                <p className="text-xs text-gray-500">Resp: {closure.closedBy} | {new Date(closure.closedAt).toLocaleTimeString()}</p>
                            </div>
                        </div>

                        <div className="flex items-center gap-4">
                            <div className="text-right hidden md:block">
                                <span className="text-xs text-gray-500 uppercase font-bold block">Total Vendas</span>
                                <span className="text-lg font-black text-brand-dark dark:text-white">{formatCurrency(closure.totalSales)}</span>
                            </div>
                            <div className={`px-3 py-1 rounded-full text-xs font-bold border flex items-center gap-1 ${totalDiff === 0 ? 'bg-green-100 text-green-700 border-green-200' : 'bg-red-100 text-red-700 border-red-200'}`}>
                                {totalDiff === 0 ? <CheckCircle size={12}/> : <AlertTriangle size={12}/>}
                                {totalDiff === 0 ? 'Batido' : `Diferença: ${formatCurrency(totalDiff)}`}
                            </div>
                            {isExpanded ? <ChevronUp size={20} className="text-gray-400"/> : <ChevronDown size={20} className="text-gray-400"/>}
                        </div>
                      </div>

                      {/* Detalhes Expansíveis */}
                      {isExpanded && (
                          <div className="p-6 bg-white dark:bg-surface-dark border-t border-gray-100 dark:border-white/10 animate-in slide-in-from-top-2">
                              
                              {/* Grid de Comparação */}
                              <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-6">
                                  {/* Sistema */}
                                  <div className="space-y-3">
                                      <h4 className="text-sm font-bold text-gray-500 uppercase border-b pb-1 mb-2">Sistema (Esperado)</h4>
                                      <div className="flex justify-between text-sm"><span>Fundo Inicial:</span> <span>{formatCurrency(closure.initialCash)}</span></div>
                                      <div className="flex justify-between text-sm"><span>Vendas Dinheiro:</span> <span>{formatCurrency(closure.systemTotals?.dinheiro)}</span></div>
                                      <div className="flex justify-between text-sm text-red-500"><span>Sangrias:</span> <span>{formatCurrency(closure.systemTotals?.withdrawals)}</span></div>
                                      <div className="flex justify-between text-sm font-bold bg-gray-50 dark:bg-white/5 p-2 rounded">
                                          <span>Total Gaveta:</span> <span>{formatCurrency((closure.initialCash + (closure.systemTotals?.dinheiro || 0)) - (closure.systemTotals?.withdrawals || 0))}</span>
                                      </div>
                                      <div className="pt-2 border-t border-dashed">
                                          <div className="flex justify-between text-xs text-gray-500"><span>Cartão:</span> <span>{formatCurrency((closure.systemTotals?.credito || 0) + (closure.systemTotals?.debito || 0))}</span></div>
                                          <div className="flex justify-between text-xs text-gray-500"><span>Pix:</span> <span>{formatCurrency(closure.systemTotals?.pix)}</span></div>
                                      </div>
                                  </div>

                                  {/* Real (Conferência) */}
                                  <div className="space-y-3">
                                      <h4 className="text-sm font-bold text-gray-500 uppercase border-b pb-1 mb-2">Conferência (Real)</h4>
                                      <div className="flex justify-between text-sm items-center">
                                          <span>Dinheiro Contado:</span> 
                                          <span className="font-bold text-lg">{formatCurrency(closure.realTotals?.dinheiro)}</span>
                                      </div>
                                      <div className={`text-xs text-right font-bold ${closure.differences?.dinheiro === 0 ? 'text-green-500' : 'text-red-500'}`}>
                                          {closure.differences?.dinheiro === 0 ? 'Ok' : `Diferença: ${formatCurrency(closure.differences?.dinheiro)}`}
                                      </div>

                                      <div className="pt-2 border-t border-dashed space-y-2">
                                          <div className="flex justify-between text-sm">
                                              <span>Cartões:</span> 
                                              <span className={closure.differences?.credito !== 0 ? 'text-red-500 font-bold' : ''}>{formatCurrency((closure.realTotals?.credito || 0) + (closure.realTotals?.debito || 0))}</span>
                                          </div>
                                          <div className="flex justify-between text-sm">
                                              <span>Pix:</span> 
                                              <span className={closure.differences?.pix !== 0 ? 'text-red-500 font-bold' : ''}>{formatCurrency(closure.realTotals?.pix)}</span>
                                          </div>
                                      </div>
                                  </div>
                              </div>

                              {/* Observações */}
                              {closure.observations && (
                                  <div className="bg-yellow-50 dark:bg-yellow-900/10 p-3 rounded-lg border border-yellow-100 dark:border-yellow-900/30 text-sm text-yellow-800 dark:text-yellow-200 italic">
                                      <span className="font-bold not-italic">Observação do Operador:</span> "{closure.observations}"
                                  </div>
                              )}
                          </div>
                      )}
                    </div>
                  );
              })
            )}
          </div>
        )}

      </div>
    </div>
  );
}