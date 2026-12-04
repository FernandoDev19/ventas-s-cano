import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { apiFetch } from "../services/api";

type OrderStatusRow = {
  orderNumber: number;
  status: string;
  cashierStatus: string | null;
  deliveryType: string;
  totalPrice: number;
  createdAt: string;
};

const STEPS = [
  { key: "pending", label: "Recibido" },
  { key: "accepted", label: "Confirmado" },
  { key: "preparing", label: "Preparando" },
  { key: "ready", label: "Listo" },
  { key: "delivered", label: "Entregado" },
];

export default function OrderTracking() {
  const { orderId } = useParams();
  const [order, setOrder] = useState<OrderStatusRow | null>(null);
  const [lookupState, setLookupState] = useState<
    "loading" | "ready" | "not-found" | "error"
  >("loading");

  useEffect(() => {
    let active = true;

    const load = async () => {
      if (!orderId) {
        setLookupState("not-found");
        return;
      }

      try {
        const foundOrder = await apiFetch<OrderStatusRow>(
          `/menu/orders/${orderId}/status`,
        );
        if (!active) return;

        setOrder(foundOrder);
        setLookupState("ready");
      } catch (error) {
        if (!active) return;

        if ((error as Error & { status?: number }).status === 404) {
          setLookupState("not-found");
          return;
        }

        console.error("Error consultando el estado del pedido:", error);
        setLookupState("error");
      }
    };

    void load();
    const interval = window.setInterval(() => void load(), 6000);
    return () => {
      active = false;
      window.clearInterval(interval);
    };
  }, [orderId]);

  if (!order) {
    const message = {
      loading: "Buscando tu pedido…",
      ready: "Cargando el estado del pedido…",
      "not-found": "No encontramos este pedido. Verifica el enlace e inténtalo de nuevo.",
      error:
        "No pudimos consultar el estado. Inténtalo más tarde o contacta al local.",
    }[lookupState];

    return (
      <main className="max-w-md mx-auto p-6 text-center text-muted">
        <p className="py-20" role={lookupState === "error" ? "alert" : "status"}>
          {message}
        </p>
        <Link to="/" className="text-sm text-gold underline">
          Volver al menú
        </Link>
      </main>
    );
  }

  const cancelled = order.status === "cancelled";
  const idx = STEPS.findIndex((step) => step.key === order.status);

  return (
    <main className="max-w-md mx-auto p-6 text-white">
      <h1 className="font-playfair text-2xl text-gold mb-1">
        Tu pedido #{order.orderNumber}
      </h1>
      <p className="text-muted text-sm mb-6">
        ${Number(order.totalPrice).toLocaleString("es-CO")}
      </p>
      {lookupState === "error" && (
        <p className="mb-4 text-amber-300" role="status">
          No pudimos actualizar el estado. Mostramos la última información disponible.
        </p>
      )}
      {cancelled ? (
        <p className="text-rose-300">Tu pedido fue cancelado. Escríbenos por WhatsApp.</p>
      ) : (
        <>
          {order.status === "pending" && (
            <p className="mb-6 rounded-xl border border-gold/30 bg-gold/5 p-3 text-sm text-gold">
              Recibimos tu pedido. Está pendiente de confirmación del local.
            </p>
          )}
          <ol className="flex flex-col gap-4">
            {STEPS.map((step, index) => (
              <li
                key={step.key}
                className={`flex items-center gap-3 ${index <= idx ? "text-gold" : "text-muted"}`}
              >
                <span
                  className={`w-6 h-6 rounded-full grid place-items-center text-xs border ${index <= idx ? "bg-gold text-charcoal border-gold" : "border-muted"}`}
                >
                  {index < idx ? "✓" : index + 1}
                </span>
                <span className={index === idx ? "font-bold" : ""}>
                  {step.label}
                </span>
              </li>
            ))}
          </ol>
        </>
      )}
      <Link to="/" className="block mt-8 text-center text-sm text-gold underline">
        Volver al menú
      </Link>
    </main>
  );
}