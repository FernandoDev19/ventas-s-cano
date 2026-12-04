import { useRef, useState } from "react";
import { useCartStore } from "../../store/cart.store";
import type { OrderCheckoutType } from "../../types/order.type";
import { CheckoutService } from "../../services/checkout.service";
import {
  loadProfile,
  saveOrder,
  saveProfile,
} from "../../lib/customer.storage";

type Props = {
  tableId: string;
  isOpenNow: boolean;
};

export default function CheckoutModal({ tableId, isOpenNow }: Props) {
  // Traemos los estados del store (debes agregar isOpenCheckout y closeCheckout a tu Zustand)
  const { isCheckoutOpen, closeCheckout, items, openConfirmation } =
    useCartStore();
  const isTable = tableId !== "caja" && tableId !== "";

  // Estados del formulario
  const [deliveryType, setDeliveryType] = useState<
    "comer_aqui" | "para_llevar" | "domicilio" | "local"
  >(isTable ? "comer_aqui" : "domicilio");
  const [saved] = useState(loadProfile);
  const [nombre, setNombre] = useState(saved.nombre ?? "");
  const [celular, setCelular] = useState(saved.celular ?? "");
  const [direccion, setDireccion] = useState(saved.direccion ?? "");
  const [comentarios, setComentarios] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("efectivo"); // Efectivo | Tarjeta | Nequi
  const [isSubmitting, setIsSubmitting] = useState(false);
  const submittingRef = useRef(false); // bloquea doble toque instantáneo
  const orderIdRef = useRef(crypto.randomUUID());

  if (!isCheckoutOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (submittingRef.current) return;
    submittingRef.current = true;
    setIsSubmitting(true);

    const orderItems = items.map((item) => ({
      id: String(item.id),
      name: item.name,
      price: item.price,
      quantity: item.quantity,
      is_recipe: item.type === "recipe" ? true : false,
    }));

    const payMap: Record<string, string> = {
      efectivo: "💵 EFECTIVO",
      nequi: "📱 NEQUI / LLAVE BRE-B",
      tarjeta: "💳 TARJETA",
    };

    const paymentText = `[PAGO: ${payMap[paymentMethod] || paymentMethod}]`;
    const itemNotes = items
      .filter((item) => item.note?.trim())
      .map(
        (item) =>
          `• ${item.quantity}x ${item.name}: ${item.note?.trim()}`,
      )
      .join("\n");
    const orderComments = comentarios.trim()
      ? `${paymentText} - ${comentarios.trim()}`
      : paymentText;
    const commentsText = [itemNotes, orderComments].filter(Boolean).join("\n");

    const orderData: OrderCheckoutType = {
      tipoEntrega: deliveryType,
      nombre: nombre.trim() || (isTable ? `Mesa ${tableId}` : "Cliente Web"),
      celular: celular.trim(), // siempre enviamos el celular si lo tiene (nunca forzar 'N/A')
      direccion: deliveryType === "domicilio" ? direccion : "",
      comentarios: commentsText,
      items: orderItems,
    };

    try {
      const result = await CheckoutService.createOrder(
        orderData,
        tableId,
        orderIdRef.current,
      );
      if (!result.success) throw result.error;
      const orderTotal =
        result.totalPrice ??
        orderItems.reduce(
          (total, item) => total + item.price * item.quantity,
          0,
        );
      saveProfile({
        nombre: nombre.trim(),
        celular: celular.trim(),
        direccion: direccion.trim(),
      });
      saveOrder({
        id: result.orderId!,
        at: Date.now(),
        total: orderTotal,
        items,
      });
      useCartStore.getState().setLastOrder({
        id: result.orderId!,
        number: result.orderNumber ?? 0,
        total: orderTotal,
        paymentMethod,
      });
      closeCheckout();
      openConfirmation();
    } catch (error) {
      console.error(error);
      alert("No se pudo enviar el pedido. Intenta de nuevo.");
    } finally {
      submittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/60 z-50 backdrop-blur-xs flex items-center justify-center p-4">
      {/* Contenedor del Modal: En móvil sube completo, en PC se centra */}
      <div className="bg-[#181818] w-full max-w-md rounded-2xl p-6 shadow-2xl border border-gold/15 max-h-[90vh] overflow-y-auto animate-in fade-in zoom-in-95 duration-150">
        {/* Encabezado */}
        <div className="flex justify-between items-center mb-6 border-b border-gold/15 pb-3">
          <h3 className="font-playfair font-black text-xl text-gold">
            Finalizar Pedido
          </h3>
          <button
            onClick={closeCheckout}
            disabled={isSubmitting}
            className="text-muted hover:text-gold text-xl p-1 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
          >
            ✕
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4 text-sm">
          {/* TIPO DE ENTREGA */}
          <div>
            <label className="block font-semibold text-white mb-2">
              Tipo de entrega *
            </label>
            <div className="grid grid-cols-2 gap-3">
              {isTable ? (
                <>
                  <label
                    className={`flex items-center justify-center gap-2 p-3 rounded-xl border cursor-pointer transition-all ${
                      deliveryType === "comer_aqui"
                        ? "border-gold bg-gold/5 text-gold font-semibold"
                        : "border-gold/30 text-muted hover:bg-cream/30"
                    }`}
                  >
                    <input
                      type="radio"
                      name="deliveryType"
                      checked={deliveryType === "comer_aqui"}
                      onChange={() => setDeliveryType("comer_aqui")}
                      className="accent-gold hidden"
                    />
                    🍽️ Para comer aquí
                  </label>

                  <label
                    className={`flex items-center justify-center gap-2 p-3 rounded-xl border cursor-pointer transition-all ${
                      deliveryType === "para_llevar"
                        ? "border-gold bg-gold/5 text-gold font-semibold"
                        : "border-gold/30 text-muted hover:bg-cream/30"
                    }`}
                  >
                    <input
                      type="radio"
                      name="deliveryType"
                      checked={deliveryType === "para_llevar"}
                      onChange={() => setDeliveryType("para_llevar")}
                      className="accent-gold hidden"
                    />
                    🛍️ Para llevar
                  </label>
                </>
              ) : (
                <>
                  <label
                    className={`flex items-center justify-center gap-2 p-3 rounded-xl border cursor-pointer transition-all ${
                      deliveryType === "domicilio"
                        ? "border-gold bg-gold/5 text-gold font-semibold"
                        : "border-gold/30 text-muted hover:bg-cream/30"
                    }`}
                  >
                    <input
                      type="radio"
                      name="deliveryType"
                      checked={deliveryType === "domicilio"}
                      onChange={() => setDeliveryType("domicilio")}
                      className="accent-gold hidden"
                    />
                    🛵 Domicilio
                  </label>

                  <label
                    className={`flex items-center justify-center gap-2 p-3 rounded-xl border cursor-pointer transition-all ${
                      deliveryType === "local"
                        ? "border-gold bg-gold/5 text-gold font-semibold"
                        : "border-gold/30 text-muted hover:bg-cream/30"
                    }`}
                  >
                    <input
                      type="radio"
                      name="deliveryType"
                      checked={deliveryType === "local"}
                      onChange={() => setDeliveryType("local")}
                      className="accent-gold hidden"
                    />
                    🏪 Recoger en local
                  </label>
                </>
              )}
            </div>
          </div>

          {/* NOMBRE */}
          <div className="flex flex-col gap-1">
            <label htmlFor="nombre" className="font-semibold text-white">
              Nombre{" "}
              {isTable ? (
                <span className="text-muted text-[10px]">(Opcional)</span>
              ) : (
                "*"
              )}
            </label>
            <input
              id="nombre"
              type="text"
              required={!isTable}
              placeholder={isTable ? "Ej: Fer / Mesa" : "Nombre completo"}
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
              className="w-full p-3 rounded-xl placeholder:text-muted border border-gold/30 focus:border-gold focus:outline-none bg-[#181818] text-white"
            />
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor="celular" className="font-semibold text-white">
              Celular{" "}
              {isTable ? (
                <span className="text-muted text-[10px]">(Opcional)</span>
              ) : (
                "*"
              )}
            </label>
            <input
              id="celular"
              type="tel"
              required={!isTable}
              placeholder="Ej: 3001234567"
              value={celular}
              onChange={(e) => setCelular(e.target.value)}
              className="w-full p-3 rounded-xl placeholder:text-muted border border-gold/30 focus:border-gold focus:outline-none bg-[#181818] text-white"
            />
          </div>

          {/* DIRECCIÓN Y CELULAR (Condicional si es Domicilio) */}
          {deliveryType === "domicilio" && (
            <>
              <div className="flex flex-col gap-1 animate-in slide-in-from-top-2 duration-200">
                <label htmlFor="direccion" className="font-semibold text-white">
                  Dirección *
                </label>
                <input
                  id="direccion"
                  type="text"
                  required={deliveryType === "domicilio"}
                  placeholder="Ej: Cra 43 # 70-10, Apto 3B"
                  value={direccion}
                  onChange={(e) => setDireccion(e.target.value)}
                  className="w-full p-3 rounded-xl placeholder:text-muted border border-gold/30 focus:border-gold focus:outline-none bg-[#181818] text-white"
                />
              </div>
            </>
          )}

          <div className="mb-4">
            <label className="text-xs font-bold text-gold uppercase block mb-2">
              Método de Pago
            </label>
            <select
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value)}
              className="w-full p-3 rounded-xl bg-[#181818] border border-gold/30 text-white text-sm focus:outline-none focus:border-gold"
            >
              <option value="efectivo">💵 Efectivo (Llevar cambio)</option>
              <option value="nequi">📱 Nequi / Llave Bre-B</option>
              {/* <option value="tarjeta">💳 Tarjeta Débito / Crédito</option> */}
            </select>
          </div>

          {/* COMENTARIOS */}
          <div className="flex flex-col gap-1">
            <label htmlFor="comentarios" className="font-semibold text-white">
              Comentarios adicionales
            </label>
            <textarea
              id="comentarios"
              rows={3}
              placeholder="Ej: Sin cebolla, salsas aparte, tocar el timbre al llegar..."
              value={comentarios}
              onChange={(e) => setComentarios(e.target.value)}
              className="w-full p-3 rounded-xl placeholder:text-muted border border-gold/30 focus:border-gold focus:outline-none bg-[#181818] text-white resize-none"
            />
          </div>

          {/* BOTÓN DE ACCIÓN */}
          <button
            type="submit"
            disabled={isSubmitting || !isOpenNow}
            className="bg-crimson-dark text-cream font-medium tracking-wide uppercase text-xs p-3.5 rounded-xl w-full border border-crimson-dark hover:bg-cream hover:text-crimson-dark transition-all duration-200 shadow-sm cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
          >
            {!isOpenNow
              ? "Cerrado · abrimos 3:00 p. m."
              : isSubmitting
                ? "Enviando pedido…"
                : "Confirmar y Enviar Pedido"}
          </button>
        </form>
      </div>
    </div>
  );
}
