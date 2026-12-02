import { useState } from "react";
import { loadOrders } from "../lib/customer.storage";
import { MenuService } from "../services/menu.service";
import { useCartStore } from "../store/cart.store";

export default function RecentOrders({
  allowNoStock,
}: {
  allowNoStock: boolean;
}) {
  const [orders] = useState(loadOrders);
  const addItem = useCartStore((s) => s.addItem);
  const openCart = useCartStore((s) => s.openCart);
  if (!orders.length) return null;
  const last = orders[0];

  const repeat = async () => {
    const menu = await MenuService.getMenu(); // datos frescos (precio y stock actuales)
    for (const it of last.items) {
      const fresh = menu.find((m) => m.id === it.id && m.is_recipe === (it.type === "recipe"));
      if (!fresh || (!allowNoStock && fresh.stock <= 0)) continue;
      for (let i = 0; i < it.quantity; i++)
        addItem({
          id: fresh.id,
          type: it.type,
          name: fresh.name,
          price: fresh.price,
          stock: fresh.stock,
          allowNoStock,
          image_url: fresh.image_url,
        });
    }
    openCart();
  };

  return (
    <button onClick={repeat} className="w-full mb-4 p-3 rounded-xl border border-gold/30 bg-[#181818] text-gold text-sm font-semibold text-left cursor-pointer hover:bg-gold/10">
      🔁 Pedir lo de siempre ({last.items.map((i) => `${i.quantity}x ${i.name}`).join(", ")})
    </button>
  );
}