import { useState } from 'react';
import { useProducts } from '../../context/ProductContext'; // A ponte para o CatalogContext
import { 
  Plus, Trash2, Edit2, Tag, CheckCircle, XCircle, Search, 
  Coffee, IceCream, Star, Box, ChevronRight, Save, X, Loader2
} from 'lucide-react';

export default function MenuManagement() {
  const { products, addProduct, updateProduct, deleteProduct, toggleAvailability } = useProducts();
  
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null); 
  const [searchTerm, setSearchTerm] = useState('');
  const [saving, setSaving] = useState(false); // Estado de loading

  // Estado do Formulário
  const [formData, setFormData] = useState({ 
    name: '', 
    category: 'Açaí', 
    price: '', 
    customizable: true 
  });

  // Categorias sincronizadas com o PDV
  const categories = [
    { id: 'Açaí', label: 'Açaí Tradicional', icon: Coffee },
    { id: 'Cremes', label: 'Cremes Especiais', icon: IceCream },
    { id: 'Especiais', label: 'Taças / Combos', icon: Star },
    { id: 'Bebida', label: 'Bebidas', icon: Box },
    { id: 'Outros', label: 'Outros', icon: Tag },
  ];

  // --- AÇÕES ---

  const handleEdit = (product) => {
    setFormData({
      name: product.name,
      category: product.category,
      price: product.price,
      customizable: product.customizable
    });
    setEditingId(product.id);
    setShowForm(true);
  };

  const handleCancel = () => {
    setShowForm(false);
    setEditingId(null);
    setFormData({ name: '', category: 'Açaí', price: '', customizable: true });
  };

  const handleSubmit = async (e) => { // <--- ASYNC AQUI
    e.preventDefault();
    setSaving(true); // Bloqueia botão

    try {
      const payload = { 
        ...formData, 
        price: parseFloat(formData.price),
        available: true 
      };

      if (editingId) {
        await updateProduct(editingId, payload); // <--- AWAIT
      } else {
        await addProduct(payload); // <--- AWAIT
      }
      handleCancel();
    } catch (error) {
      console.error("Erro ao salvar:", error);
      alert("Erro ao salvar produto. Verifique sua conexão.");
    } finally {
      setSaving(false); // Libera
    }
  };

  const handleDelete = async (id) => {
    if (confirm("Tem certeza que deseja excluir este produto?")) {
      try {
        await deleteProduct(id);
      } catch (error) {
        alert("Erro ao excluir.");
      }
    }
  };

  const handleToggle = async (id) => {
    try {
      await toggleAvailability(id);
    } catch (error) {
      console.error("Erro ao alterar status:", error);
    }
  };

  return (
    <div className="space-y-6 pb-20">
      
      {/* HEADER & BUSCA */}
      <div className="flex flex-col md:flex-row justify-between items-center gap-4 bg-white dark:bg-surface-dark p-4 rounded-xl shadow-sm border border-gray-100 dark:border-brand-primary/20 transition-colors">
        <div>
          <h1 className="text-2xl font-bold text-brand-dark dark:text-white">Cardápio Digital</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400">Gerencie os produtos do PDV</p>
        </div>

        <div className="flex gap-3 w-full md:w-auto">
          <div className="relative flex-1 md:w-64">
            <Search className="absolute left-3 top-2.5 text-gray-400" size={20} />
            <input 
              className="w-full pl-10 pr-4 py-2 border border-gray-200 dark:border-brand-primary/30 rounded-lg bg-gray-50 dark:bg-[#151226] text-gray-800 dark:text-white outline-none focus:ring-2 focus:ring-brand-primary transition-colors"
              placeholder="Buscar produto..."
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
            />
          </div>
          {!showForm && (
            <button 
              onClick={() => { setEditingId(null); setShowForm(true); }}
              className="bg-brand-primary hover:bg-brand-accent text-white px-4 py-2 rounded-lg flex items-center justify-center font-bold shadow-lg shadow-brand-primary/30 transition-all whitespace-nowrap"
            >
              <Plus size={20} className="mr-2" /> Novo Item
            </button>
          )}
        </div>
      </div>

      {/* FORMULÁRIO (Card Expansível) */}
      {showForm && (
        <div className="bg-white dark:bg-surface-dark p-6 rounded-xl shadow-lg border-2 border-brand-primary/20 animate-in fade-in slide-in-from-top-4 relative">
          <button onClick={handleCancel} className="absolute top-4 right-4 text-gray-400 hover:text-red-500"><X size={24}/></button>
          
          <h3 className="font-bold text-lg mb-6 text-brand-dark dark:text-brand-gold flex items-center gap-2">
            {editingId ? <Edit2 size={20}/> : <Plus size={20}/>}
            {editingId ? 'Editar Produto' : 'Cadastrar Novo Produto'}
          </h3>
          
          <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-6">
            
            {/* Nome */}
            <div className="md:col-span-2">
              <label className="block text-xs font-bold text-gray-500 dark:text-gray-400 mb-1 uppercase">Nome do Item</label>
              <input required className="w-full p-3 border border-gray-200 dark:border-brand-primary/30 rounded-lg focus:ring-2 focus:ring-brand-primary bg-gray-50 dark:bg-[#151226] dark:text-white outline-none text-lg font-medium"
                placeholder="Ex: Açaí 500ml, Creme de Cupuaçu..." value={formData.name} onChange={e => setFormData({...formData, name: e.target.value})} autoFocus />
            </div>

            {/* Categoria */}
            <div>
              <label className="block text-xs font-bold text-gray-500 dark:text-gray-400 mb-1 uppercase">Categoria</label>
              <div className="relative">
                <select className="w-full p-3 border border-gray-200 dark:border-brand-primary/30 rounded-lg focus:ring-2 focus:ring-brand-primary bg-gray-50 dark:bg-[#151226] dark:text-white outline-none appearance-none"
                  value={formData.category} onChange={e => setFormData({...formData, category: e.target.value})}>
                  {categories.map(c => <option key={c.id} value={c.id}>{c.label}</option>)}
                </select>
                <ChevronRight className="absolute right-3 top-3.5 text-gray-400 rotate-90" size={16} />
              </div>
            </div>

            {/* Preço */}
            <div>
              <label className="block text-xs font-bold text-gray-500 dark:text-gray-400 mb-1 uppercase">Preço Base (R$)</label>
              <input type="number" step="0.01" required className="w-full p-3 border border-gray-200 dark:border-brand-primary/30 rounded-lg focus:ring-2 focus:ring-brand-primary bg-gray-50 dark:bg-[#151226] dark:text-white outline-none font-bold"
                placeholder="0.00" value={formData.price} onChange={e => setFormData({...formData, price: e.target.value})} />
            </div>

            {/* Checkbox Personalizável */}
            <div className="md:col-span-2 bg-gray-50 dark:bg-[#151226] p-4 rounded-lg border border-gray-100 dark:border-brand-primary/10 flex items-center gap-3 cursor-pointer"
                 onClick={() => setFormData(prev => ({...prev, customizable: !prev.customizable}))}>
              <div className={`w-6 h-6 rounded border flex items-center justify-center transition-colors ${formData.customizable ? 'bg-brand-primary border-brand-primary' : 'bg-white dark:bg-black/20 border-gray-300'}`}>
                {formData.customizable && <CheckCircle size={16} className="text-white" />}
              </div>
              <div>
                <span className="font-bold text-brand-dark dark:text-white text-sm">Permitir Adicionais/Personalização?</span>
                <p className="text-xs text-gray-500">Se marcado, abrirá o modal para escolher complementos no PDV.</p>
              </div>
            </div>

            {/* Botões */}
            <div className="md:col-span-2 flex justify-end gap-3 pt-2">
              <button type="button" onClick={handleCancel} className="px-6 py-3 text-gray-500 hover:bg-gray-100 dark:text-gray-400 dark:hover:bg-white/5 rounded-lg transition font-medium">Cancelar</button>
              <button 
                type="submit" 
                disabled={saving}
                className="px-8 py-3 bg-brand-primary text-white font-bold rounded-lg hover:bg-brand-accent transition shadow-lg flex items-center gap-2 disabled:opacity-70 disabled:cursor-not-allowed"
              >
                {saving ? <Loader2 className="animate-spin" size={20}/> : <Save size={20} />} 
                {saving ? 'Salvando...' : (editingId ? 'Salvar Alterações' : 'Cadastrar Item')}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* LISTAGEM DE PRODUTOS */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {products.filter(p => p.name.toLowerCase().includes(searchTerm.toLowerCase())).map(product => (
          <div key={product.id} className="bg-white dark:bg-surface-dark p-4 rounded-xl shadow-sm border border-gray-100 dark:border-brand-primary/20 flex flex-col justify-between group hover:border-brand-primary/50 transition-all">
            
            <div className="flex justify-between items-start mb-2">
              <span className={`text-[10px] uppercase font-bold px-2 py-1 rounded border 
                ${product.category === 'Açaí' ? 'bg-purple-100 text-purple-700 border-purple-200' : 
                  product.category === 'Bebida' ? 'bg-blue-100 text-blue-700 border-blue-200' : 'bg-gray-100 text-gray-700 border-gray-200'}`}>
                {product.category}
              </span>
              <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                <button onClick={() => handleEdit(product)} className="p-2 text-gray-400 hover:text-brand-primary dark:hover:text-brand-gold hover:bg-gray-100 dark:hover:bg-white/5 rounded-lg transition">
                  <Edit2 size={16} />
                </button>
                <button onClick={() => handleDelete(product.id)} className="p-2 text-gray-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition">
                  <Trash2 size={16} />
                </button>
              </div>
            </div>

            <h3 className="text-lg font-bold text-brand-dark dark:text-white mb-1">{product.name}</h3>
            
            <div className="flex items-center gap-2 mb-4">
              {product.customizable ? (
                <span className="text-xs flex items-center gap-1 text-green-600 dark:text-green-400 bg-green-50 dark:bg-green-900/20 px-2 py-0.5 rounded"><Star size={10}/> Personalizável</span>
              ) : (
                <span className="text-xs flex items-center gap-1 text-gray-500 bg-gray-100 dark:bg-white/5 px-2 py-0.5 rounded"><Tag size={10}/> Venda Direta</span>
              )}
            </div>

            <div className="flex items-center justify-between border-t border-gray-100 dark:border-white/5 pt-3 mt-auto">
              <span className="text-xl font-bold text-brand-dark dark:text-brand-gold">R$ {Number(product.price).toFixed(2)}</span>
              
              <button 
                onClick={() => handleToggle(product.id)}
                className={`flex items-center gap-1 text-xs font-bold px-3 py-1.5 rounded-full transition-colors border
                  ${product.available 
                    ? 'bg-green-100 border-green-200 text-green-700 dark:bg-green-900/20 dark:border-green-800 dark:text-green-400' 
                    : 'bg-red-100 border-red-200 text-red-700 dark:bg-red-900/20 dark:border-red-800 dark:text-red-400'}`}
              >
                {product.available ? <CheckCircle size={14}/> : <XCircle size={14}/>}
                {product.available ? 'Disponível' : 'Esgotado'}
              </button>
            </div>

          </div>
        ))}
      </div>

      {products.length === 0 && (
        <div className="text-center py-20 text-gray-400 dark:text-gray-600">
          <Tag size={64} className="mx-auto mb-4 opacity-20" />
          <p className="text-lg">Nenhum produto cadastrado.</p>
        </div>
      )}

    </div>
  );
}