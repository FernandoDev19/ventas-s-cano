import DATABASE from "@/src/core/config/db";
import { SyncService } from "@/src/shared/services/sync.service";
import { SalesService } from "@/src/features/sales/services/sales.service";
import { OrdersService } from "@/src/features/orders/services/orders.service";
import { buildDeliveryMessage } from "@/src/shared/helpers/whatsapp.helper";
import { parseSaleNote } from "@/src/shared/helpers/sale-note.helper";
import { v4 as uuidv4 } from "uuid";
import { DeliveryRow, DeliveryStatus, CollectMode } from "../types/delivery.type";

const sync = () => SyncService.run().catch((e) => console.error("Error sync domicilio:", e));
const BASE = `SELECT d.*, s.total, s.delivery_fee, s.is_debt, s.note AS sale_note
  FROM deliveries d JOIN sales s ON s.id = d.sale_id WHERE d.deleted_at IS NULL`;

export const DeliveriesService = {
  create: async (d: {
    sale_id: string; order_id?: string | null; customer_name: string; customer_phone: string;
    address: string; neighborhood?: string; tip?: number; collect_mode: CollectMode;
    pay_method?: string | null; cash_given?: number | null; notes?: string;
  }) => {
    const exists = await DATABASE.db.getFirstAsync("SELECT id FROM deliveries WHERE sale_id = ? AND deleted_at IS NULL", [d.sale_id]);
    if (exists) return;
    const now = new Date().toISOString();
    await DATABASE.db.runAsync(
      `INSERT INTO deliveries (id, sale_id, order_id, customer_name, customer_phone, address, neighborhood, status, tip,
         collect_mode, pay_method, cash_given, notes, created_at, sincronizado, updated_at)
       VALUES (?,?,?,?,?,?,?,'pendiente',?,?,?,?,?,?,0,?)`,
      [uuidv4(), d.sale_id, d.order_id ?? null, d.customer_name, d.customer_phone, d.address, d.neighborhood ?? "",
       d.tip ?? 0, d.collect_mode, d.pay_method ?? null, d.cash_given ?? null, d.notes ?? "", now, now]);
    sync();
  },
  setOrder: async (saleId: string, orderId: string) => {
    await DATABASE.db.runAsync("UPDATE deliveries SET order_id = ?, sincronizado = 0, updated_at = ? WHERE sale_id = ?", [orderId, new Date().toISOString(), saleId]);
    sync();
  },
  getByStatus: async (s: DeliveryStatus) =>
    (await DATABASE.db.getAllAsync(`${BASE} AND d.status = ? ORDER BY d.created_at DESC`, [s])) as DeliveryRow[],
  getBySale: async (saleId: string) =>
    (await DATABASE.db.getFirstAsync(`${BASE} AND d.sale_id = ?`, [saleId])) as DeliveryRow | null,

  getStats: async () => {
    const r: any = await DATABASE.db.getFirstAsync(
      `SELECT
         SUM(CASE WHEN d.status='en_camino' THEN 1 ELSE 0 END) AS en_ruta,
         COALESCE(SUM(CASE WHEN d.collect_mode='contraentrega' AND d.cash_settled=0 AND d.status IN ('en_camino','entregado') THEN s.total + d.tip END),0) AS por_cobrar
       FROM deliveries d JOIN sales s ON s.id = d.sale_id WHERE d.deleted_at IS NULL`);
    return { enRuta: r?.en_ruta ?? 0, porCobrar: r?.por_cobrar ?? 0 };
  },

  dispatch: async (id: string, courier: string) => {
    const now = new Date().toISOString();
    await DATABASE.db.runAsync("UPDATE deliveries SET status='en_camino', courier=?, dispatched_at=?, sincronizado=0, updated_at=? WHERE id=?", [courier, now, now, id]);
    sync();
  },

  /** settleMethod: "efectivo" | "nequi" | null (aún no liquida). Solo aplica a contraentrega. */
  markDelivered: async (d: DeliveryRow, settleMethod: string | null) => {
    const now = new Date().toISOString();
    await DATABASE.db.runAsync("UPDATE deliveries SET status='entregado', delivered_at=?, sincronizado=0, updated_at=? WHERE id=?", [now, now, d.id]);
    if (settleMethod) await DeliveriesService.settle(d, settleMethod);
    if (d.order_id) await OrdersService.updateOrderStatus(d.order_id, "delivered").catch(console.error);
    sync();
  },

  settle: async (d: DeliveryRow, method: string) => {
    if (d.collect_mode === "contraentrega" && d.is_debt) await SalesService.markSaleAsPaid(d.sale_id, method);
    await DATABASE.db.runAsync("UPDATE deliveries SET cash_settled=1, sincronizado=0, updated_at=? WHERE id=?", [new Date().toISOString(), d.id]);
    sync();
  },

  cancel: async (d: DeliveryRow, reason: string) => {
    await SalesService.deleteSale(d.sale_id, reason);          // devuelve stock (con el fix de recetas de la Fase 1)
    await DATABASE.db.runAsync("UPDATE deliveries SET status='cancelado', sincronizado=0, updated_at=? WHERE id=?", [new Date().toISOString(), d.id]);
    if (d.order_id) await OrdersService.updateOrderStatus(d.order_id, "cancelled", undefined, "rejected").catch(console.error);
    sync();
  },

  buildMessage: async (d: DeliveryRow) => {
    const sale = await SalesService.getSaleById(d.sale_id);
    if (!sale) return "";
    const items = [
      ...sale.products.map((p: any) => ({ name: p.product_name, quantity: p.quantity, price: p.price })),
      ...sale.recipes.map((r: any) => ({ name: r.recipe_name, quantity: r.quantity, price: r.price })),
    ];
    return buildDeliveryMessage({
      code: d.sale_id.slice(0, 6).toUpperCase(), customerName: d.customer_name, phone: d.customer_phone,
      address: d.address, neighborhood: d.neighborhood, items, fee: d.delivery_fee ?? 0, tip: d.tip ?? 0,
      total: d.total, collectMode: d.collect_mode, payMethod: d.pay_method ?? undefined,
      cashGiven: d.cash_given ?? undefined, note: parseSaleNote(d.sale_note).userNote,
    });
  },
};
