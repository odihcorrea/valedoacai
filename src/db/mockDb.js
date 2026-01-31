// src/db/mockDb.js

// --- 1. USUÁRIOS ---
export const MOCK_USERS = [
  { id: 1, name: 'Kaio Gerente', email: 'master@acai.com', password: '123', role: 'master' },
  { id: 2, name: 'Ana Caixa', email: 'atend@acai.com', password: '123', role: 'atendente' },
  { id: 3, name: 'João Garçom', email: 'garcom@acai.com', password: '123', role: 'garcom' },
  { id: 4, name: 'Carlos Moto', email: 'moto@acai.com', password: '123', role: 'entregador' },
];

// --- 2. PRODUTOS (CARDÁPIO ATUALIZADO) ---
export const MOCK_PRODUCTS = [
  // Principais
  { id: 1, name: 'Açaí 300ml', category: 'Açaí', price: 12.00, available: true, customizable: true },
  { id: 2, name: 'Açaí 500ml', category: 'Açaí', price: 17.00, available: true, customizable: true },
  
  // Cremes Gelados (Agora personalizáveis)
  { id: 3, name: 'Creme de Cupuaçu', category: 'Cremes', price: 6.00, available: true, customizable: true },
  { id: 4, name: 'Creme de Bacuri', category: 'Cremes', price: 6.00, available: true, customizable: true },
  { id: 5, name: 'Creme de Maracujá', category: 'Cremes', price: 6.00, available: true, customizable: true },
  
  // Bebidas (Venda direta)
  { id: 8, name: 'Água s/ Gás', category: 'Bebida', price: 3.00, available: true, customizable: false },
  { id: 9, name: 'Coca-Cola Lata', category: 'Bebida', price: 6.00, available: true, customizable: false },
];

// --- 3. ESTOQUE ---
export const MOCK_INVENTORY = [
  { id: 1, name: 'Copo 300ml', category: 'Embalagem', quantity: 150, minQuantity: 50, unit: 'un' },
  { id: 2, name: 'Copo 500ml', category: 'Embalagem', quantity: 100, minQuantity: 50, unit: 'un' },
  { id: 3, name: 'Balde Açaí', category: 'Insumo', quantity: 5, minQuantity: 2, unit: 'un' },
  { id: 4, name: 'Leite Ninho', category: 'Insumo', quantity: 10, minQuantity: 3, unit: 'kg' },
  { id: 5, name: 'Nutella', category: 'Insumo', quantity: 8, minQuantity: 2, unit: 'un' },
  { id: 6, name: 'Banana', category: 'Fruta', quantity: 24, minQuantity: 12, unit: 'dz' },
];

// --- 4. VENDAS (HISTÓRICO) ---
export const MOCK_SALES_HISTORY = [
  { id: 101, date: '2026-01-28', product: 'Açaí 500ml', qty: 2, total: 34.00, sellerId: 2 },
  { id: 102, date: '2026-01-27', product: 'Coca-Cola Lata', qty: 5, total: 30.00, sellerId: 2 },
  { id: 103, date: '2026-01-26', product: 'Açaí 300ml', qty: 4, total: 48.00, sellerId: 3 },
];

// --- 5. PEDIDOS ATIVOS ---
export const MOCK_ORDERS = [
{ id: '#1001', date: '2026-01-28', time: '10:30', customer: 'João Silva', items: '1x Açaí 500ml, 1x Água', total: 20.00, method: 'pix', status: 'concluido' },
  { id: '#1002', date: '2026-01-28', time: '11:15', customer: 'Maria Souza', items: '2x Açaí 300ml', total: 24.00, method: 'credito', status: 'concluido' },
  { id: '#1003', date: '2026-01-27', time: '14:20', customer: 'Pedro Santos', items: '1x Creme Cupuaçu', total: 15.00, method: 'dinheiro', status: 'concluido' },
  { id: '#1004', date: '2026-01-27', time: '16:00', customer: 'Mesa 02', items: '3x Coca-Cola', total: 18.00, method: 'debito', status: 'concluido' },
  { id: '#1005', date: '2026-01-26', time: '19:00', customer: 'Ana Lima', items: '1x Açaí 500ml + Nutella', total: 22.00, method: 'pix', status: 'concluido' },];

