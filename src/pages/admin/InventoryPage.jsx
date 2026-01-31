import { useState } from 'react';
import { useCatalog } from '../../context/CatalogContext'; // Mudança para o contexto unificado
import { 
  Plus, Search, AlertTriangle, Package, Trash2, Edit2, 
  XCircle, ChevronUp, ChevronDown 
} from 'lucide-react';

export default function InventoryPage() {
  // Agora usamos 'stock' em vez de 'quantity' e 'minStock' em vez de 'minQuantity'
  const { items, addItem, updateItem, deleteItem, adjustStock } = useCatalog();
  
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  
  // Estado adaptado para o novo schema do banco
  const [formData, setFormData] = useState({ 
    name: '', category: 'Insumo', stock: '', minStock: '', unit: 'un' 
  });

  // Categorias para o Select
  const categories = ['Insumo', 'Embalagem', 'Fruta', 'Bebida', 'Limpeza', 'Outros'];

  // --- STATS (Baseado em stock) ---
  const lowStockCount = items.filter(i => (i.stock || 0) > 0 && (i.stock || 0) <= (i.minStock || 0)).length;
  const outOfStockCount = items.filter(i => (i.stock || 0) === 0).length;

  const openModal = (item = null) => {
    setEditingItem(item);
    if (item) {
      setFormData({
        name: item.name,
        category: item.category,
        stock: item.stock,
        minStock: item.minStock,
        unit: item.unit
      });
    } else {
      setFormData({ name: '', category: 'Insumo', stock: '', minStock: '', unit: 'un' });
    }
    setIsModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    
    const payload = { 
      ...formData, 
      stock: Number(formData.stock), 
      minStock: Number(formData.minStock),
      // Se for criado aqui, assumimos que é um insumo interno (não aparece na venda)
      type: editingItem ? editingItem.type : 'ingredient' 
    };

    if (editingItem) {
      await updateItem(editingItem.id, payload);
    } else {
      await addItem(payload);
    }
    setIsModalOpen(false);
  };

  // Componente de Card Reutilizável com Tema
  const StatCard = ({ icon: Icon, title, value, colorClass, bgClass, iconBgClass }) => (
    <div className={`p-6 rounded-xl shadow-sm border border-gray-100 dark:border-brand-primary/20 flex items-center transition-colors duration-300 bg-white dark:bg-surface-dark ${colorClass}`}>
      <div className={`p-3 rounded-full mr-4 ${iconBgClass}`}>
        <Icon size={24} />
      </div>
      <div>
        <p className="text-gray-500 dark:text-gray-400 text-sm font-medium">{title}</p>
        <h2 className="text-2xl font-bold text-gray-800 dark:text-white">{value}</h2>
      </div>
    </div>
  );

  return (
    <div className="space-y-6 pb-20 animate-in fade-in">
      
      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <StatCard 
          icon={Package} title="Total de Itens" value={items.length} 
          colorClass="" 
          iconBgClass="bg-purple-100 text-brand-primary dark:bg-brand-primary/20 dark:text-brand-gold" 
        />
        <StatCard 
          icon={AlertTriangle} title="Estoque Baixo" value={lowStockCount} 
          colorClass="border-l-4 border-l-yellow-400" 
          iconBgClass="bg-yellow-50 text-yellow-600 dark:bg-yellow-900/30 dark:text-yellow-400" 
        />
        <StatCard 
          icon={XCircle} title="Esgotados" value={outOfStockCount} 
          colorClass="border-l-4 border-l-red-500" 
          iconBgClass="bg-red-50 text-red-600 dark:bg-red-900/30 dark:text-red-400" 
        />
      </div>

      {/* Barra de Ações */}
      <div className="flex flex-col md:flex-row justify-between gap-4 bg-white dark:bg-surface-dark p-4 rounded-xl shadow-sm border border-gray-100 dark:border-brand-primary/20 transition-colors">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-2.5 text-gray-400 dark:text-gray-500" size={20} />
          <input 
            className="w-full pl-10 pr-4 py-2 border border-gray-200 dark:border-brand-primary/30 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-primary bg-gray-50 dark:bg-[#151226] text-gray-800 dark:text-white placeholder-gray-400 transition-colors"
            placeholder="Buscar item no estoque..."
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
          />
        </div>
        <button 
          onClick={() => openModal()}
          className="bg-brand-primary hover:bg-brand-accent text-white px-6 py-2 rounded-lg transition-all flex items-center justify-center font-medium shadow-lg shadow-brand-primary/30"
        >
          <Plus size={20} className="mr-2" /> Novo Insumo
        </button>
      </div>

      {/* Tabela */}
      <div className="bg-white dark:bg-surface-dark rounded-xl shadow-sm overflow-hidden border border-gray-100 dark:border-brand-primary/20 transition-colors">
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead className="bg-gray-50 dark:bg-[#151226] text-brand-dark dark:text-brand-gold border-b border-gray-200 dark:border-brand-primary/20">
              <tr>
                <th className="p-4 font-semibold">Item</th>
                <th className="p-4 font-semibold">Categoria</th>
                <th className="p-4 font-semibold text-center">Qtd Atual</th>
                <th className="p-4 font-semibold text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-brand-primary/10">
              {items
                .filter(i => i.name?.toLowerCase().includes(searchTerm.toLowerCase()))
                .map(item => (
                <tr key={item.id} className="hover:bg-gray-50 dark:hover:bg-brand-primary/5 transition-colors">
                  <td className="p-4 font-medium text-gray-800 dark:text-gray-100">
                    {item.name}
                    {item.type === 'ingredient' && <span className="ml-2 text-[10px] bg-blue-100 text-blue-800 px-2 py-0.5 rounded-full">Insumo</span>}
                  </td>
                  <td className="p-4 text-gray-500 dark:text-gray-400 text-sm">{item.category}</td>
                  
                  <td className="p-4">
                    <div className="flex items-center justify-center gap-3">
                      <button onClick={() => adjustStock(item.id, -1)} className="p-1 hover:bg-red-100 dark:hover:bg-red-900/30 text-red-500 rounded transition"><ChevronDown size={16} /></button>
                      <span className={`font-bold w-16 text-center ${item.stock <= item.minStock ? 'text-red-500' : 'text-gray-800 dark:text-white'}`}>
                        {item.stock} <span className="text-xs font-normal text-gray-400">{item.unit}</span>
                      </span>
                      <button onClick={() => adjustStock(item.id, 1)} className="p-1 hover:bg-green-100 dark:hover:bg-green-900/30 text-green-600 dark:text-green-400 rounded transition"><ChevronUp size={16} /></button>
                    </div>
                  </td>

                  <td className="p-4 text-right flex justify-end gap-2">
                    <button onClick={() => openModal(item)} className="text-gray-400 hover:text-brand-primary dark:hover:text-brand-gold p-2 hover:bg-purple-50 dark:hover:bg-brand-primary/20 rounded transition">
                      <Edit2 size={18} />
                    </button>
                    <button 
                      onClick={() => { if(confirm('Excluir este item?')) deleteItem(item.id) }} 
                      className="text-gray-400 hover:text-red-500 p-2 hover:bg-red-50 dark:hover:bg-red-900/20 rounded transition"
                    >
                      <Trash2 size={18} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {items.length === 0 && <div className="p-8 text-center text-gray-400 dark:text-gray-500">Nenhum item encontrado.</div>}
      </div>

      {/* MODAL */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in duration-200">
          <div className="bg-white dark:bg-surface-dark rounded-2xl shadow-2xl w-full max-w-lg border border-gray-100 dark:border-brand-primary/30 transition-colors">
            <div className="p-6 border-b border-gray-100 dark:border-brand-primary/20 flex justify-between items-center">
              <h3 className="text-xl font-bold text-brand-dark dark:text-white">{editingItem ? 'Editar Estoque' : 'Novo Insumo'}</h3>
              <button onClick={() => setIsModalOpen(false)} className="text-gray-400 hover:text-red-500"><XCircle size={24} /></button>
            </div>
            
            <form onSubmit={handleSave} className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Nome do Item</label>
                <input required className="w-full p-2.5 border border-gray-200 dark:border-brand-primary/30 rounded-lg focus:ring-2 focus:ring-brand-primary bg-gray-50 dark:bg-[#151226] text-gray-900 dark:text-white outline-none transition-colors" 
                  value={formData.name} onChange={e => setFormData({...formData, name: e.target.value})} />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Categoria</label>
                  <select 
                    className="w-full p-2.5 border border-gray-200 dark:border-brand-primary/30 rounded-lg bg-gray-50 dark:bg-[#151226] text-gray-900 dark:text-white outline-none"
                    value={formData.category} 
                    onChange={e => setFormData({...formData, category: e.target.value})}
                  >
                    {categories.map(c => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Unidade</label>
                  <select 
                    className="w-full p-2.5 border border-gray-200 dark:border-brand-primary/30 rounded-lg bg-gray-50 dark:bg-[#151226] text-gray-900 dark:text-white outline-none"
                    value={formData.unit} 
                    onChange={e => setFormData({...formData, unit: e.target.value})}
                  >
                    <option value="un">Unidade (un)</option>
                    <option value="kg">Quilos (kg)</option>
                    <option value="lt">Litros (lt)</option>
                    <option value="cx">Caixa (cx)</option>
                    <option value="dz">Dúzia (dz)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Qtd. Atual</label>
                  <input type="number" required className="w-full p-2.5 border border-gray-200 dark:border-brand-primary/30 rounded-lg bg-gray-50 dark:bg-[#151226] text-gray-900 dark:text-white outline-none transition-colors" 
                    value={formData.stock} onChange={e => setFormData({...formData, stock: e.target.value})} />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Mínimo</label>
                  <input type="number" required className="w-full p-2.5 border border-gray-200 dark:border-brand-primary/30 border-l-4 border-l-yellow-400 rounded-lg bg-gray-50 dark:bg-[#151226] text-gray-900 dark:text-white outline-none transition-colors" 
                    value={formData.minStock} onChange={e => setFormData({...formData, minStock: e.target.value})} />
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-4">
                <button type="button" onClick={() => setIsModalOpen(false)} className="px-4 py-2 text-gray-500 hover:bg-gray-100 dark:text-gray-400 dark:hover:bg-white/5 rounded-lg transition">Cancelar</button>
                <button type="submit" className="px-6 py-2 bg-brand-primary hover:bg-brand-accent text-white font-bold rounded-lg shadow-lg transition">Salvar</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}