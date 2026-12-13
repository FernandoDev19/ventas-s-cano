import { supabase } from "@/src/core/config/supabase";
import { OrderPro } from "../types/order.type";

export const OrdersService = {
  getById: async (orderId: string): Promise<OrderPro | null> => {
    const { data, error } = await supabase
      .from("orders")
      .select("*")
      .eq("id", orderId)
      .maybeSingle();
    if (error) {
      console.error("Error jalando orden:", error.message);
      return null;
    }
    return data as unknown as OrderPro | null;
  },
  getOrdersByStatus: async (
    status: string | string[],
    oldestFirst = false,
  ): Promise<OrderPro[]> => {
    const { data, error } = await supabase
      .from("orders")
      .select(
        `
        id,
        customer_name,
        customer_phone,
        delivery_type,
        delivery_address,
        comments,
        total_price,
        status,
        created_at,
        client_id,
        table_id,
        order_items (
          id,
          product_id,
          recipe_id,
          quantity,
          price_at_time,
          products ( name ),
          recipes ( name )
        )
      `,
      )
      .in("status", ([] as string[]).concat(status))
      .order("created_at", { ascending: oldestFirst });
    if (error) {
      console.error("Error jalando órdenes de Supabase:", error.message);
      return [];
    }
    return data as unknown as OrderPro[];
  },

  updateOrderStatus: async (
    orderId: string,
    newStatus: string,
    kitchen_status?: "unseen" | "pending" | "ready",
    cashier_status?: "pending" | "accepted" | "rejected",
  ) => {
    const updatePayload: Record<string, any> = { status: newStatus };
    if (kitchen_status !== undefined)
      updatePayload.kitchen_status = kitchen_status;
    if (cashier_status !== undefined)
      updatePayload.cashier_status = cashier_status;

    const { error } = await supabase
      .from("orders")
      .update(updatePayload)
      .eq("id", orderId);

    if (error) throw error;
    return true;
  },

  createOrderFromMobile: async (orderData: any) => {
    const { data: order, error: orderError } = await supabase
      .from("orders")
      .insert({
        client_id: orderData.client_id || null,
        customer_name: orderData.customer_name || "Caja Local",
        customer_phone: orderData.customer_phone || "",
        delivery_address: orderData.delivery_address || "",
        table_id: orderData.table_id ?? null,
        total_price: orderData.total_price,
        comments: orderData.comments || "",
        status: orderData.status,
        kitchen_status: "pending",
        cashier_status: "accepted",
        delivery_type: orderData.delivery_type || "local",
      })
      .select()
      .single();

    if (orderError) {
      console.error("❌ Error al crear cabecera de orden:", orderError.message);
      throw orderError;
    }

    const itemsToInsert = orderData.order_items.map((item: any) => ({
      order_id: order.id,
      product_id: item.product_id,
      recipe_id: item.recipe_id,
      quantity: item.quantity,
      price_at_time: item.price_at_time,
    }));

    const { error: itemsError } = await supabase
      .from("order_items")
      .insert(itemsToInsert);

    if (itemsError) {
      console.error(
        "❌ Error al insertar items de la orden:",
        itemsError.message,
      );
      throw itemsError;
    }

    // Segundo aviso a cocina, ahora que el pedido ya tiene sus productos
    const { error: notifyError } = await supabase
      .from("orders")
      .update({ kitchen_status: "pending" })
      .eq("id", order.id);
    if (notifyError) console.warn("Aviso a cocina:", notifyError.message);

    return order.id;
  },
};
