import { createContext, useContext, useState, useEffect } from 'react';
import { 
  collection, onSnapshot, addDoc, updateDoc, deleteDoc, doc, setDoc, getDoc 
} from 'firebase/firestore';
import { db } from '../services/firebase';

const CatalogContext = createContext();

export function CatalogProvider({ children }) {
  // --- ESTADOS ---
  const [items, setItems] = useState([]);
  const [tables, setTables] = useState([]);
  const [storeSettings, setStoreSettings] = useState({
    name: 'Açaí System', address: '', phone: '', taxRate: 0
  });
  const [loading, setLoading] = useState(true);

  // --- 1. ESCUTAR BANCO DE DADOS (REALTIME) ---
  useEffect(() => {
    // Escuta coleção de ITENS (Catálogo)
    const unsubItems = onSnapshot(collection(db, "items"), (snapshot) => {
      const list = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      setItems(list);
    });

    // Escuta coleção de MESAS
    const unsubTables = onSnapshot(collection(db, "tables"), (snapshot) => {
      // Ordena mesas pelo número para não ficar bagunçado
      const list = snapshot.docs
        .map(doc => ({ id: doc.id, ...doc.data() }))
        .sort((a, b) => Number(a.tableNum) - Number(b.tableNum)); 
      setTables(list);
    });

    // Busca Configurações (Documento único)
    const fetchSettings = async () => {
      try {
        const docRef = doc(db, "config", "general");
        const docSnap = await getDoc(docRef);
        if (docSnap.exists()) {
          setStoreSettings(docSnap.data());
        }
      } catch (error) {
        console.error("Erro ao buscar configs:", error);
      }
    };
    fetchSettings();

    setLoading(false);

    // Limpa listeners ao sair
    return () => {
      unsubItems();
      unsubTables();
    };
  }, []);

  // --- AÇÕES DO CATÁLOGO (ITENS) ---
  const addItem = async (item) => {
    // O Firebase cria o ID automaticamente
    await addDoc(collection(db, "items"), item);
  };
  
  const updateItem = async (id, data) => {
    const itemRef = doc(db, "items", id);
    await updateDoc(itemRef, data);
  };
  
  const deleteItem = async (id) => {
    await deleteDoc(doc(db, "items", id));
  };

  const adjustStock = async (id, amount) => {
    // Precisamos pegar o item atual para calcular
    const item = items.find(i => i.id === id);
    if (item) {
      const newStock = Math.max(0, (item.stock || 0) + amount);
      const itemRef = doc(db, "items", id);
      await updateDoc(itemRef, { stock: newStock });
    }
  };

  // --- AÇÕES DAS MESAS ---
  const addTable = async () => {
    // Lógica para gerar número da mesa sequencial
    const maxNum = tables.reduce((max, t) => Math.max(max, Number(t.tableNum || 0)), 0);
    const newNum = maxNum + 1;
    
    // Usamos o número como ID do documento para facilitar
    await setDoc(doc(db, "tables", `mesa_${newNum}`), {
      tableNum: newNum,
      label: `Mesa ${String(newNum).padStart(2, '0')}`,
      status: 'livre'
    });
  };

  const removeTable = async (id) => {
    await deleteDoc(doc(db, "tables", id));
  };

  // --- AÇÕES DE CONFIGURAÇÃO ---
  const updateSettings = async (newSettings) => {
    setStoreSettings(prev => ({ ...prev, ...newSettings }));
    // Salva/Atualiza no Firebase (merge: true para não apagar outros campos)
    await setDoc(doc(db, "config", "general"), newSettings, { merge: true });
  };

  // --- HELPERS (FILTROS) ---
  const getProductsForSale = () => items.filter(i => i.type === 'product');
  const getCommonAddons = () => items.filter(i => i.type === 'addon_common');
  const getSpecialAddons = () => items.filter(i => i.type === 'addon_special');

  return (
    <CatalogContext.Provider value={{ 
      items, addItem, updateItem, deleteItem, adjustStock,
      getProductsForSale, getCommonAddons, getSpecialAddons,
      tables, addTable, removeTable,
      storeSettings, updateSettings,
      loading
    }}>
      {children}
    </CatalogContext.Provider>
  );
}

export const useCatalog = () => {
  const context = useContext(CatalogContext);
  if (!context) {
    throw new Error("useCatalog deve ser usado dentro de um CatalogProvider");
  }
  return context;
};