import { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useNavigate } from 'react-router-dom';
import { ChefHat, Lock, Mail, Loader2 } from 'lucide-react';
import FirstSetup from '../utils/FirstSetup'; // <--- Mantenha isso até criar o Master

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [isLoggingIn, setIsLoggingIn] = useState(false); // Estado de loading local
  
  const { login } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setIsLoggingIn(true);

    // O login agora é uma promessa (Firebase)
    const res = await login(email, password);
    
    if (res.success) {
      // --- LÓGICA DE REDIRECIONAMENTO ---
      // Verifica o cargo salvo no Firestore
      if (res.user.role === 'garcom') {
        navigate('/garcom'); 
      } else if (res.user.role === 'entregador') {
        navigate('/entregador-app'); // Rota definida no App.jsx
      } else {
        navigate('/dashboard'); // Master/Atendente
      }
    } else {
      setError(res.message);
      setIsLoggingIn(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-900 px-4 relative">
      
      
      
      <div className="bg-white p-8 rounded-2xl shadow-2xl w-full max-w-md animate-in fade-in zoom-in duration-300 relative z-10">
        <div className="flex flex-col items-center mb-8">
          <div className="bg-purple-100 p-4 rounded-full mb-3">
            <ChefHat size={40} className="text-purple-600" />
          </div>
          <h1 className="text-2xl font-bold text-gray-800">Vale do Açaí</h1>
          <p className="text-gray-500 text-sm">Faça login para continuar</p>
        </div>

        {error && (
          <div className="bg-red-50 text-red-500 p-3 rounded-lg text-sm mb-4 text-center border border-red-100 font-medium">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="relative">
            <Mail className="absolute left-3 top-3 text-gray-400" size={20} />
            <input 
              type="email" 
              className="w-full pl-10 pr-4 py-3 border rounded-xl outline-none focus:ring-2 focus:ring-purple-500 transition text-gray-700"
              placeholder="Email de acesso"
              value={email}
              onChange={e => setEmail(e.target.value)}
              disabled={isLoggingIn}
            />
          </div>
          
          <div className="relative">
            <Lock className="absolute left-3 top-3 text-gray-400" size={20} />
            <input 
              type="password" 
              className="w-full pl-10 pr-4 py-3 border rounded-xl outline-none focus:ring-2 focus:ring-purple-500 transition text-gray-700"
              placeholder="Sua senha"
              value={password}
              onChange={e => setPassword(e.target.value)}
              disabled={isLoggingIn}
            />
          </div>

          <button 
            disabled={isLoggingIn}
            className="w-full bg-purple-600 hover:bg-purple-700 text-white font-bold py-3 rounded-xl shadow-lg transition transform active:scale-95 flex justify-center items-center gap-2 disabled:opacity-70 disabled:cursor-not-allowed"
          >
            {isLoggingIn ? <Loader2 className="animate-spin" /> : 'ENTRAR'}
          </button>
        </form>
        
        <div className="mt-6 text-center">
          <p className="text-xs text-gray-400">Sistema de Gestão &copy; 2026</p>
        </div>
      </div>
    </div>
  );
}