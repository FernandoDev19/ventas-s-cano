# 🐛 BUGS ENCONTRADOS Y SOLUCIONES

## BUG #1: Categoría no se selecciona automáticamente al crear producto

**Ubicación:** `CreateProductModal.tsx` y `CategoriesModal.tsx`

**Problema:**

- Cuando creas una nueva categoría desde `CreateProductModal`, la categoría creada NO se selecciona automáticamente en el select
- El modal se cierra pero `categoryId` sigue siendo `null`

**Causa Raíz:**

```typescript
// En CreateProductModal.tsx línea ~40
const handleClose = () => {
  reset(); // ❌ Esto limpia el categoryId también
  onClose();
};

// En CategoriesModal.tsx línea ~53
const handleSave = async () => {
  // ...
  onCreated(category.id); // ✅ Pasa el ID
  reset(); // ❌ Pero luego limpia todo
};
```

---

## BUG #2: Las recetas (recipes) NO se guardan en sale_products

**Ubicación:** `CartModal.tsx` y `sales.service.ts`

**Problema:**

- Cuando vendes una receta, se descuenta el stock correctamente
- PERO en la tabla `sale_products` NO aparece el registro de la receta vendida
- En `SaleDetailModal` no se ve qué recetas se vendieron, solo productos

**Causa Raíz:**

```typescript
// En CartModal.tsx línea ~122
const handleCheckout = async (sale: SaleType, order: OrderItem[]) => {
  const productItems = order.filter((i) => i.type === "product");
  const recipeItems = order.filter((i) => i.type === "recipe");

  const productsToSave = productItems.map(/* ... */).filter(Boolean);

  // ❌ LAS RECETAS NO SE GUARDAN EN sale_products
  await SalesService.createSale(sale, productsToSave);

  // ✅ Solo se descuenta el stock de ingredientes
  for (const item of recipeItems) {
    if (item.type !== "recipe") continue;
    await RecipesService.deductStock(item.recipe.id!, item.quantity);
  }
};
```

**Solución propuesta:**
Las recetas deben guardarse en `sale_products` como si fueran productos, usando un `product_id` especial (la receta misma como un "pseudo-producto").

---

## BUG #3: Sincronización incompleta con Supabase

**Ubicación:** `sync.service.ts`, `sales.service.ts`, `recipes.service.ts`

**Problemas encontrados:**

### 3A: Las recetas vendidas no se sincronizan

```typescript
// Si una receta se vende pero no está en sale_products,
// Supabase nunca sabrá qué recetas se vendieron
// Falta una tabla intermedia o campo en sale_products
```

### 3B: Los cambios de stock de recetas no se rastrean

```typescript
// En recipes.service.ts línea ~165
deductStock: async (recipeId: string, units: number = 1) => {
  // ✅ Descuenta stock de ingredientes localmente
  // ❌ Pero no hay un "audit trail" de qué recetas se vendieron
  // Supabase solo verá los cambios de stock de productos
};
```

### 3C: Falta sincronización de ingredientes usados

```typescript
// No hay tabla 'recipe_usage' o similar que registre:
// - Cuándo se vendió una receta
// - Qué ingredientes se usaron
// - En qué cantidad
```

---

## BUG #4: Falta compartición de QR del menú

**Ubicación:** `index.tsx` (tabs/(menu))

**Problema:**

- No hay botón para compartir el QR del menú
- El código QR genera un enlace pero no se puede compartir

---

## 📋 RESUMEN DE PROBLEMAS

| Bug                                   | Severidad | Afecta               | Solución                                |
| ------------------------------------- | --------- | -------------------- | --------------------------------------- |
| #1 - Categoría no se selecciona       | 🔴 Alta   | UX de crear producto | Pasar ID a parent component             |
| #2 - Recetas no en sale_products      | 🔴 Alta   | Reportes, historial  | Guardar recetas como "pseudo-productos" |
| #3A - Recetas no se sincronizan       | 🔴 Alta   | Sync con Supabase    | Crear registro en sale_products         |
| #3B - No hay audit de recetas         | 🟡 Media  | Analytics            | Crear tabla intermedia                  |
| #3C - Falta historial de ingredientes | 🟡 Media  | Trazabilidad         | Crear tabla recipe_usage                |
| #4 - Sin QR compartible               | 🟡 Media  | Promoción            | Agregar modal con QR                    |
