import { useCatalog } from './CatalogContext';

/* NOTA:
  O gerenciamento real dos dados agora é feito pelo CatalogContext (conectado ao Firebase).
  Este arquivo serve como uma camada de compatibilidade para filtrar apenas os "Produtos"
  e manter suas páginas antigas funcionando sem precisar refatorar tudo.
*/

export function ProductProvider({ children }) {
  // O CatalogProvider já envolve a aplicação no App.jsx, aqui só passamos os filhos.
  return <>{children}</>;
}

export const useProducts = () => {
  const { 
    items, 
    addItem, 
    updateItem, 
    deleteItem 
  } = useCatalog();

  // 1. Filtra apenas os itens que são do tipo 'product' (ignora ingredientes e addons)
  const products = items.filter(item => item.type === 'product');

  // 2. Mapeia a função de adicionar (garantindo o tipo correto)
  const addProduct = (productData) => {
    addItem({ ...productData, type: 'product' });
  };

  // 3. Recria a função de toggle (disponibilidade) usando o update do Firebase
  const toggleAvailability = (id) => {
    const product = products.find(p => p.id === id);
    if (product) {
      // Se a propriedade 'available' não existir, consideramos true. Invertemos o valor.
      const currentStatus = product.available !== false; 
      updateItem(id, { available: !currentStatus });
    }
  };

  return { 
    products, 
    addProduct, 
    updateProduct: updateItem, // Usa direto a função do catálogo
    deleteProduct: deleteItem, // Usa direto a função do catálogo
    toggleAvailability 
  };
};