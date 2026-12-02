import CartButton from "./CartButton";
import CartItem from "./CartItem";
import CartTotal from "./CartTotal";
import { useCartStore } from "../../store/cart.store";
import { MenuService, type MenuExtendedItem } from "../../services/menu.service";
import { useEffect, useRef, useState } from "react";

type Props = {
  categories: { id: string; name: string }[];
  popularKeys: string[];
  allowNoStock: boolean;
};

export default function Cart({ categories, popularKeys, allowNoStock }: Props) {
  const { closeCart, openCheckout, isCartOpen, addItem } = useCartStore();
  const items = useCartStore((state) => state.items);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [menuItems, setMenuItems] = useState<MenuExtendedItem[]>([]);

  useEffect(() => {
    MenuService.getMenu().then(setMenuItems);
  }, []);

 useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (isCartOpen) {
      dialog.showModal(); 
      document.body.style.overflow = "hidden";
    } else {
      dialog.close();
      document.body.style.overflow = "";
    }

    const handleNativeClose = () => {
      document.body.style.overflow = "";
      if (isCartOpen) {
        closeCart();
      }
    };

    dialog.addEventListener("close", handleNativeClose);
    dialog.addEventListener("cancel", handleNativeClose);
    return () => {
      dialog.removeEventListener("close", handleNativeClose);
      dialog.removeEventListener("cancel", handleNativeClose);
    };
  }, [isCartOpen, closeCart]);

  const handleConfirm = () => {
    closeCart();
    openCheckout();
  };

  const startY = useRef(0);

  const handleTouchStart = (e: React.TouchEvent) => {
    startY.current = e.touches[0].clientY;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    const endY = e.changedTouches[0].clientY;
    const distance = endY - startY.current;

    if (distance > 100) {
      closeCart();
    }
  };

  const beverageCategoryIds = new Set(
    categories
      .filter((category) => category.name.toLowerCase() === "bebidas")
      .map((category) => category.id),
  );
  const suggestions = menuItems
    .filter((menuItem) => {
      const alreadyInCart = items.some(
        (item) =>
          String(item.id) === menuItem.id &&
          (item.type === "recipe") === menuItem.is_recipe,
      );
      const key = `${menuItem.is_recipe ? "recipe" : "product"}-${menuItem.id}`;
      return (
        !alreadyInCart &&
        (allowNoStock || menuItem.stock > 0) &&
        (beverageCategoryIds.has(menuItem.category_id) ||
          popularKeys.includes(key))
      );
    })
    .slice(0, 3);

  const CartContent = (
    <div className="lg:w-[400px] bg-[#181818] p-6 rounded-xl h-max md:sticky md:top-4 border border-gold/15 shadow-[0_8px_30px_rgb(0,0,0,0.04)] w-full">
      <h2 className="font-playfair text-xl font-bold mb-6 text-gold border-b border-gold/15 pb-3">
        Tu Pedido{" "}
        <span className="text-gold">
          ({items.reduce((a, i) => a + i.quantity, 0)})
        </span>
      </h2>

      {items.length === 0 ? (
        <div className="flex flex-col items-center gap-3 py-10">
          <div className="text-5xl animate-bounce">🛒</div>
          <p className="text-muted text-center text-sm font-medium">
            ¿Ajá, y qué vas a pedir? <br />
            Tu carrito está vacío.
          </p>
        </div>
      ) : (
        <>
          <div className="max-h-[calc(100vh-24rem)] overflow-y-auto pr-1 flex flex-col gap-1">
            {items.map((item) => (
              <CartItem key={`${item.type}-${item.id}`} item={item} />
            ))}
          </div>

          <CartTotal />

          {suggestions.length > 0 && (
            <div className="mt-4">
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted">
                También te puede gustar
              </p>
              <div className="flex flex-wrap gap-2">
                {suggestions.map((item) => (
                  <button
                    key={`${item.is_recipe ? "recipe" : "product"}-${item.id}`}
                    type="button"
                    onClick={() =>
                      addItem({
                        id: item.id,
                        type: item.is_recipe ? "recipe" : "product",
                        name: item.name,
                        price: item.price,
                        stock: item.stock,
                        allowNoStock,
                        image_url: item.image_url,
                      })
                    }
                    className="rounded-lg border border-gold/30 px-3 py-2 text-xs font-semibold text-gold hover:bg-gold/10"
                  >
                    + {item.name} ${item.price.toLocaleString("es-CO")}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="mt-4">
            <CartButton text="Confirmar Pedido" onClick={handleConfirm} />
          </div>
        </>
      )}
    </div>
  );

  return (
    <>
      {CartContent}
      
      {/* 3. EN MÓVIL: Envolvemos el mismo contenido dentro del modal nativo deslizante */}
      <dialog
        ref={dialogRef}
        onClose={closeCart}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        className="lg:hidden fixed bottom-0 left-0 w-full h-screen bg-black/60 flex items-end z-50 backdrop-blur-xs open:flex backdrop:bg-transparent border-0 p-0 m-0 max-w-full max-h-full"
      >
        <div className="bg-background w-full rounded-t-2xl p-4 max-h-[85vh] overflow-y-auto flex flex-col relative animate-in slide-in-from-bottom duration-200">
          <div
            className="w-12 h-1 bg-neutral-300 rounded-full mx-auto mb-4 cursor-pointer"
            onClick={closeCart}
          />
          {CartContent}
        </div>
      </dialog>
    </>
  );
}
