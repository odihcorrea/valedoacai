import { useState, useEffect } from 'react';
import { useCatalog } from '../../context/CatalogContext';
import { 
  LayoutGrid, Tag, Settings, Plus, Trash2, Save, 
  Store, DollarSign, Percent, AlertCircle, CheckCircle, Loader2, CreditCard, Banknote
} from 'lucide-react';

import { deleteDoc, getDocs, collection, query, where } from 'firebase/firestore';

export default function SettingsPage() {
  const { 
    tables, addTable, removeTable, 
    items, updateItem, 
    storeSettings, updateSettings, loading 
  } = useCatalog();

  const [activeTab, setActiveTab] = useState('tables'); 
  const [notification, setNotification] = useState(null);
  const [isSaving, setIsSaving] = useState(false);

  const handleHardReset = async () => {
  const confirmText = prompt("ATENÇÃO: ISSO APAGARÁ TUDO! Digite 'DELETAR' para confirmar.");
  
  if (confirmText !== 'DELETAR') return;
  
  setIsSaving(true); // Usa o estado de loading para bloquear a tela
  
  try {
    // 1. Listar coleções para limpar totalmente
    const collectionsToClear = ['orders', 'cashiers', 'closures'];
    
    for (const colName of collectionsToClear) {
      const q = query(collection(db, colName));
      const snapshot = await getDocs(q);
      
      // Deleta um por um (Firestore não deleta coleção inteira via Web SDK facilmente)
      const deletePromises = snapshot.docs.map(doc => deleteDoc(doc.ref));
      await Promise.all(deletePromises);
    }

    // 2. Limpar usuários EXCETO o Master
    const usersQ = query(collection(db, 'users'), where('role', '!=', 'master'));
    const usersSnapshot = await getDocs(usersQ);
    const usersPromises = usersSnapshot.docs.map(doc => deleteDoc(doc.ref));
    await Promise.all(usersPromises);

    alert("Banco de dados limpo! O sistema está zerado.");
    window.location.reload(); // Recarrega para limpar estados locais
    
  } catch (error) {
    console.error("Erro ao resetar:", error);
    alert("Erro ao limpar dados. Verifique o console.");
  } finally {
    setIsSaving(false);
  }
};

  // --- ESTADOS LOCAIS ---
  // Adicionados feeCredit, feeDebit, feePix
  const [localSettings, setLocalSettings] = useState({
    name: '', 
    address: '', 
    phone: '', 
    taxRate: 0,
    feeCredit: 0, 
    feeDebit: 0, 
    feePix: 0
  });

  // --- SINCRONIZAÇÃO ---
  useEffect(() => {
    if (storeSettings) {
      setLocalSettings(prev => ({
        ...prev,
        ...storeSettings,
        // Garante que se não existir no banco, inicia com 0
        feeCredit: storeSettings.feeCredit || 0,
        feeDebit: storeSettings.feeDebit || 0,
        feePix: storeSettings.feePix || 0
      }));
    }
  }, [storeSettings]);

  // --- HELPERS ---
  const showToast = (message, type = 'success') => {
    setNotification({ message, type });
    setTimeout(() => setNotification(null), 3000);
  };

  // --- AÇÕES ---
  const handleAddTable = async () => {
    try {
      await addTable();
      showToast('Nova mesa adicionada!');
    } catch (error) {
      showToast('Erro ao criar mesa.', 'error');
    }
  };

  const handleRemoveTable = async (id) => {
    if(confirm(`Excluir Mesa?`)) {
      try {
        await removeTable(id);
        showToast('Mesa removida.');
      } catch (error) {
        showToast('Erro ao remover mesa.', 'error');
      }
    }
  };

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      // Salva todas as taxas no Firebase
      await updateSettings(localSettings);
      showToast('Configurações salvas com sucesso!');
    } catch (error) {
      showToast('Erro ao salvar configurações.', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const applyDiscount = async (id, currentPrice, percent) => {
    try {
      const newPrice = currentPrice - (currentPrice * (percent / 100));
      await updateItem(id, { price: parseFloat(newPrice.toFixed(2)) });
      showToast(`Desconto de ${percent}% aplicado!`);
    } catch (error) {
      showToast('Erro ao atualizar preço.', 'error');
    }
  };

  const handlePriceBlur = async (id, currentPrice, newValue) => {
    const val = parseFloat(newValue);
    if (!isNaN(val) && val !== currentPrice) {
      try {
        await updateItem(id, { price: val });
        showToast('Preço atualizado!');
      } catch (error) {
        showToast('Erro ao atualizar.', 'error');
      }
    }
  };

  if (loading) return <div className="flex justify-center p-10"><Loader2 className="animate-spin text-brand-primary" size={40}/></div>;

  return (
    <div className="space-y-6 pb-20 animate-in fade-in relative">
      
      {/* Toast Notification */}
      {notification && (
        <div className={`fixed top-6 left-1/2 transform -translate-x-1/2 z-[100] px-6 py-3 rounded-full shadow-2xl flex items-center gap-2 animate-in slide-in-from-top-4 border font-bold text-sm
          ${notification.type === 'success' ? 'bg-green-100 text-green-700 border-green-200' : 'bg-red-100 text-red-700 border-red-200'}`}>
          {notification.type === 'success' ? <CheckCircle size={18}/> : <AlertCircle size={18}/>}
          {notification.message}
        </div>
      )}

      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-brand-dark dark:text-white">Configurações</h1>
        <p className="text-sm text-gray-500 dark:text-gray-400">Gerencie mesas, promoções e dados financeiros.</p>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 border-b border-gray-200 dark:border-brand-primary/20 pb-1 overflow-x-auto">
        {[
          { id: 'tables', label: 'Gestão de Mesas', icon: LayoutGrid },
          { id: 'promo', label: 'Promoções & Preços', icon: Tag },
          { id: 'general', label: 'Dados & Financeiro', icon: Settings },
        ].map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`flex items-center gap-2 px-6 py-3 rounded-t-xl font-bold transition-all whitespace-nowrap
              ${activeTab === tab.id 
                ? 'bg-white dark:bg-surface-dark text-brand-primary dark:text-brand-gold border-x border-t border-gray-200 dark:border-brand-primary/20 border-b-white dark:border-b-surface-dark -mb-[1px]' 
                : 'text-gray-500 hover:text-gray-700 dark:hover:text-gray-300'}`}
          >
            <tab.icon size={18} /> {tab.label}
          </button>
        ))}
      </div>

      {/* --- CONTEÚDO DAS ABAS --- */}
      <div className="bg-white dark:bg-surface-dark rounded-b-xl rounded-tr-xl shadow-sm border border-gray-200 dark:border-brand-primary/20 p-6">
        
        {/* 1. GESTÃO DE MESAS */}
        {activeTab === 'tables' && (
          <div>
            <div className="flex justify-between items-center mb-6">
              <h3 className="font-bold text-lg text-brand-dark dark:text-white">Mesas do Salão ({tables.length})</h3>
              <button 
                onClick={handleAddTable}
                className="bg-brand-primary hover:bg-brand-accent text-white px-4 py-2 rounded-lg flex items-center gap-2 font-bold shadow transition active:scale-95"
              >
                <Plus size={20}/> Adicionar Mesa
              </button>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4">
              {tables.map(table => (
                <div key={table.id} className="group relative bg-gray-50 dark:bg-[#151226] border-2 border-transparent hover:border-brand-primary rounded-xl p-6 flex flex-col items-center justify-center transition-all">
                  <span className="text-2xl font-bold text-gray-700 dark:text-white">{table.tableNum || '?'}</span>
                  <span className="text-xs text-gray-400 uppercase mt-1">Livre</span>
                  <button 
                    onClick={() => handleRemoveTable(table.id)}
                    className="absolute -top-2 -right-2 bg-red-100 text-red-500 p-2 rounded-full shadow-sm opacity-0 group-hover:opacity-100 transition-all hover:bg-red-500 hover:text-white"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              ))}
              {tables.length === 0 && <p className="col-span-full text-center text-gray-400">Nenhuma mesa cadastrada.</p>}
            </div>
          </div>
        )}

        {/* 2. PROMOÇÕES */}
        {activeTab === 'promo' && (
          <div>
            <h3 className="font-bold text-lg text-brand-dark dark:text-white mb-2">Alteração de Preços</h3>
            <p className="text-sm text-gray-500 mb-6">Ajuste o valor dos produtos individualmente ou aplique descontos.</p>

            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead className="bg-gray-50 dark:bg-[#151226] text-gray-500 dark:text-gray-400 text-xs uppercase font-bold">
                  <tr>
                    <th className="p-3">Produto</th>
                    <th className="p-3">Categoria</th>
                    <th className="p-3">Preço Atual</th>
                    <th className="p-3">Novo Preço</th>
                    <th className="p-3 text-right">Ações Rápidas</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 dark:divide-brand-primary/10">
                  {items.filter(i => i.type === 'product').map(item => (
                    <tr key={item.id} className="hover:bg-gray-50 dark:hover:bg-white/5">
                      <td className="p-3 font-bold text-brand-dark dark:text-white">{item.name}</td>
                      <td className="p-3 text-sm text-gray-500">{item.category}</td>
                      <td className="p-3 font-bold text-green-600">R$ {item.price?.toFixed(2)}</td>
                      <td className="p-3">
                        <div className="flex items-center gap-2 bg-gray-100 dark:bg-white/10 rounded-lg p-1 w-32 border border-gray-200 dark:border-white/10">
                          <span className="text-gray-400 text-xs pl-2">R$</span>
                          <input 
                            type="number" 
                            step="0.10"
                            className="bg-transparent w-full outline-none text-sm font-bold text-gray-800 dark:text-white"
                            defaultValue={item.price}
                            onBlur={(e) => handlePriceBlur(item.id, item.price, e.target.value)}
                          />
                        </div>
                      </td>
                      <td className="p-3 text-right">
                        <div className="flex justify-end gap-2">
                          <button onClick={() => applyDiscount(item.id, item.price, 10)} className="text-xs bg-orange-100 text-orange-700 px-2 py-1 rounded hover:bg-orange-200 flex items-center gap-1">
                            <Percent size={10}/> -10%
                          </button>
                          <button onClick={() => applyDiscount(item.id, item.price, 50)} className="text-xs bg-red-100 text-red-700 px-2 py-1 rounded hover:bg-red-200 flex items-center gap-1">
                            <Percent size={10}/> -50%
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* 3. DADOS DA LOJA E FINANCEIRO */}
        {activeTab === 'general' && (
          <form onSubmit={handleSaveSettings} className="grid md:grid-cols-2 gap-8">
            
            {/* Coluna 1: Dados Gerais */}

          

            <div className="space-y-4">
              <h3 className="font-bold text-brand-primary dark:text-brand-gold border-b pb-2 mb-4">Informações Básicas</h3>
              
              <div>
                <label className="block text-sm font-bold text-gray-500 mb-1">Nome do Estabelecimento</label>
                <div className="flex items-center gap-2 bg-gray-50 dark:bg-[#151226] border border-gray-200 dark:border-brand-primary/20 rounded-lg p-3">
                  <Store size={18} className="text-gray-400"/>
                  <input 
                    className="bg-transparent w-full outline-none text-brand-dark dark:text-white"
                    value={localSettings.name || ''}
                    onChange={e => setLocalSettings({...localSettings, name: e.target.value})}
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-bold text-gray-500 mb-1">Endereço Completo</label>
                <input 
                  className="w-full bg-gray-50 dark:bg-[#151226] border border-gray-200 dark:border-brand-primary/20 rounded-lg p-3 outline-none text-brand-dark dark:text-white"
                  value={localSettings.address || ''}
                  onChange={e => setLocalSettings({...localSettings, address: e.target.value})}
                />
              </div>

              <div>
                <label className="block text-sm font-bold text-gray-500 mb-1">Telefone / WhatsApp</label>
                <input 
                  className="w-full bg-gray-50 dark:bg-[#151226] border border-gray-200 dark:border-brand-primary/20 rounded-lg p-3 outline-none text-brand-dark dark:text-white"
                  value={localSettings.phone || ''}
                  onChange={e => setLocalSettings({...localSettings, phone: e.target.value})}
                />
              </div>
            </div>

            {/* Coluna 2: Configurações Financeiras */}
            <div className="space-y-4">
              <h3 className="font-bold text-brand-primary dark:text-brand-gold border-b pb-2 mb-4">Taxas & Financeiro</h3>
              

[Image of fee calculation flow]


              <div>
                <label className="block text-sm font-bold text-gray-500 mb-1">Taxa de Serviço (Garçom)</label>
                <div className="flex items-center gap-2 bg-gray-50 dark:bg-[#151226] border border-gray-200 dark:border-brand-primary/20 rounded-lg p-3">
                  <DollarSign size={18} className="text-gray-400"/>
                  <input 
                    type="number"
                    className="bg-transparent w-full outline-none text-brand-dark dark:text-white"
                    placeholder="10"
                    value={localSettings.taxRate || ''}
                    onChange={e => setLocalSettings({...localSettings, taxRate: e.target.value})}
                  />
                  <span className="text-gray-400 text-xs">%</span>
                </div>
              </div>

              <div className="bg-blue-50 dark:bg-blue-900/10 p-4 rounded-xl border border-blue-100 dark:border-blue-900/30 space-y-3">
                 <h4 className="text-sm font-bold text-blue-700 dark:text-blue-300">Taxas da Maquininha</h4>
                 <p className="text-xs text-blue-500">Essas taxas serão descontadas automaticamente nos relatórios financeiros.</p>
                 
                 <div className="grid grid-cols-3 gap-3">
                    <div>
                        <label className="block text-xs font-bold text-gray-500 mb-1">Crédito (%)</label>
                        <div className="flex items-center gap-1 bg-white dark:bg-black/20 p-2 rounded border border-blue-200">
                           <CreditCard size={14} className="text-blue-500"/>
                           <input 
                              type="number" step="0.01"
                              className="bg-transparent w-full outline-none text-sm"
                              value={localSettings.feeCredit || ''}
                              onChange={e => setLocalSettings({...localSettings, feeCredit: e.target.value})}
                           />
                        </div>
                    </div>
                    <div>
                        <label className="block text-xs font-bold text-gray-500 mb-1">Débito (%)</label>
                        <div className="flex items-center gap-1 bg-white dark:bg-black/20 p-2 rounded border border-blue-200">
                           <CreditCard size={14} className="text-green-500"/>
                           <input 
                              type="number" step="0.01"
                              className="bg-transparent w-full outline-none text-sm"
                              value={localSettings.feeDebit || ''}
                              onChange={e => setLocalSettings({...localSettings, feeDebit: e.target.value})}
                           />
                        </div>
                    </div>
                    <div>
                        <label className="block text-xs font-bold text-gray-500 mb-1">Pix (%)</label>
                        <div className="flex items-center gap-1 bg-white dark:bg-black/20 p-2 rounded border border-blue-200">
                           <Banknote size={14} className="text-purple-500"/>
                           <input 
                              type="number" step="0.01"
                              className="bg-transparent w-full outline-none text-sm"
                              value={localSettings.feePix || ''}
                              onChange={e => setLocalSettings({...localSettings, feePix: e.target.value})}
                           />
                        </div>
                    </div>
                 </div>
              </div>

              <div className="pt-4 flex justify-end">
                <button 
                  type="submit" 
                  disabled={isSaving}
                  className="bg-brand-primary hover:bg-brand-accent text-white px-8 py-3 rounded-xl font-bold shadow-lg flex items-center gap-2 transition active:scale-95 disabled:opacity-50"
                >
                  {isSaving ? <Loader2 className="animate-spin" size={20}/> : <Save size={20}/>} 
                  Salvar Tudo
                </button>
              </div>
            </div>
          </form>
        )}

      </div>
    </div>
  );
}