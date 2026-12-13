import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const EXPO_PUSH_URL = "https://exp.host/--/api/v2/push/send";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });

/** Decide a quién avisar según el cambio en `orders`. null = no avisar. */
export function decidirAviso(type: string, record: any, old: any) {
  const cliente = record.customer_name || "Cliente";
  const total = Number(record.total_price || 0).toLocaleString("es-CO");

  // Pedido web sin aceptar -> caja
  if (type === "INSERT" && record.status === "pending" && record.cashier_status === "pending") {
    return {
      para: "caja",
      title: "🔥 ¡Pedido nuevo en la web!",
      body: `${cliente} pidió por $${total}`,
    };
  }

  // Entra a cocina (creado en la app, o web recién aceptado)
  if (
    record.status === "accepted" &&
    record.kitchen_status === "pending" &&
    (type === "INSERT" || old?.status !== "accepted")
  ) {
    return {
      para: "cocina",
      title: "🍳 Nueva comanda",
      body: `Preparar pedido de ${cliente}`,
    };
  }

  // Cocina terminó -> caja
  if (
    type === "UPDATE" &&
    record.status === "ready" &&
    record.kitchen_status === "ready" &&
    old?.kitchen_status !== "ready"
  ) {
    return {
      para: "caja",
      title: "✅ Pedido listo",
      body: record.delivery_type === "domicilio"
        ? `Domicilio de ${cliente} listo para despachar`
        : `El pedido de ${cliente} está listo`,
    };
  }

  return null;
}

Deno.serve(async (req: Request) => {
  try {
    const { type, record, old_record } = await req.json();
    if (!record) return json({ error: "Falta 'record' en el payload" }, 400);

    const aviso = decidirAviso(type, record, old_record);
    if (!aviso) return json({ message: "Sin aviso" });

    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? Deno.env.get("SUPABASE_SECRET_KEYS") ?? "",
    );

    const { data, error } = await supabaseAdmin.from("push_tokens").select("token, role");
    if (error) return json({ error: error.message }, 500);

    // Los tokens sin rol se tratan como caja
    const tokens = (data ?? [])
      .filter((t) => (t.role === "kitchen") === (aviso.para === "cocina"))
      .map((t) => t.token);
    if (tokens.length === 0) return json({ message: `Sin tokens de ${aviso.para}` });

    const response = await fetch(EXPO_PUSH_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({
        to: tokens,
        sound: "default",
        priority: "high",
        channelId: "default",
        title: aviso.title,
        body: aviso.body,
        data: { orderId: record.id },
      }),
    });

    const resultado = await response.json();
    console.log("Respuesta de Expo:", JSON.stringify(resultado));
    return json({ success: true, expoResponse: resultado });
  } catch (error) {
    console.error("Error enviando la notificación:", error);
    return json({ error: (error as Error).message }, 500);
  }
});
