import { useState } from 'react';
import { useCatalog } from '../../context/CatalogContext';
import { 
  Plus, Search, Edit2, Trash2, Package, DollarSign, 
  Coffee, X, Layers, Archive, CheckCircle, XCircle, AlertTriangle, ChevronDown, ChevronUp
} from 'lucide-react';

export default function CatalogPage() {
  const { items, addItem, updateItem, deleteItem, adjustStock } = useCatalog();
  
  // Estados de UI
  const [activeTab, setActiveTab] = useState('product'); 
  const [searchTerm, setSearchTerm] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [saving, setSaving] = useState(false); // Estado de loading ao salvar

  // Estado do Formulário
  const [formData, setFormData] = useState({
    name: '', type: 'product', category: '', price: '', stock: '', minStock: '', unit: 'un', customizable: false
  });

  // Configuração das Abas
  const tabs = [
    { id: 'product', label: 'Cardápio (Venda)', icon: Coffee, color: 'text-purple-600 bg-purple-50' },
    { id: 'addon', label: 'Complementos', icon: Layers, color: 'text-orange-600 bg-orange-50' },
    { id: 'ingredient', label: 'Estoque Interno', icon: Archive, color: 'text-blue-600 bg-blue-50' },
  ];

  // --- LÓGICA DO MODAL ---
  const openModal = (item = null) => {
    setEditingItem(item);
    if (item) {
      let formType = item.type;
      if (item.type === 'addon_common' || item.type === 'addon_special') formType = 'addon';

      setFormData({
        ...item,
        addonSubType: item.type === 'addon_special' ? 'special' : 'common'
      });
    } else {
      setFormData({ 
        name: '', type: activeTab, addonSubType: 'common', category: 'Geral', 
        price: 0, stock: 0, minStock: 5, unit: 'un', customizable: true 
      });
    }
    setIsModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    
    try {
      // Define o tipo real baseado no formulário
      let finalType = formData.type;
      if (formData.type === 'addon') {
        finalType = formData.addonSubType === 'special' ? 'addon_special' : 'addon_common';
      }

      // Prepara payload garantindo que números sejam números
      const payload = {
        name: formData.name,
        category: formData.category,
        unit: formData.unit,
        customizable: formData.customizable,
        type: finalType,
        price: Number(formData.price) || 0,
        stock: Number(formData.stock) || 0,
        minStock: Number(formData.minStock) || 0,
      };

      if (editingItem) {
        await updateItem(editingItem.id, payload);
      } else {
        await addItem(payload);
      }
      setIsModalOpen(false);
    } catch (error) {
      alert("Erro ao salvar: " + error.message);
    } finally {
      setSaving(false);
    }
  };

  // --- FILTRAGEM ---
  const filteredItems = items.filter(item => {
    const matchesSearch = item.name?.toLowerCase().includes(searchTerm.toLowerCase());
    
    if (activeTab === 'product') return matchesSearch && item.type === 'product';
    if (activeTab === 'addon') return matchesSearch && (item.type === 'addon_common' || item.type === 'addon_special');
    if (activeTab === 'ingredient') return matchesSearch && item.type === 'ingredient';
    return false;
  });

  return (
    <div className="space-y-6 pb-20 animate-in fade-in">
      
      {/* HEADER */}
      <div className="flex flex-col md:flex-row justify-between items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold text-brand-dark dark:text-white">Catálogo & Estoque</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400">Gerencie produtos e insumos via Firebase.</p>
        </div>
        <button onClick={() => openModal()} className="bg-brand-primary hover:bg-brand-accent text-white px-4 py-2 rounded-lg flex items-center font-bold shadow-lg transition">
          <Plus size={20} className="mr-2" /> Novo Item
        </button>
      </div>

      {/* TABS DE NAVEGAÇÃO */}
      <div className="flex gap-2 overflow-x-auto pb-2">
        {tabs.map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`flex items-center gap-2 px-6 py-3 rounded-xl font-bold transition-all whitespace-nowrap border-2
              ${activeTab === tab.id 
                ? 'border-brand-primary bg-white dark:bg-[#151226] text-brand-primary dark:text-brand-gold shadow-md' 
                : 'border-transparent bg-gray-100 dark:bg-surface-dark text-gray-500 dark:text-gray-400 hover:bg-gray-200 dark:hover:bg-white/5'}`}
          >
            <tab.icon size={18} /> {tab.label}
          </button>
        ))}
      </div>

      {/* BARRA DE BUSCA */}
      <div className="relative">
        <Search className="absolute left-3 top-3 text-gray-400" size={20} />
        <input 
          className="w-full pl-10 pr-4 py-3 border border-gray-200 dark:border-brand-primary/30 rounded-xl bg-white dark:bg-surface-dark text-gray-800 dark:text-white outline-none focus:ring-2 focus:ring-brand-primary transition-colors"
          placeholder={`Buscar em ${tabs.find(t => t.id === activeTab)?.label}...`}
          value={searchTerm}
          onChange={e => setSearchTerm(e.target.value)}
        />
      </div>

      {/* TABELA DE ITENS */}
      <div className="bg-white dark:bg-surface-dark rounded-xl shadow-sm border border-gray-100 dark:border-brand-primary/20 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead className="bg-gray-50 dark:bg-[#151226] text-gray-500 dark:text-gray-400 text-xs uppercase font-bold border-b border-gray-200 dark:border-brand-primary/20">
              <tr>
                <th className="p-4">Item</th>
                <th className="p-4">Categoria</th>
                {activeTab !== 'ingredient' && <th className="p-4">Preço</th>}
                <th className="p-4 text-center">Estoque</th>
                <th className="p-4 text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-brand-primary/10">
              {filteredItems.map(item => (
                <tr key={item.id} className="hover:bg-gray-50 dark:hover:bg-white/5 transition-colors group">
                  <td className="p-4">
                    <div className="font-bold text-brand-dark dark:text-white">{item.name}</div>
                    {item.type === 'addon_common' && <span className="text-[10px] bg-green-100 text-green-700 px-2 py-0.5 rounded-full font-bold">Grátis</span>}
                    {item.type === 'addon_special' && <span className="text-[10px] bg-purple-100 text-purple-700 px-2 py-0.5 rounded-full font-bold">Pago</span>}
                  </td>
                  
                  <td className="p-4 text-sm text-gray-500 dark:text-gray-400">{item.category}</td>
                  
                  {activeTab !== 'ingredient' && (
                    <td className="p-4 font-bold text-green-600 dark:text-green-400">
                      {item.price > 0 ? `R$ ${item.price.toFixed(2)}` : 'Grátis'}
                    </td>
                  )}
                  
                  <td className="p-4">
                    <div className="flex items-center justify-center gap-3">
                      <button onClick={() => adjustStock(item.id, -1)} className="opacity-0 group-hover:opacity-100 transition p-1 bg-gray-100 dark:bg-white/10 rounded hover:text-red-500"><ChevronDown size={14}/></button>
                      
                      <div className={`flex flex-col items-center w-16 ${item.stock <= item.minStock ? 'text-red-500 font-bold' : 'text-gray-700 dark:text-white'}`}>
                        <span className="text-sm">{item.stock} <span className="text-[10px]">{item.unit}</span></span>
                      </div>

                      <button onClick={() => adjustStock(item.id, 1)} className="opacity-0 group-hover:opacity-100 transition p-1 bg-gray-100 dark:bg-white/10 rounded hover:text-green-500"><ChevronUp size={14}/></button>
                    </div>
                  </td>

                  <td className="p-4 text-right">
                    <div className="flex justify-end gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                      <button onClick={() => openModal(item)} className="p-2 text-blue-500 hover:bg-blue-50 dark:hover:bg-blue-900/20 rounded"><Edit2 size={16}/></button>
                      <button 
                        onClick={() => { if(confirm("Excluir item?")) deleteItem(item.id); }} 
                        className="p-2 text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 rounded"
                      >
                        <Trash2 size={16}/>
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {filteredItems.length === 0 && <div className="p-8 text-center text-gray-400">Nenhum item encontrado.</div>}
      </div>

      {/* --- MODAL --- */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in">
          <div className="bg-white dark:bg-surface-dark w-full max-w-2xl rounded-xl shadow-2xl p-6 border border-gray-100 dark:border-brand-primary/20">
            <div className="flex justify-between items-center mb-6">
              <h3 className="text-xl font-bold text-brand-dark dark:text-white">
                {editingItem ? 'Editar Item' : 'Novo Cadastro'}
              </h3>
              <button onClick={() => setIsModalOpen(false)}><X className="text-gray-400 hover:text-red-500"/></button>
            </div>

            <form onSubmit={handleSave} className="space-y-4">
              
              {!editingItem && (
                <div className="grid grid-cols-3 gap-2 mb-4">
                  <button type="button" onClick={() => setFormData({...formData, type: 'product'})} className={`p-3 rounded-lg border text-sm font-bold ${formData.type === 'product' ? 'bg-purple-100 border-purple-500 text-purple-700' : 'border-gray-200 text-gray-500'}`}>Produto</button>
                  <button type="button" onClick={() => setFormData({...formData, type: 'addon'})} className={`p-3 rounded-lg border text-sm font-bold ${formData.type === 'addon' ? 'bg-orange-100 border-orange-500 text-orange-700' : 'border-gray-200 text-gray-500'}`}>Complemento</button>
                  <button type="button" onClick={() => setFormData({...formData, type: 'ingredient'})} className={`p-3 rounded-lg border text-sm font-bold ${formData.type === 'ingredient' ? 'bg-blue-100 border-blue-500 text-blue-700' : 'border-gray-200 text-gray-500'}`}>Insumo</button>
                </div>
              )}

              <div className="grid grid-cols-2 gap-4">
                <div className="col-span-2">
                  <label className="text-xs font-bold text-gray-500 mb-1">Nome do Item</label>
                  <input required className="w-full p-3 border rounded-lg bg-gray-50 dark:bg-[#151226] dark:text-white outline-none focus:ring-2 focus:ring-brand-primary"
                    value={formData.name} onChange={e => setFormData({...formData, name: e.target.value})} />
                </div>

                <div>
                  <label className="text-xs font-bold text-gray-500 mb-1">Categoria</label>
                  <input list="categories" className="w-full p-3 border rounded-lg bg-gray-50 dark:bg-[#151226] dark:text-white outline-none focus:ring-2 focus:ring-brand-primary"
                    value={formData.category} onChange={e => setFormData({...formData, category: e.target.value})} />
                  <datalist id="categories">
                    <option value="Açaí"/><option value="Cremes"/><option value="Fruta"/><option value="Secos"/><option value="Embalagem"/>
                  </datalist>
                </div>

                {formData.type === 'addon' && (
                  <div>
                    <label className="text-xs font-bold text-gray-500 mb-1">Tipo</label>
                    <select className="w-full p-3 border rounded-lg bg-gray-50 dark:bg-[#151226] dark:text-white outline-none"
                      value={formData.addonSubType} onChange={e => setFormData({...formData, addonSubType: e.target.value})}>
                      <option value="common">Comum (Grátis)</option>
                      <option value="special">Especial (Pago)</option>
                    </select>
                  </div>
                )}

                {(formData.type === 'product' || (formData.type === 'addon' && formData.addonSubType === 'special')) && (
                  <div>
                    <label className="text-xs font-bold text-gray-500 mb-1">Preço (R$)</label>
                    <input type="number" step="0.01" className="w-full p-3 border rounded-lg bg-gray-50 dark:bg-[#151226] dark:text-white outline-none"
                      value={formData.price} onChange={e => setFormData({...formData, price: e.target.value})} />
                  </div>
                )}

                <div>
                  <label className="text-xs font-bold text-gray-500 mb-1">Estoque Atual</label>
                  <div className="flex gap-2">
                    <input type="number" className="flex-1 p-3 border rounded-lg bg-gray-50 dark:bg-[#151226] dark:text-white outline-none"
                      value={formData.stock} onChange={e => setFormData({...formData, stock: e.target.value})} />
                    <select className="w-20 p-3 border rounded-lg bg-gray-50 dark:bg-[#151226] dark:text-white outline-none"
                      value={formData.unit} onChange={e => setFormData({...formData, unit: e.target.value})}>
                      <option value="un">un</option><option value="kg">kg</option><option value="lt">lt</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="text-xs font-bold text-gray-500 mb-1">Mínimo</label>
                  <input type="number" className="w-full p-3 border rounded-lg bg-gray-50 dark:bg-[#151226] dark:text-white outline-none"
                    value={formData.minStock} onChange={e => setFormData({...formData, minStock: e.target.value})} />
                </div>

                {formData.type === 'product' && (
                  <div className="col-span-2 flex items-center gap-3 p-3 bg-gray-50 dark:bg-[#151226] rounded-lg cursor-pointer"
                       onClick={() => setFormData(p => ({...p, customizable: !p.customizable}))}>
                    <div className={`w-5 h-5 border rounded flex items-center justify-center ${formData.customizable ? 'bg-brand-primary border-brand-primary' : 'bg-white'}`}>
                      {formData.customizable && <CheckCircle size={14} className="text-white"/>}
                    </div>
                    <span className="text-sm font-medium dark:text-white">Permite personalização? (Modal de adicionais)</span>
                  </div>
                )}
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-gray-100 dark:border-white/10">
                <button type="button" onClick={() => setIsModalOpen(false)} className="px-6 py-2 text-gray-500 hover:bg-gray-100 rounded-lg">Cancelar</button>
                <button type="submit" disabled={saving} className="px-8 py-2 bg-brand-primary text-white font-bold rounded-lg hover:bg-brand-accent shadow-lg disabled:opacity-50">
                  {saving ? 'Salvando...' : 'Salvar'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}