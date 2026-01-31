import { useState } from 'react';
import { useAuth } from '../context/AuthContext';

export default function FirstSetup() {
  const { registerUser } = useAuth();
  const [status, setStatus] = useState('');

  const handleCreateMaster = async () => {
    setStatus('Criando...');
    
    // DADOS DO SEU MASTER
    const email = "admin@acai.com";
    const password = "admin123456"; // Firebase exige min 6 caracteres
    const name = "Master Chefe";
    const role = "master";

    const res = await registerUser(email, password, name, role);
    
    if (res.success) {
      setStatus('SUCESSO! Master criado. Agora remova este componente.');
    } else {
      setStatus('Erro: ' + res.message);
    }
  };

  return (
    <div className="fixed bottom-4 right-4 bg-yellow-200 p-4 rounded shadow-lg z-50 text-black">
      <h3 className="font-bold">Setup Inicial</h3>
      <p className="text-xs mb-2">Use isso 1x para criar o Master</p>
      <button onClick={handleCreateMaster} className="bg-black text-white px-3 py-1 rounded">
        Criar Master
      </button>
      <p className="mt-2 font-bold">{status}</p>
    </div>
  );
}