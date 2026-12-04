export type DeliveryStatus = 'pendiente' | 'en_camino' | 'entregado' | 'cancelado';
export type CollectMode = 'pagado' | 'contraentrega' | 'fiado';
export type ShiftStatus = 'open' | 'closed';
export type MovementType = 'entry' | 'exit';
export type MovementMethod = 'efectivo' | 'nequi';

export type SaleItemResponse = {
  id: string;
  type: 'product' | 'recipe';
  productId: string | null;
  recipeId: string | null;
  name: string;
  quantity: number;
  price: number;
  cost: number;
};

export type SaleClientResponse = {
  id: string;
  name: string;
  phone: string | null;
};

export type SaleResponse = {
  id: string;
  total: number;
  deliveryFee: number;
  note: string | null;
  isDebt: boolean;
  debtAmount: number;
  debtDate: string | null;
  paymentMethod: string;
  clientId: string | null;
  client: SaleClientResponse | null;
  status: string;
  cancelReason: string | null;
  editReason: string | null;
  createdAt: string;
  updatedAt: string;
  items: SaleItemResponse[];
};

export type CashMovementResponse = {
  id: string;
  shiftId: string;
  type: MovementType;
  description: string;
  amount: number;
  createdAt: string;
  notes: string | null;
  method: MovementMethod;
};

export type ShiftTotals = {
  openingBalance: number;
  grossSales: number;
  cashSales: number;
  nequiSales: number;
  otherSales: number;
  fiadoPending: number;
  inRoute: number;
  cashExpenses: number;
  nequiExpenses: number;
  otherExpenses: number;
  cashMovementsNet: number;
  nequiMovementsNet: number;
  expectedCash: number;
  expectedNequi: number;
  expectedTotal: number;
  movements: CashMovementResponse[];
};

export type CashierShiftResponse = {
  id: string;
  openingDate: string;
  openingTime: string;
  openingBalance: number;
  closingDate: string | null;
  closingTime: string | null;
  expectedTotal: number | null;
  actualTotal: number | null;
  difference: number | null;
  status: ShiftStatus;
  notes: string | null;
  summary: unknown;
  createdAt: string;
  updatedAt: string;
  totals?: ShiftTotals;
  replayed?: boolean;
};

export type DeliveryResponse = {
  id: string;
  saleId: string;
  orderId: string | null;
  customerName: string;
  customerPhone: string;
  address: string;
  neighborhood: string | null;
  status: DeliveryStatus;
  courier: string | null;
  tip: number;
  collectMode: CollectMode;
  payMethod: string | null;
  cashGiven: number | null;
  dispatchedAt: string | null;
  deliveredAt: string | null;
  cashSettled: boolean;
  notes: string | null;
  createdAt: string;
  total: number;
  deliveryFee: number;
  isDebt: boolean;
  saleNote: string | null;
};