// --- 6. MESAS (NOVO) ---
export const MOCK_TABLES = Array.from({ length: 12 }, (_, i) => ({
  id: i + 1,
  label: `Mesa ${String(i + 1).padStart(2, '0')}`,
  status: 'livre' // livre, ocupada
}));

export const MOCK_CATALOG = [
  // PRODUTOS DE VENDA
  { id: 1, name: 'Açaí 300ml', type: 'product', category: 'Açaí', price: 12.00, stock: 0, minStock: 0, unit: 'un', customizable: true },
  { id: 2, name: 'Açaí 500ml', type: 'product', category: 'Açaí', price: 17.00, stock: 0, minStock: 0, unit: 'un', customizable: true },
  { id: 3, name: 'Creme de Cupuaçu', type: 'product', category: 'Cremes', price: 6.00, stock: 5, minStock: 2, unit: 'kg', customizable: true },
  { id: 4, name: 'Coca-Cola Lata', type: 'product', category: 'Bebida', price: 6.00, stock: 48, minStock: 12, unit: 'un', customizable: false },
  
  // COMPLEMENTOS COMUNS (Regra dos 5 Grátis) - Controlam estoque!
  { id: 10, name: 'Banana', type: 'addon_common', category: 'Fruta', price: 0, stock: 24, minStock: 6, unit: 'un' },
  { id: 11, name: 'Leite em Pó', type: 'addon_common', category: 'Secos', price: 0, stock: 5, minStock: 2, unit: 'kg' },
  { id: 12, name: 'Granola', type: 'addon_common', category: 'Secos', price: 0, stock: 10, minStock: 2, unit: 'kg' },
  { id: 13, name: 'Paçoca', type: 'addon_common', category: 'Secos', price: 0, stock: 50, minStock: 10, unit: 'un' },
  { id: 14, name: 'Leite Condensado', type: 'addon_common', category: 'Caldas', price: 0, stock: 10, minStock: 2, unit: 'cx' },

  // COMPLEMENTOS ESPECIAIS (Pagos)
  { id: 30, name: 'Nutella', type: 'addon_special', category: 'Especiais', price: 5.00, stock: 8, minStock: 2, unit: 'pt' },
  { id: 31, name: 'Creme de Ninho', type: 'addon_special', category: 'Especiais', price: 4.50, stock: 3, minStock: 1, unit: 'kg' },
  { id: 32, name: 'Morango', type: 'addon_special', category: 'Fruta', price: 4.00, stock: 0, minStock: 5, unit: 'cx' },

  // INSUMOS (Apenas Estoque)
  { id: 50, name: 'Copo 300ml', type: 'ingredient', category: 'Embalagem', price: 0, stock: 150, minStock: 50, unit: 'un' },
  { id: 51, name: 'Copo 500ml', type: 'ingredient', category: 'Embalagem', price: 0, stock: 40, minStock: 50, unit: 'un' },
];



// --- 6. FECHAMENTOS DE CAIXA ---
export const MOCK_CASH_CLOSURES = [
  { 
    id: 1, 
    date: '2026-01-27', 
    openedAt: '08:00', 
    closedAt: '22:00', 
    responsible: 'Ana Caixa', 
    initialCash: 100.00, 
    totalSales: 33.00, // Soma das vendas do dia 27
    totalInCash: 15.00, 
    totalDigital: 18.00, // Pix + Cartão
    difference: 0.00, // Quebra de caixa
    status: 'fechado'
  },
  { 
    id: 2, 
    date: '2026-01-26', 
    openedAt: '08:00', 
    closedAt: '22:15', 
    responsible: 'Kaio Gerente', 
    initialCash: 100.00, 
    totalSales: 22.00, 
    totalInCash: 0.00, 
    totalDigital: 22.00, 
    difference: -2.00, // Faltou 2 reais
    status: 'fechado'
  }
];