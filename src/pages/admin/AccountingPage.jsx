import { useState, useEffect, useMemo } from 'react';
import { collection, query, where, getDocs } from 'firebase/firestore';
import { db } from '../../services/firebase';
import { 
  FileSpreadsheet, FileText, Calendar, Download, 
  Send, TrendingUp, CreditCard, Banknote, Loader2, AlertCircle 
} from 'lucide-react';

// Importação das libs de PDF
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

export default function AccountingPage() {
  const [currentMonth, setCurrentMonth] = useState(new Date().toISOString().slice(0, 7)); // YYYY-MM
  const [sales, setSales] = useState([]);
  const [loading, setLoading] = useState(false);

  // --- BUSCAR DADOS ---
  useEffect(() => {
    const fetchSales = async () => {
      setLoading(true);
      try {
        const [year, month] = currentMonth.split('-');
        const startDate = `${year}-${month}-01`;
        const lastDay = new Date(year, month, 0).getDate();
        const endDate = `${year}-${month}-${lastDay}`;

        const q = query(
          collection(db, "orders"),
          where("date", ">=", startDate),
          where("date", "<=", endDate),
          where("status", "in", ["entregue", "finalizado"]) 
        );

        const snapshot = await getDocs(q);
        const list = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
        
        list.sort((a, b) => new Date(a.date + 'T' + a.time) - new Date(b.date + 'T' + b.time));
        
        setSales(list);
      } catch (error) {
        console.error("Erro ao buscar contabilidade:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchSales();
  }, [currentMonth]);

  // --- CÁLCULOS ---
  const summary = useMemo(() => {
    const data = {
      totalGross: 0,
      totalOrders: sales.length,
      byMethod: { credit: 0, debit: 0, pix: 0, money: 0, other: 0 }
    };

    sales.forEach(sale => {
      const value = sale.finalTotal || sale.total || 0;
      data.totalGross += value;

      const method = (sale.method || '').toLowerCase();
      
      if (method.includes('crédito') || method.includes('credito') || method === 'cartao') {
        data.byMethod.credit += value;
      } else if (method.includes('débito') || method.includes('debito')) {
        data.byMethod.debit += value;
      } else if (method.includes('pix')) {
        data.byMethod.pix += value;
      } else if (method.includes('dinheiro')) {
        data.byMethod.money += value;
      } else {
        data.byMethod.other += value;
      }
    });

    return data;
  }, [sales]);

  // --- HELPERS ---
  const formatCurrency = (val) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(val);

  // --- 1. EXPORTAR CSV (Excel) ---
  const handleExportCSV = () => {
    if (sales.length === 0) return alert("Sem dados para exportar.");

    const headers = ["Data", "Hora", "Pedido ID", "Cliente", "Método Pagamento", "Valor Total (R$)", "Status"];
    const rows = sales.map(s => [
      s.date.split('-').reverse().join('/'),
      s.time,
      s.displayId || s.id,
      `"${s.customer}"`,
      s.method,
      (s.finalTotal || s.total).toFixed(2).replace('.', ','),
      s.status
    ]);

    let csvContent = "data:text/csv;charset=utf-8,\uFEFF";
    csvContent += headers.join(";") + "\n";
    rows.forEach(row => { csvContent += row.join(";") + "\n"; });

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `Relatorio_Contabil_${currentMonth}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // --- 2. EXPORTAR PDF (Novo) ---
  const handleExportPDF = () => {
    if (sales.length === 0) return alert("Sem dados para exportar.");

    const doc = new jsPDF();

    // Título
    doc.setFontSize(18);
    doc.text(`Relatório Contábil - ${currentMonth}`, 14, 20);
    
    doc.setFontSize(10);
    doc.text(`Gerado em: ${new Date().toLocaleString()}`, 14, 26);

    // Resumo no topo do PDF
    doc.setFillColor(240, 240, 240);
    doc.rect(14, 30, 180, 25, 'F');
    
    doc.setFontSize(12);
    doc.text("Resumo Financeiro:", 18, 40);
    
    doc.setFontSize(10);
    doc.text(`Faturamento Total: ${formatCurrency(summary.totalGross)}`, 18, 48);
    doc.text(`Digital (Pix/Card): ${formatCurrency(summary.byMethod.credit + summary.byMethod.debit + summary.byMethod.pix)}`, 80, 48);
    doc.text(`Dinheiro: ${formatCurrency(summary.byMethod.money)}`, 150, 48);

    // Tabela de Vendas
    const tableColumn = ["Data", "Hora", "ID", "Cliente", "Pagamento", "Valor", "Status"];
    const tableRows = [];

    sales.forEach(sale => {
      const saleData = [
        sale.date.split('-').reverse().join('/'),
        sale.time,
        sale.displayId || sale.id.substring(0,6),
        sale.customer,
        sale.method || 'N/A',
        formatCurrency(sale.finalTotal || sale.total),
        sale.status
      ];
      tableRows.push(saleData);
    });

    autoTable(doc, {
      head: [tableColumn],
      body: tableRows,
      startY: 60,
      theme: 'grid',
      headStyles: { fillColor: [44, 62, 80] }, // Cor escura profissional
      styles: { fontSize: 8 },
    });

    doc.save(`Relatorio_Fiscal_${currentMonth}.pdf`);
  };

  // --- ENVIAR WHATSAPP ---
  const handleSendWhatsapp = () => {
    const msg = `*Relatório Contábil - ${currentMonth}* 📊\n\n` +
      `*Total:* ${formatCurrency(summary.totalGross)}\n` +
      `*Qtd Pedidos:* ${summary.totalOrders}\n\n` +
      `_Escolha o formato (PDF ou Excel) abaixo para enviar ao contador._`;

    const url = `https://wa.me/?text=${encodeURIComponent(msg)}`;
    window.open(url, '_blank');
  };

  return (
    <div className="space-y-6 pb-20 animate-in fade-in">
      
      {/* HEADER E FILTRO */}
      <div className="flex flex-col md:flex-row justify-between items-center gap-4 bg-white dark:bg-surface-dark p-6 rounded-xl shadow-sm border border-gray-100 dark:border-brand-primary/20">
        <div>
            <h1 className="text-2xl font-bold text-brand-dark dark:text-white flex items-center gap-2">
                <FileSpreadsheet className="text-brand-primary dark:text-brand-gold"/> 
                Contabilidade
            </h1>
            <p className="text-sm text-gray-500 dark:text-gray-400">Emissão de relatórios fiscais.</p>
        </div>
        
        <div className="flex items-center gap-2 bg-gray-100 dark:bg-[#151226] p-2 rounded-lg border border-gray-200 dark:border-brand-primary/30">
            <Calendar size={20} className="text-gray-500"/>
            <input 
                type="month" 
                value={currentMonth} 
                onChange={(e) => setCurrentMonth(e.target.value)}
                className="bg-transparent font-bold text-brand-dark dark:text-white outline-none cursor-pointer"
            />
        </div>
      </div>

      {/* DASHBOARD DE RESUMO */}
      {loading ? (
          <div className="flex justify-center p-12"><Loader2 className="animate-spin text-brand-primary" size={48}/></div>
      ) : (
        <>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {/* Total Bruto */}
                <div className="bg-brand-primary p-6 rounded-xl shadow-lg text-white relative overflow-hidden">
                    <div className="relative z-10">
                        <p className="text-sm font-medium opacity-90">Faturamento Bruto ({currentMonth})</p>
                        <h2 className="text-4xl font-black mt-2">{formatCurrency(summary.totalGross)}</h2>
                        <p className="text-xs mt-1 opacity-75">{summary.totalOrders} notas a emitir (pedidos)</p>
                    </div>
                    <TrendingUp className="absolute right-[-10px] bottom-[-10px] w-32 h-32 opacity-20 transform -rotate-12"/>
                </div>

                {/* Eletrônicos (Fiscal Obrigatória) */}
                <div className="bg-white dark:bg-surface-dark p-6 rounded-xl shadow-sm border border-l-4 border-blue-500 flex flex-col justify-between">
                    <div>
                        <p className="text-sm font-bold text-gray-500 uppercase flex items-center gap-2">
                            <CreditCard size={16}/> Pagamentos Digitais
                        </p>
                        <p className="text-xs text-gray-400">Cartões e Pix (Rastreáveis)</p>
                    </div>
                    <div className="mt-4">
                        <h3 className="text-2xl font-bold text-gray-800 dark:text-white">
                            {formatCurrency(summary.byMethod.credit + summary.byMethod.debit + summary.byMethod.pix)}
                        </h3>
                        <div className="text-xs text-gray-500 mt-1 space-x-2">
                           <span>Pix: {formatCurrency(summary.byMethod.pix)}</span> | 
                           <span>Card: {formatCurrency(summary.byMethod.credit + summary.byMethod.debit)}</span>
                        </div>
                    </div>
                </div>

                {/* Dinheiro */}
                <div className="bg-white dark:bg-surface-dark p-6 rounded-xl shadow-sm border border-l-4 border-green-500 flex flex-col justify-between">
                    <div>
                        <p className="text-sm font-bold text-gray-500 uppercase flex items-center gap-2">
                            <Banknote size={16}/> Pagamentos em Espécie
                        </p>
                        <p className="text-xs text-gray-400">Dinheiro Físico</p>
                    </div>
                    <div className="mt-4">
                        <h3 className="text-2xl font-bold text-green-600">
                            {formatCurrency(summary.byMethod.money)}
                        </h3>
                    </div>
                </div>
            </div>

            {/* AÇÕES E TABELA */}
            <div className="bg-white dark:bg-surface-dark rounded-xl shadow-sm border border-gray-100 dark:border-brand-primary/20 overflow-hidden">
                <div className="p-6 border-b border-gray-100 dark:border-brand-primary/20 flex flex-col lg:flex-row justify-between items-center gap-4">
                    <h3 className="font-bold text-lg text-brand-dark dark:text-white">Opções de Exportação</h3>
                    
                    <div className="flex flex-wrap gap-3 w-full lg:w-auto">
                        <button 
                            onClick={handleExportPDF}
                            className="flex-1 lg:flex-none flex items-center justify-center gap-2 px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg font-bold shadow-sm transition"
                        >
                            <FileText size={18}/> Baixar PDF
                        </button>
                        
                        <button 
                            onClick={handleExportCSV}
                            className="flex-1 lg:flex-none flex items-center justify-center gap-2 px-4 py-2 bg-green-600 hover:bg-green-700 text-white rounded-lg font-bold shadow-sm transition"
                        >
                            <FileSpreadsheet size={18}/> Baixar Excel (CSV)
                        </button>
                        
                        <button 
                            onClick={handleSendWhatsapp}
                            className="flex-1 lg:flex-none flex items-center justify-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-bold shadow-sm transition"
                        >
                            <Send size={18}/> Resumo Whats
                        </button>
                    </div>
                </div>

                {sales.length === 0 ? (
                    <div className="p-10 text-center text-gray-400">
                        <AlertCircle size={40} className="mx-auto mb-2 opacity-50"/>
                        <p>Nenhuma venda registrada neste mês.</p>
                    </div>
                ) : (
                    <div className="overflow-x-auto max-h-[500px]">
                        <table className="w-full text-left text-sm">
                            <thead className="bg-gray-50 dark:bg-[#151226] text-gray-500 dark:text-gray-400 uppercase sticky top-0">
                                <tr>
                                    <th className="p-4">Data</th>
                                    <th className="p-4">ID</th>
                                    <th className="p-4">Cliente</th>
                                    <th className="p-4">Pagamento</th>
                                    <th className="p-4 text-right">Valor</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100 dark:divide-brand-primary/10">
                                {sales.map(sale => (
                                    <tr key={sale.id} className="hover:bg-gray-50 dark:hover:bg-brand-primary/5">
                                        <td className="p-4 text-gray-600 dark:text-gray-300">
                                            {sale.date.split('-').reverse().join('/')} <span className="text-xs text-gray-400 ml-1">{sale.time}</span>
                                        </td>
                                        <td className="p-4 font-mono font-bold text-brand-primary">{sale.displayId || sale.id.slice(0,5)}</td>
                                        <td className="p-4 font-medium text-gray-800 dark:text-white">{sale.customer}</td>
                                        <td className="p-4">
                                            <span className={`px-2 py-1 rounded text-xs font-bold uppercase
                                                ${(sale.method || '').toLowerCase().includes('dinheiro') ? 'bg-green-100 text-green-700' : 'bg-blue-100 text-blue-700'}
                                            `}>
                                                {sale.method || 'Desconhecido'}
                                            </span>
                                        </td>
                                        <td className="p-4 text-right font-bold text-gray-800 dark:text-gray-200">
                                            {formatCurrency(sale.finalTotal || sale.total)}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>
        </>
      )}
    </div>
  );
}