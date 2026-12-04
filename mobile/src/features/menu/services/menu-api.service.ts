import { apiFetch } from "@/src/core/api/client";

export type ReconcileSaleItem = {
  type: "product" | "recipe";
  id: string;
  quantity: number;
  price: number;
};

export type ReconcileSalePayload = {
  saleId: string;
  total: number;
  items: ReconcileSaleItem[];
  clientId?: string | null;
  paymentMethod?: string | null;
};

export type ReconcileWarning = {
  type: "unavailable" | "price_changed" | "out_of_stock";
  itemId: string;
  name: string;
  quantity: number;
  submittedPrice?: number;
  serverPrice?: number;
  priceDifference?: number;
  serverStock?: number;
  message: string;
};

export type ReconcileSaleResponse = {
  saleId: string;
  accepted: boolean;
  replayed: boolean;
  submittedTotal: number;
  serverTotal: number;
  totalDifference: number;
  warnings: ReconcileWarning[];
  reconciledAt: string;
};

export const MenuApiService = {
  reconcileSale(payload: ReconcileSalePayload): Promise<ReconcileSaleResponse> {
    return apiFetch<ReconcileSaleResponse>("/mobile/sales/reconcile", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },
};