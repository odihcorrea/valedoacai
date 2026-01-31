import { useState, useMemo, useEffect } from 'react';
import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, 
  PieChart, Pie, Cell, Legend, AreaChart, Area 
} from 'recharts';
import { 
  Calendar, DollarSign, TrendingUp, Target, Search, Download, Edit3, Save, CheckCircle,
  Truck, Coffee, Award, Star, Settings, Loader2, CreditCard, Percent
} from 'lucide-react';
import { 
  collection, query, where, onSnapshot, doc, getDoc, setDoc 
} from 'firebase/firestore';
import { db } from '../../services/firebase';

export default function ManagementPage() {
  // ... (Estados iniciais iguais) ...
  const today = new Date().toISOString().split('T')[0];
  const firstDay = new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().split('T')[0];
  
  const [startDate, setStartDate] = useState(firstDay);
  const [endDate, setEndDate] = useState(today);
  const [salesHistory, setSalesHistory] = useState([]);
  const [usersList, setUsersList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [monthlyGoal, setMonthlyGoal] = useState(30000); 
  const [operatingDays, setOperatingDays] = useState(26); 
  const [fees, setFees] = useState({ feeCredit: 0, feeDebit: 0, feePix: 0 }); // CORREÇÃO: Nomes iguais ao Settings
  const [isEditingGoal, setIsEditingGoal] = useState(false);
  const [tempGoal, setTempGoal] = useState(30000);

  // --- 1. CARREGAR DADOS ---
  useEffect(() => {
    // ... (Carregamento de Usuários e Vendas igual) ...
    const unsubUsers = onSnapshot(collection(db, "users"), (snap) => {
        setUsersList(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    });

    const qSales = query(collection(db, "orders"), where("status", "in", ["entregue", "finalizado"]));
    const unsubSales = onSnapshot(qSales, (snap) => {
        const list = snap.docs.map(doc => {
            const data = doc.data();
            return { 
                id: doc.id, 
                ...data,
                date: data.date || new Date().toISOString().split('T')[0] 
            };
        });
        setSalesHistory(list);
        setLoading(false);
    });

    // CORREÇÃO: Carregar Taxas Corretamente
    const fetchConfig = async () => {
      try {
        // Busca Configurações de Taxas
        const settingsRef = doc(db, "config", "store_settings"); // Mesma coleção do SettingsPage
        const settingsSnap = await getDoc(settingsRef);
        
        if (settingsSnap.exists()) {
          const data = settingsSnap.data();
          // Garante valores numéricos
          setFees({
            feeCredit: Number(data.feeCredit) || 0,
            feeDebit: Number(data.feeDebit) || 0,
            feePix: Number(data.feePix) || 0
          });
        }

        // Busca Metas
        const goalRef = doc(db, "config", "financial_goals");
        const goalSnap = await getDoc(goalRef);
        if (goalSnap.exists()) {
          setMonthlyGoal(goalSnap.data().monthlyGoal || 30000);
          setOperatingDays(goalSnap.data().operatingDays || 26);
        }
      } catch (error) {
        console.error("Erro ao carregar configs:", error);
      }
    };
    fetchConfig();

    return () => { unsubUsers(); unsubSales(); };
  }, []);

  // ... (handleSaveGoal igual) ...
  const handleSaveGoal = async () => {
    const newGoal = Number(tempGoal);
    setMonthlyGoal(newGoal);
    setIsEditingGoal(false);
    await setDoc(doc(db, "config", "financial_goals"), {
      monthlyGoal: newGoal,
      operatingDays: Number(operatingDays)
    }, { merge: true });
  };

  const dailyGoal = monthlyGoal / (operatingDays || 1);
  const weeklyGoal = monthlyGoal / 4; 

  const filteredSales = useMemo(() => {
    return salesHistory.filter(sale => sale.date >= startDate && sale.date <= endDate);
  }, [salesHistory, startDate, endDate]);

  // CORREÇÃO: Cálculo Financeiro Robusto
  const financialData = useMemo(() => {
      let grossTotal = 0;
      let totalFees = 0;

      filteredSales.forEach(sale => {
          const value = parseFloat(sale.finalTotal || sale.total || 0);
          grossTotal += value;
          
          let feePercent = 0;
          const method = (sale.method || '').toLowerCase();
          
          // Verifica método e atribui taxa correspondente
          if (method.includes('crédito') || method.includes('credito') || method === 'cartao') {
              feePercent = fees.feeCredit;
          } else if (method.includes('débito') || method.includes('debito')) {
              feePercent = fees.feeDebit;
          } else if (method.includes('pix')) {
              feePercent = fees.feePix;
          }
          
          // Calcula valor da taxa (R$)
          const feeValue = (value * feePercent) / 100;
          totalFees += feeValue;
      });

      return {
          gross: grossTotal,
          fees: totalFees,
          net: grossTotal - totalFees
      };
  }, [filteredSales, fees]);

  // ... (Restante dos memos: employeeStats, salesByProduct, evolutionData, paymentData iguais) ...
  // Vou reimplementar apenas os essenciais para o componente funcionar
  
  const employeeStats = useMemo(() => {
    return usersList.map(user => {
      const userSales = filteredSales.filter(s => (user.role === 'entregador' && s.courierId === user.id) || (user.role !== 'entregador' && s.sellerId === user.id));
      const totalSold = userSales.reduce((acc, curr) => acc + (curr.finalTotal || curr.total), 0);
      return { id: user.id, name: user.name, role: user.role, salesCount: userSales.length, salesTotal: totalSold, deliveries: user.role === 'entregador' ? userSales.length : 0 };
    });
  }, [filteredSales, usersList]);

  const salesByProduct = useMemo(() => {
    const grouped = {};
    filteredSales.forEach(sale => {
      if (typeof sale.items === 'string') {
        const itemsArray = sale.items.split(', ');
        itemsArray.forEach(itemStr => {
          const parts = itemStr.split('x ');
          if (parts.length === 2) {
            const qty = Number(parts[0]);
            const name = parts[1];
            if (!grouped[name]) grouped[name] = { name, qty: 0 };
            grouped[name].qty += qty;
          }
        });
      }
    });
    return Object.values(grouped).sort((a, b) => b.qty - a.qty).slice(0, 10);
  }, [filteredSales]);

  const evolutionData = useMemo(() => {
    const dataMap = {};
    const start = new Date(startDate);
    const end = new Date(endDate);
    for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
      const dateStr = d.toISOString().split('T')[0];
      const displayDate = d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
      dataMap[dateStr] = { date: displayDate, sales: 0 };
    }
    filteredSales.forEach(sale => {
      if (dataMap[sale.date]) dataMap[sale.date].sales += (sale.finalTotal || sale.total);
    });
    return Object.values(dataMap);
  }, [filteredSales, startDate, endDate]);

  const paymentData = useMemo(() => {
    const counts = { 'Dinheiro': 0, 'Pix': 0, 'Crédito': 0, 'Débito': 0 };
    filteredSales.forEach(s => {
      const method = s.method || 'Dinheiro';
      const val = s.finalTotal || s.total;
      let key = 'Outros';
      const m = method.toLowerCase();
      if (m.includes('dinheiro')) key = 'Dinheiro';
      else if (m.includes('pix')) key = 'Pix';
      else if (m.includes('crédito') || m.includes('credito') || m === 'cartao') key = 'Crédito';
      else if (m.includes('débito') || m.includes('debito')) key = 'Débito';

      if (counts[key] !== undefined) counts[key] += val;
      else counts['Outros'] = (counts['Outros'] || 0) + val;
    });
    const colors = { 'Dinheiro': '#10B981', 'Pix': '#32BCAD', 'Crédito': '#8B5CF6', 'Débito': '#F59E0B', 'Outros': '#888' };
    return Object.entries(counts).filter(([_, val]) => val > 0).map(([name, value]) => ({ name, value, color: colors[name] || '#888' }));
  }, [filteredSales]);

  if (loading) return <div className="flex justify-center p-10 text-brand-primary"><Loader2 className="animate-spin" size={40}/></div>;

  return (
    <div className="space-y-6 pb-20 animate-in fade-in">
      
      {/* HEADER */}
      <div className="flex flex-col lg:flex-row justify-between items-center gap-4 bg-white dark:bg-surface-dark p-4 rounded-xl shadow-sm border border-gray-100 dark:border-brand-primary/20 transition-colors">
        <div>
          <h1 className="text-2xl font-bold text-brand-dark dark:text-white flex items-center gap-2">
            <TrendingUp className="text-brand-primary dark:text-brand-gold" />
            Gestão & Resultados
          </h1>
          <p className="text-sm text-gray-500 dark:text-gray-400">Acompanhamento financeiro líquido</p>
        </div>

        <div className="flex items-center gap-2 bg-brand-light dark:bg-[#151226] p-2 rounded-lg border border-gray-200 dark:border-brand-primary/30">
          <Calendar size={18} className="text-brand-primary dark:text-brand-gold ml-2" />
          <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="bg-transparent text-brand-dark dark:text-white font-medium text-sm outline-none cursor-pointer" />
          <span className="text-gray-400">-</span>
          <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className="bg-transparent text-brand-dark dark:text-white font-medium text-sm outline-none cursor-pointer" />
        </div>
      </div>

      {/* CARDS FINANCEIROS */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-white dark:bg-surface-dark p-6 rounded-xl shadow-sm border border-gray-100 dark:border-brand-primary/20">
              <p className="text-gray-500 dark:text-gray-400 text-sm font-bold uppercase mb-1">Faturamento Bruto</p>
              <h2 className="text-3xl font-black text-brand-dark dark:text-white">R$ {financialData.gross.toLocaleString(undefined, {minimumFractionDigits: 2})}</h2>
          </div>

          <div className="bg-white dark:bg-surface-dark p-6 rounded-xl shadow-sm border border-red-100 dark:border-red-900/30">
              <p className="text-red-500 text-sm font-bold uppercase mb-1 flex items-center gap-2"><Percent size={14}/> Taxas (Maquininha/Pix)</p>
              {/* Exibe o valor calculado das taxas */}
              <h2 className="text-3xl font-black text-red-600">- R$ {financialData.fees.toLocaleString(undefined, {minimumFractionDigits: 2})}</h2>
              <div className="flex gap-2 text-[10px] text-gray-400 mt-1">
                 <span>Crédito: {fees.feeCredit}%</span>
                 <span>Débito: {fees.feeDebit}%</span>
                 <span>Pix: {fees.feePix}%</span>
              </div>
          </div>

          <div className="bg-green-500 p-6 rounded-xl shadow-lg text-white relative overflow-hidden">
              <div className="relative z-10">
                  <p className="opacity-90 text-sm font-bold uppercase mb-1">Faturamento Líquido</p>
                  <h2 className="text-4xl font-black">R$ {financialData.net.toLocaleString(undefined, {minimumFractionDigits: 2})}</h2>
              </div>
              <DollarSign className="absolute right-[-10px] bottom-[-10px] opacity-20 text-white w-24 h-24 transform -rotate-12" />
          </div>
      </div>

      {/* SEÇÃO DE METAS E PLANEJAMENTO */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-gradient-to-r from-brand-dark to-brand-primary p-6 rounded-xl shadow-lg text-white relative overflow-hidden">
          <div className="flex justify-between items-start z-10 relative">
            <div>
              <p className="text-purple-200 font-medium mb-1 flex items-center gap-2">
                <Target size={18} /> Meta Mensal (Líquida)
              </p>
              {isEditingGoal ? (
                <div className="flex items-center gap-2 mt-2">
                  <span className="text-2xl font-bold">R$</span>
                  <input type="number" value={tempGoal} onChange={(e) => setTempGoal(e.target.value)} className="bg-white text-gray-900 text-xl font-bold p-1 rounded w-32 outline-none border-none shadow-inner" autoFocus />
                  <button onClick={handleSaveGoal} className="bg-green-500 text-white p-2 rounded hover:bg-green-400 transition shadow-md"><Save size={18}/></button>
                </div>
              ) : (
                <div className="flex items-end gap-3">
                  <h2 className="text-4xl font-bold">R$ {monthlyGoal.toLocaleString()}</h2>
                  <button onClick={() => { setTempGoal(monthlyGoal); setIsEditingGoal(true); }} className="text-purple-300 hover:text-white mb-2 transition"><Edit3 size={18} /></button>
                </div>
              )}
            </div>
          </div>
          <div className="mt-6 relative z-10">
            <div className="flex justify-between text-xs mb-1 text-purple-200">
              <span>Progresso (Sobre Líquido)</span>
              <span>{Math.round((financialData.net / monthlyGoal) * 100)}%</span>
            </div>
            <div className="w-full bg-black/30 rounded-full h-3">
              <div className="bg-brand-gold h-3 rounded-full transition-all duration-1000 shadow-[0_0_10px_#FFD369]" style={{ width: `${Math.min((financialData.net / monthlyGoal) * 100, 100)}%` }}></div>
            </div>
          </div>
        </div>

        <div className="bg-white dark:bg-surface-dark p-6 rounded-xl shadow-sm border border-gray-100 dark:border-brand-primary/20 flex flex-col justify-between transition-colors">
          <div className="flex justify-between items-center mb-4">
            <h3 className="font-bold text-gray-500 dark:text-gray-400 text-sm uppercase tracking-wide flex items-center gap-2"><Settings size={14} /> Planejamento</h3>
            <div className="flex items-center gap-2 bg-brand-light dark:bg-[#151226] px-2 py-1 rounded-lg">
              <span className="text-[10px] text-gray-500 font-bold">DIAS/MÊS:</span>
              <input type="number" min="1" max="31" value={operatingDays} onChange={(e) => setOperatingDays(Number(e.target.value))} onBlur={handleSaveGoal} className="w-10 bg-transparent text-center font-bold text-brand-primary dark:text-brand-gold outline-none text-sm" />
            </div>
          </div>
          <div className="space-y-3">
            <div className="flex items-center gap-4 p-3 bg-brand-light dark:bg-[#151226] rounded-lg border border-gray-200 dark:border-brand-primary/20">
              <div className="p-2 bg-blue-100 dark:bg-blue-900/30 text-blue-600 rounded-lg"><Calendar size={20}/></div>
              <div><p className="text-xs text-gray-500 dark:text-gray-400">Meta Diária (Calculada)</p><p className="text-lg font-bold text-brand-dark dark:text-white">R$ {dailyGoal.toLocaleString(undefined, {maximumFractionDigits: 0})}</p></div>
            </div>
            <div className="flex items-center gap-4 p-3 bg-brand-light dark:bg-[#151226] rounded-lg border border-gray-200 dark:border-brand-primary/20">
              <div className="p-2 bg-green-100 dark:bg-green-900/30 text-green-600 rounded-lg"><CheckCircle size={20}/></div>
              <div><p className="text-xs text-gray-500 dark:text-gray-400">Meta Semanal</p><p className="text-lg font-bold text-brand-dark dark:text-white">R$ {weeklyGoal.toLocaleString(undefined, {maximumFractionDigits: 0})}</p></div>
            </div>
          </div>
        </div>
      </div>

      {/* GRÁFICOS */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white dark:bg-surface-dark p-6 rounded-xl shadow-sm border border-gray-100 dark:border-brand-primary/20">
          <h3 className="font-bold text-lg text-brand-dark dark:text-white mb-4">Evolução do Faturamento</h3>
          <div className="h-[250px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={evolutionData}>
                <defs><linearGradient id="colorSales" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#A91079" stopOpacity={0.8}/><stop offset="95%" stopColor="#A91079" stopOpacity={0}/></linearGradient></defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} opacity={0.1} />
                <XAxis dataKey="date" axisLine={false} tickLine={false} tick={{ fill: '#888', fontSize: 10 }} />
                <YAxis axisLine={false} tickLine={false} tick={{ fill: '#888', fontSize: 12 }} />
                <Tooltip contentStyle={{ backgroundColor: '#2E0249', border: 'none', borderRadius: '8px', color: '#fff' }} />
                <Area type="monotone" dataKey="sales" stroke="#A91079" fillOpacity={1} fill="url(#colorSales)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
        <div className="bg-white dark:bg-surface-dark p-6 rounded-xl shadow-sm border border-gray-100 dark:border-brand-primary/20">
          <h3 className="font-bold text-lg text-brand-dark dark:text-white mb-4 flex items-center gap-2"><CreditCard size={20} className="text-brand-primary dark:text-brand-gold" /> Pagamentos</h3>
          <div className="h-[200px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={paymentData} cx="50%" cy="50%" innerRadius={60} outerRadius={80} paddingAngle={5} dataKey="value">
                  {paymentData.map((entry, index) => <Cell key={`cell-${index}`} fill={entry.color} stroke="none" />)}
                </Pie>
                <Tooltip formatter={(value) => `R$ ${value.toFixed(2)}`} contentStyle={{ backgroundColor: '#2E0249', borderRadius: '8px', border: 'none', color: '#fff' }} />
                <Legend iconType="circle" layout="vertical" verticalAlign="middle" align="right" wrapperStyle={{fontSize: '12px'}}/>
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* DESEMPENHO DA EQUIPE */}
      <div className="bg-white dark:bg-surface-dark rounded-xl shadow-sm border border-gray-100 dark:border-brand-primary/20 p-6 transition-colors">
        <h3 className="font-bold text-lg text-brand-dark dark:text-white mb-6 flex items-center gap-2"><Award className="text-brand-primary dark:text-brand-gold" /> Desempenho da Equipe</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          <div>
            <h4 className="text-sm font-bold text-gray-500 dark:text-gray-400 uppercase mb-4 flex items-center gap-2"><Coffee size={16} /> Vendas (Atendimento)</h4>
            <div className="space-y-4">
              {employeeStats.filter(e => e.role !== 'entregador').sort((a, b) => b.salesTotal - a.salesTotal).map((emp, index) => (
                  <div key={emp.id} className="flex items-center justify-between p-4 bg-brand-light dark:bg-[#151226] rounded-xl border border-transparent hover:border-brand-primary/30 transition">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-brand-primary/10 text-brand-primary dark:text-brand-gold flex items-center justify-center font-bold relative">
                        {emp.name.charAt(0)}{index === 0 && <Star size={12} fill="#FFD369" className="text-brand-gold absolute -top-1 -right-1" />}
                      </div>
                      <div><p className="font-bold text-brand-dark dark:text-white flex items-center gap-2">{emp.name}</p><p className="text-xs text-gray-500 capitalize">{emp.role}</p></div>
                    </div>
                    <div className="text-right"><p className="font-bold text-green-600 dark:text-green-400">R$ {emp.salesTotal.toFixed(2)}</p><p className="text-xs text-gray-400">{emp.salesCount} vendas</p></div>
                  </div>
              ))}
              {employeeStats.filter(e => e.role !== 'entregador').length === 0 && <p className="text-sm text-gray-400">Sem dados.</p>}
            </div>
          </div>
          <div>
            <h4 className="text-sm font-bold text-gray-500 dark:text-gray-400 uppercase mb-4 flex items-center gap-2"><Truck size={16} /> Logística (Entregas)</h4>
            <div className="space-y-4">
              {employeeStats.filter(e => e.role === 'entregador').sort((a, b) => b.deliveries - a.deliveries).map((emp, index) => (
                  <div key={emp.id} className="flex items-center justify-between p-4 bg-brand-light dark:bg-[#151226] rounded-xl border border-transparent hover:border-brand-primary/30 transition">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-blue-100 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400 flex items-center justify-center font-bold relative">
                        {emp.name.charAt(0)}{index === 0 && <Star size={12} fill="#FFD369" className="text-brand-gold absolute -top-1 -right-1" />}
                      </div>
                      <div><p className="font-bold text-brand-dark dark:text-white flex items-center gap-2">{emp.name}</p><p className="text-xs text-gray-500 capitalize">{emp.role}</p></div>
                    </div>
                    <div className="text-right"><p className="font-bold text-brand-primary dark:text-white">{emp.deliveries}</p><p className="text-xs text-gray-400">Entregas</p></div>
                  </div>
              ))}
              {employeeStats.filter(e => e.role === 'entregador').length === 0 && <p className="text-sm text-gray-400">Sem dados.</p>}
            </div>
          </div>
        </div>
      </div>

      {/* TOP PRODUTOS */}
      <div className="bg-white dark:bg-surface-dark rounded-xl shadow-sm border border-gray-100 dark:border-brand-primary/20 flex flex-col transition-colors">
        <div className="p-6 border-b border-gray-100 dark:border-brand-primary/20 flex justify-between items-center">
          <h3 className="font-bold text-lg text-brand-dark dark:text-white flex items-center gap-2"><Download size={18} className="text-brand-primary dark:text-brand-gold" /> Top Produtos</h3>
          <span className="text-xs bg-brand-light dark:bg-[#151226] px-2 py-1 rounded text-gray-500 dark:text-gray-400">{salesByProduct.length} itens listados</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead className="bg-brand-light dark:bg-[#151226] text-gray-600 dark:text-gray-400 text-xs uppercase tracking-wider">
              <tr><th className="p-4 font-semibold">Produto</th><th className="p-4 font-semibold text-center">Qtd. Vendida</th></tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-brand-primary/10">
              {salesByProduct.map((item, index) => (
                <tr key={index} className="hover:bg-gray-50 dark:hover:bg-brand-primary/5 transition-colors">
                  <td className="p-4 font-medium text-brand-dark dark:text-white">{item.name}</td>
                  <td className="p-4 text-center"><span className="bg-gray-100 dark:bg-white/10 px-2 py-1 rounded text-xs font-bold text-gray-700 dark:text-gray-200">{item.qty}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

    </div>
  );
}