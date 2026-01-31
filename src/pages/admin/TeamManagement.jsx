import { useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { UserPlus, Trash2, Shield, User, Truck, Coffee, Edit2, X, Loader2, CheckCircle, AlertCircle } from 'lucide-react';

export default function TeamManagement() {
  // CORREÇÃO AQUI: Adicionado valor padrão = [] para usersList para evitar o erro de 'undefined'
  const { usersList = [], registerUser, removeUser, updateUser, user: currentUser } = useAuth();
  
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null); 
  const [loading, setLoading] = useState(false);
  const [notification, setNotification] = useState(null);
  
  const [formData, setFormData] = useState({ name: '', email: '', password: '', role: 'atendente' });

  const roles = [
    { value: 'atendente', label: 'Atendente', icon: User },
    { value: 'garcom', label: 'Garçom', icon: Coffee },
    { value: 'entregador', label: 'Entregador', icon: Truck },
    { value: 'master', label: 'Gerente', icon: Shield },
  ];

  // --- Helpers ---
  const showToast = (message, type = 'success') => {
    setNotification({ message, type });
    setTimeout(() => setNotification(null), 3000);
  };

  const handleEditClick = (userToEdit) => {
    setFormData({
      name: userToEdit.name,
      email: userToEdit.email,
      password: '', // Não preenchemos a senha por segurança
      role: userToEdit.role
    });
    setEditingId(userToEdit.id);
    setShowForm(true);
  };

  const handleCloseForm = () => {
    setShowForm(false);
    setEditingId(null);
    setFormData({ name: '', email: '', password: '', role: 'atendente' });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    
    let res;
    // Se tiver ID editando, usa updateUser, senão cria novo
    if (editingId) {
      res = await updateUser(editingId, formData);
    } else {
      res = await registerUser(formData);
    }

    setLoading(false);

    if (res.success) {
      showToast(editingId ? 'Usuário atualizado!' : 'Usuário criado com sucesso!');
      handleCloseForm();
    } else {
      showToast(res.message, 'error');
    }
  };

  const handleDelete = async (id) => {
    if (window.confirm("Tem certeza? O usuário perderá acesso ao sistema.")) {
      const res = await removeUser(id);
      if (res.success) showToast('Usuário removido.');
      else showToast('Erro ao remover.', 'error');
    }
  };

  const getRoleBadge = (role) => {
    switch(role) {
      case 'master': return 'bg-purple-600 text-white shadow-purple-500/50';
      case 'entregador': return 'bg-green-100 dark:bg-green-900/30 text-green-800 dark:text-green-400 border-green-200 dark:border-green-800';
      default: return 'bg-blue-100 dark:bg-blue-900/30 text-blue-800 dark:text-blue-400 border-blue-200 dark:border-blue-800';
    }
  };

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

      {/* Cabeçalho */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold text-brand-dark dark:text-white">Equipe</h1>
          <p className="text-gray-500 dark:text-gray-400">Gerencie os acessos ao sistema</p>
        </div>
        {!showForm && (
          <button 
            onClick={() => { setEditingId(null); setShowForm(true); }} 
            className="bg-brand-primary hover:bg-brand-accent text-white px-4 py-2 rounded-lg flex items-center shadow-lg transition active:scale-95"
          >
            <UserPlus size={20} className="mr-2" /> Novo Membro
          </button>
        )}
      </div>

      {/* Formulário (Create/Edit) */}
      {showForm && (
        <div className="bg-white dark:bg-surface-dark p-6 rounded-xl shadow-lg border border-gray-100 dark:border-brand-primary/20 animate-in fade-in slide-in-from-top-4 relative">
          
          <div className="flex justify-between items-center mb-4">
            <h3 className="font-bold text-lg text-brand-dark dark:text-brand-gold">
              {editingId ? 'Editar Membro' : 'Novo Cadastro'}
            </h3>
            <button onClick={handleCloseForm} className="text-gray-400 hover:text-red-500 transition">
              <X size={24} />
            </button>
          </div>

          <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-gray-500 dark:text-gray-400 mb-1">Nome Completo</label>
              <input required className="w-full p-2 border border-gray-200 dark:border-brand-primary/30 rounded-lg bg-gray-50 dark:bg-[#151226] dark:text-white outline-none focus:ring-2 focus:ring-brand-primary"
                value={formData.name} onChange={e => setFormData({...formData, name: e.target.value})} />
            </div>
            
            <div>
              <label className="block text-xs font-bold text-gray-500 dark:text-gray-400 mb-1">Função</label>
              <select className="w-full p-2 border border-gray-200 dark:border-brand-primary/30 rounded-lg bg-gray-50 dark:bg-[#151226] dark:text-white outline-none"
                value={formData.role} onChange={e => setFormData({...formData, role: e.target.value})}>
                {roles.map(r => <option key={r.value} value={r.value}>{r.label}</option>)}
              </select>
            </div>
            
            <div>
              <label className="block text-xs font-bold text-gray-500 dark:text-gray-400 mb-1">E-mail de Acesso</label>
              <input type="email" required disabled={!!editingId} className="w-full p-2 border border-gray-200 dark:border-brand-primary/30 rounded-lg bg-gray-50 dark:bg-[#151226] dark:text-white outline-none focus:ring-2 focus:ring-brand-primary disabled:opacity-50"
                value={formData.email} onChange={e => setFormData({...formData, email: e.target.value})} />
            </div>
            
            {!editingId && (
              <div>
                <label className="block text-xs font-bold text-gray-500 dark:text-gray-400 mb-1">Senha</label>
                <input type="text" required className="w-full p-2 border border-gray-200 dark:border-brand-primary/30 rounded-lg bg-gray-50 dark:bg-[#151226] dark:text-white outline-none focus:ring-2 focus:ring-brand-primary"
                  value={formData.password} onChange={e => setFormData({...formData, password: e.target.value})} />
              </div>
            )}

            <div className="col-span-2 flex justify-end gap-2 mt-2">
              <button type="button" onClick={handleCloseForm} className="px-4 py-2 text-gray-500 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-white/5 rounded-lg">Cancelar</button>
              <button type="submit" disabled={loading} className="px-6 py-2 bg-brand-primary text-white font-bold rounded-lg hover:bg-brand-accent transition shadow-md flex items-center gap-2 disabled:opacity-70">
                {loading ? <Loader2 className="animate-spin" size={18}/> : (editingId ? 'Atualizar' : 'Cadastrar')}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Lista de Usuários */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {/* CORREÇÃO AQUI: Adicionado ? para proteção extra */}
        {usersList?.map(u => (
          <div key={u.id} className="bg-white dark:bg-surface-dark p-4 rounded-xl shadow-sm border border-gray-100 dark:border-brand-primary/20 flex items-center justify-between group hover:border-brand-primary/50 transition-all">
            <div className="flex items-center space-x-4">
              <div className={`w-12 h-12 rounded-full flex items-center justify-center text-lg font-bold shadow-inner ${u.role === 'master' ? 'bg-brand-dark text-brand-gold' : 'bg-gray-100 dark:bg-[#151226] text-gray-600 dark:text-gray-300'}`}>
                {u.name ? u.name.charAt(0).toUpperCase() : '?'}
              </div>
              <div>
                <h4 className="font-bold text-gray-800 dark:text-white">{u.name}</h4>
                <div className="flex flex-col gap-1">
                  <span className={`text-xs px-2 py-0.5 rounded border w-fit ${getRoleBadge(u.role)} capitalize`}>
                    {u.role}
                  </span>
                  <span className="text-[10px] text-gray-400">{u.email}</span>
                </div>
              </div>
            </div>
            
            {/* Ações */}
            <div className="flex flex-col gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
              <button 
                onClick={() => handleEditClick(u)} 
                className="text-gray-400 hover:text-brand-primary dark:hover:text-brand-gold p-1.5 rounded hover:bg-gray-100 dark:hover:bg-white/5 transition"
                title="Editar"
              >
                <Edit2 size={18} />
              </button>
              
              {/* Impede que o usuário delete a si mesmo */}
              {currentUser?.uid !== u.id && currentUser?.id !== u.id && (
                <button 
                  onClick={() => handleDelete(u.id)} 
                  className="text-gray-400 hover:text-red-500 p-1.5 rounded hover:bg-red-50 dark:hover:bg-red-900/20 transition"
                  title="Remover"
                >
                  <Trash2 size={18} />
                </button>
              )}
            </div>
          </div>
        ))}
        {usersList.length === 0 && <p className="text-gray-500 col-span-3 text-center py-10">Nenhum usuário encontrado (além de você).</p>}
      </div>
    </div>
  );
}