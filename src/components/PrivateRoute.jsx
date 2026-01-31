import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Loader2 } from 'lucide-react';

export default function PrivateRoute({ children }) {
  const { user, loading } = useAuth();

  // 1. Enquanto o Firebase verifica o login, mostre um carregando
  if (loading) {
    return (
      <div className="h-screen flex items-center justify-center bg-gray-100 dark:bg-gray-900">
        <Loader2 className="animate-spin text-purple-600" size={48} />
      </div>
    );
  }

  // 2. Se terminou de carregar e não tem usuário, manda pro login
  if (!user) {
    return <Navigate to="/" />;
  }

  // 3. Se tem usuário, libera o acesso
  return children;
}