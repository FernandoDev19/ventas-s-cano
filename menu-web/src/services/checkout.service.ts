import { apiFetch } from "./api";
import type { OrderCheckoutType } from "../types/order.type";

type CreateOrderResponse = {
  orderId: string;
  orderNumber: number;
  totalPrice: number;
};

export const CheckoutService = {
  createOrder: async (data: OrderCheckoutType, tableId?: string, orderId?: string) => {
    try {
      const isQR = Boolean(tableId && tableId !== "caja");
      const parsedTableNumber =
        tableId && Number.isInteger(Number(tableId)) ? Number(tableId) : null;
      if (isQR && parsedTableNumber === null) {
        throw new Error("No se pudo identificar la mesa del pedido.");
      }

      const createdOrder = await apiFetch<CreateOrderResponse>("/menu/orders", {
        method: "POST",
        body: JSON.stringify({
          orderId: orderId ?? crypto.randomUUID(),
          customerName: data.nombre,
          customerPhone:
            data.celular.trim() && data.celular !== "N/A"
              ? data.celular.trim()
              : "",
          deliveryType: isQR ? "mesa" : data.tipoEntrega,
          deliveryAddress:
            data.tipoEntrega === "domicilio" && !isQR ? data.direccion : null,
          comments: data.comentarios ?? null,
          tableNumber: isQR ? parsedTableNumber : undefined,
          items: data.items.map((item) => ({
            id: item.id,
            is_recipe: item.is_recipe,
            quantity: item.quantity,
          })),
        }),
      });

      return {
        success: true,
        orderId: createdOrder.orderId,
        orderNumber: createdOrder.orderNumber,
        totalPrice: createdOrder.totalPrice,
      };
    } catch (error) {
      console.error("Error procesando el pedido en la web:", error);
      return { success: false, error };
    }
  },
};