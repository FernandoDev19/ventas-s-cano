export type OrderAlert = "web" | "comanda" | "lista";

interface OrderRow {
  id: string;
  status?: string;
  cashier_status?: string | null;
  kitchen_status?: string | null;
}

/**
 * Qué aviso corresponde a un cambio en `orders`. Mira solo la fila nueva
 * (Realtime no siempre envía la anterior) y avisa una vez por pedido.
 */
export function getOrderAlert(
  order: OrderRow,
  role: string,
  seen: Set<string>,
): OrderAlert | null {
  let alert: OrderAlert | null = null;

  if (role === "kitchen") {
    if (order.status === "accepted" && order.kitchen_status === "pending")
      alert = "comanda";
  } else if (order.status === "pending" && order.cashier_status === "pending") {
    alert = "web";
  } else if (order.status === "ready" && order.kitchen_status === "ready") {
    alert = "lista";
  }

  if (!alert || seen.has(`${order.id}:${alert}`)) return null;
  seen.add(`${order.id}:${alert}`);
  return alert;
}
