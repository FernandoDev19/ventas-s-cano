import { useState } from "react";
import { useCartStore } from "../../../store/cart.store";

const NEQUI = import.meta.env.VITE_NEQUI_INFO as string | undefined;

export default function NequiPayBox() {
  const order = useCartStore((s) => s.lastOrder);
  const [copied, setCopied] = useState(false);
  if (!order || order.paymentMethod !== "nequi" || !NEQUI) return null;

  const copy = async () => { await navigator.clipboard.writeText(NEQUI); setCopied(true); };
  const wa = `https://api.whatsapp.com/send/?phone=573016809936&text=${encodeURIComponent(
    `Hola! Pago del pedido #${order.number || order.id.slice(0, 6).toUpperCase()} por $${order.total.toLocaleString("es-CO")}. Te envío el comprobante.`)}`;

  return (
    <div className="mb-4 p-3 rounded-xl border border-gold/30 bg-[#1e1e1e] text-sm">
      <p className="text-muted">Paga <b className="text-gold">${order.total.toLocaleString("es-CO")}</b> a la llave:</p>
      <p className="text-white font-bold my-1 break-all">{NEQUI}</p>
      <div className="flex gap-2">
        <button onClick={copy} className="flex-1 py-2 rounded-lg bg-gold text-charcoal font-semibold cursor-pointer">{copied ? "¡Copiada!" : "Copiar llave"}</button>
        <a href={wa} className="flex-1 py-2 rounded-lg bg-green-600 text-white text-center font-semibold">Enviar comprobante</a>
      </div>
    </div>
  );
}