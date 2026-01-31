import { useCatalog } from './CatalogContext';

/* NOTA IMPORTANTE:
  Como migramos para o Firebase, unificamos a lógica de Produtos e Estoque 
  no 'CatalogContext' para garantir que, quando uma venda ocorre, 
  o estoque baixe automaticamente em todos os lugares.

  Este arquivo agora serve apenas como uma "Ponte" para compatibilidade,
  para que você não precise reescrever todas as páginas que usam 'useInventory'.
*/

export function InventoryProvider({ children }) {
  // O CatalogProvider já envolve a aplicação, então aqui só passamos os filhos.
  return <>{children}</>;
}

export const useInventory = () => {
  // Reaproveitamos toda a lógica já conectada ao Firebase no CatalogContext
  const { 
    items, 
    addItem, 
    updateItem, 
    deleteItem, 
    adjustStock 
  } = useCatalog();

  return {
    items,       // Retorna a lista de itens do Firestore
    addItem,     // Função que salva no Firestore
    updateItem,  // Função que atualiza no Firestore
    deleteItem,  // Função que deleta do Firestore
    adjustStock  // Função de ajuste de estoque
  };
};