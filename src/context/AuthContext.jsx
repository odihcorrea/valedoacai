import { createContext, useContext, useState, useEffect } from 'react';
import { 
  signInWithEmailAndPassword, 
  signOut, 
  onAuthStateChanged,
  createUserWithEmailAndPassword,
  getAuth // Importante para criar a instancia secundária
} from 'firebase/auth';
import { initializeApp } from 'firebase/app'; // Importante
import { 
  doc, getDoc, setDoc, collection, onSnapshot, updateDoc, deleteDoc 
} from 'firebase/firestore';
import { auth, db, app } from '../services/firebase'; // Importe 'app' aqui também

const AuthContext = createContext();

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [usersList, setUsersList] = useState([]);

  // 1. Monitorar Sessão (Login Principal)
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      if (currentUser) {
        try {
          const userDoc = await getDoc(doc(db, "users", currentUser.uid));
          if (userDoc.exists()) {
            setUser({ ...currentUser, ...userDoc.data() });
          } else {
            setUser(currentUser);
          }
        } catch (error) {
          console.error("Erro ao buscar dados do usuário:", error);
          setUser(currentUser);
        }
      } else {
        setUser(null);
      }
      setLoading(false);
    });
    return () => unsubscribe();
  }, []);

  // 2. Monitorar Lista de Usuários
  useEffect(() => {
    const unsubscribe = onSnapshot(collection(db, "users"), (snapshot) => {
      const list = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      setUsersList(list);
    }, (error) => {
      setUsersList([]);
    });
    return () => unsubscribe();
  }, []);

  // --- AÇÕES ---

  const login = async (email, password) => {
    try {
      const userCredential = await signInWithEmailAndPassword(auth, email, password);
      const userDoc = await getDoc(doc(db, "users", userCredential.user.uid));
      const role = userDoc.exists() ? userDoc.data().role : 'atendente';
      return { success: true, user: { ...userCredential.user, role } };
    } catch (error) {
      return { success: false, message: 'Email ou senha inválidos.' };
    }
  };

  const logout = async () => {
    await signOut(auth);
    setUser(null);
  };

  // --- CORREÇÃO: CRIAR USUÁRIO SEM DESLOGAR O MASTER ---
  const registerUser = async (data) => {
    let secondaryApp = null;
    try {
      // 1. Cria uma instância secundária do Firebase para não afetar a sessão atual
      // O nome "Secondary" evita conflito com o "DEFAULT"
      secondaryApp = initializeApp(app.options, "Secondary");
      const secondaryAuth = getAuth(secondaryApp);

      // 2. Cria o usuário na instância secundária
      const res = await createUserWithEmailAndPassword(secondaryAuth, data.email, data.password);
      
      // 3. Salva no Firestore (usando o banco principal 'db', pois o banco é compartilhado)
      await setDoc(doc(db, "users", res.user.uid), {
        name: data.name,
        email: data.email,
        role: data.role,
        createdAt: new Date()
      });

      // 4. Desloga da instância secundária para limpar memória (opcional, mas boa prática)
      await signOut(secondaryAuth);

      return { success: true };
    } catch (error) {
      console.error("Erro Cadastro:", error);
      let msg = error.message;
      if (error.code === 'auth/email-already-in-use') msg = 'Este email já está em uso.';
      if (error.code === 'auth/weak-password') msg = 'A senha deve ter pelo menos 6 caracteres.';
      if (error.code === 'auth/invalid-email') msg = 'Email inválido.';
      
      return { success: false, message: msg };
    }
    // Nota: O secondaryApp será limpo automaticamente pelo garbage collector ou reutilizado se chamado de novo.
  };

  const updateUser = async (id, data) => {
    try {
      const userRef = doc(db, "users", id);
      const { password, ...updateData } = data; 
      await updateDoc(userRef, updateData);
      return { success: true };
    } catch (error) {
      return { success: false, message: error.message };
    }
  };

  const removeUser = async (id) => {
    try {
      await deleteDoc(doc(db, "users", id));
      return { success: true };
    } catch (error) {
      return { success: false, message: error.message };
    }
  };

  return (
    <AuthContext.Provider value={{ 
      user, usersList, login, logout, 
      registerUser, updateUser, removeUser, 
      loading 
    }}>
      {!loading && children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);