export type DeliveryStatus = "pendiente" | "en_camino" | "entregado" | "cancelado";
export type CollectMode = "pagado" | "contraentrega" | "fiado";
export type DeliveryRow = {
  id: string; sale_id: string; order_id: string | null;
  customer_name: string; customer_phone: string; address: string; neighborhood: string;
  status: DeliveryStatus; courier: string | null; tip: number;
  collect_mode: CollectMode; pay_method: string | null; cash_given: number | null;
  dispatched_at: string | null; delivered_at: string | null; cash_settled: 0 | 1;
  notes: string | null; created_at: string;
  // join con sales
  total: number; delivery_fee: number; is_debt: number; sale_note: string | null;
};