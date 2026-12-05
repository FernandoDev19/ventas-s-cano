# Fase 2: escrituras de catálogo y stock

## Alcance

El backend expone escrituras para el catálogo de staff:

- CRUD de categorías.
- CRUD de productos (incluye alta, edición, borrado lógico y ajuste de stock).
- CRUD de recetas (alta, edición con reemplazo de ingredientes y borrado lógico).

El mobile **todavía no usa estos endpoints**: sigue escribiendo en SQLite y sincronizando con Supabase mediante `SyncService`. Esta fase deja la API lista y validada para la migración de escrituras/sync de la fase 6.

## Reglas de rol

| Operación | admin | cashier | kitchen |
| --- | --- | --- | --- |
| Categorías: crear/editar/eliminar | ✅ | ❌ | ❌ |
| Productos: crear/editar/eliminar | ✅ | ❌ | ❌ |
| Ajuste de stock de producto | ✅ | ✅ | ❌ |
| Recetas: crear/editar/eliminar | ✅ | ❌ | ❌ |
| Leer catálogo | ✅ | ✅ | ✅ |

La base de datos también aplica estas reglas en Supabase (RLS + trigger de cashier), pero el backend las valida explícitamente porque se conecta con un rol que salta RLS.

- `admin`: escribe todo el catálogo.
- `cashier`: solo ajusta `stock` de productos, nunca precio, costo, categoría, visibilidad ni recetas.
- `kitchen`: solo lee.

## Endpoints

Base: `https://<app>.onrender.com/api` (local: `http://localhost:3000/api`).

Todas las rutas requieren `Authorization: Bearer <access_token de Supabase>`.

### Categorías

#### `POST /mobile/catalog/categories`

Body:

```json
{ "name": "Bebidas" }
```

Respuesta `201`:

```json
{
  "id": "11111111-1111-4111-8111-111111111111",
  "name": "Bebidas",
  "updated_at": "2026-12-03T12:00:00.000Z",
  "server_updated_at": "2026-12-03T12:00:00.000Z"
}
```

#### `PATCH /mobile/catalog/categories/:id`

Body:

```json
{ "name": "Jugos" }
```

#### `DELETE /mobile/catalog/categories/:id`

Borrado lógico. Falla con `409` si la categoría tiene productos o recetas activos.

### Productos

#### `POST /mobile/catalog/products`

Body:

```json
{
  "name": "Pollo",
  "price": 10.0,
  "cost": 2.5,
  "stock": 5,
  "category_id": "11111111-1111-4111-8111-111111111111",
  "image_url": null,
  "is_visible_menu": true,
  "is_supply": false
}
```

- `id` es opcional; si se envía, se usa para mantener el mismo ID en SQLite/Supabase (útil para la fase 6 offline-first).
- Un producto no `is_supply` debe tener `price > 0`. Un insumo (`is_supply: true`) puede tener `price: 0`.
- `stock` no puede ser negativo.

#### `PATCH /mobile/catalog/products/:id`

Body parcial. Se pueden enviar cualquiera de: `name`, `price`, `cost`, `stock`, `category_id`, `image_url` (usa `null` para limpiar), `is_visible_menu`, `is_supply`.

Si cambias a `is_supply: false`, el producto debe terminar con `price > 0`.

#### `PATCH /mobile/catalog/products/:id/stock`

Body (envía **una** de las dos opciones):

```json
{ "delta": 2 }
```

o:

```json
{ "stock": 10 }
```

- `delta` es relativo y es el recomendado para ajustes concurrentes.
- `stock` es absoluto.
- El resultado no puede ser negativo.
- `admin` y `cashier` pueden usarlo.

#### `DELETE /mobile/catalog/products/:id`

Borrado lógico. Falla con `409` si el producto aparece en ingredientes de recetas activas.

### Recetas

#### `POST /mobile/catalog/recipes`

Body:

```json
{
  "name": "Combo",
  "description": "Combo de pollo",
  "selling_price": 22.0,
  "category_id": "11111111-1111-4111-8111-111111111111",
  "image_url": null,
  "ingredients": [
    { "product_id": "22222222-2222-4222-8222-222222222222", "quantity": 2 }
  ]
}
```

- Debe tener al menos un ingrediente.
- No se permiten ingredientes repetidos por `product_id`.
- Los productos deben existir y no estar eliminados.
- `id` y `id` de cada ingrediente son opcionales; si se envían, se preservan.

#### `PATCH /mobile/catalog/recipes/:id`

Body parcial. Si se envía `ingredients`, se reemplaza la lista:

- los ingredientes que ya no están se marcan como eliminados lógicamente,
- los que cambian de cantidad se actualizan,
- los nuevos se insertan.

Se preservan los IDs existentes. `category_id: null` deja la receta sin categoría.

#### `DELETE /mobile/catalog/recipes/:id`

Borrado lógico de la receta y de sus ingredientes activos.

## Validación e integridad

- Nombres de categoría únicos (sin distinguir mayúsculas) entre filas no eliminadas.
- Producto: categoría existente y no eliminada; precio/costos/stock no negativos; precio > 0 si no es insumo.
- Receta: al menos un ingrediente, sin productos repetidos, productos existentes y no eliminados, precio de venta > 0.
- Stock: no negativo; el ajuste usa `SELECT ... FOR UPDATE` para evitar condiciones de carrera.
- Borrado lógico de producto bloqueado si está en recetas activas.
- Borrado lógico de categoría bloqueado si tiene productos o recetas activos.
- Todas las operaciones de múltiples tablas (receta + ingredientes, borrado de producto/categoría) usan transacción.
- Los `POST` con `id` enviado son idempotentes: si el registro ya existe, se devuelve el existente en lugar de crear otro.

## Pruebas manuales

1. **Admin crea categoría/producto/receta** y aparece en `GET /mobile/catalog/...`.
2. **Cashier ajusta stock** con `delta` y con `stock`; el stock no baja de 0.
3. **Kitchen** recibe `403` en cualquier escritura.
4. **Cashier** intenta cambiar precio/categoría con `PATCH /products/:id`; recibe `403` (el endpoint es admin-only).
5. **Validaciones:** nombre duplicado de categoría, producto sin categoría, precio 0 en no-supply, receta sin ingredientes, ingrediente repetido, producto inexistente en ingredientes, stock negativo.
6. **Borrados:** no se puede borrar un producto usado en una receta activa ni una categoría con contenido; se hace borrado lógico y desaparecen del catálogo.
7. **Transacción:** si falla la inserción de un ingrediente, la receta no queda a medias.
8. **Concurrencia:** dos ajustes de stock simultáneos no pierden operaciones (el `FOR UPDATE` serializa el cálculo).

## Relación con la fase 6

- La fase 6 migra las escrituras del mobile a estos endpoints online-first, con fallback a SQLite/Supabase cuando no hay red.
- Mientras tanto, `SyncService` sigue siendo el camino de escritura del mobile; no se desactiva sin una alternativa probada.
- La decisión de política de precio/stock al sincronizar (quién manda y cómo se avisa al cajero) queda para la fase 6, reutilizando las advertencias de reconciliación ya implementadas.