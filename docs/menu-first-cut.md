# Primer corte: menú (catálogo + venta simple)

> **Fase 2:** las escrituras de catálogo/stock están documentadas en [`catalog-writes.md`](./catalog-writes.md).
>
> **Fase 3:** órdenes y mesas están documentadas en [`orders-tables.md`](./orders-tables.md).

## Alcance

- Leer catálogo de staff (categorías, productos, recetas) desde el backend. El mobile consume los endpoints online-first y cae al catálogo local de SQLite si el backend no responde, para no romper el modo offline.
- Crear venta simple: aquí / para llevar, con productos y recetas. Sin domicilio, sin fiado, sin KDS en el backend.
- Reconciliar la venta con el servidor sin bloquear la caja.
- KDS: se queda en Supabase (o como está funcionando).
- El `SyncService` de Supabase sigue sincronizando la venta por ahora.

## Flujo

1. El usuario agrega al carrito y confirma.
2. `SalesService.createSale` guarda la venta e ítems en SQLite local.
3. Si se pide KDS, `OrdersService.createOrderFromMobile` envía la comanda a Supabase. Si falla, la venta ya quedó guardada y se muestra un aviso.
4. Se dispara (sin bloquear) la reconciliación en NestJS con el snapshot local.
5. Si hay diferencias de precio/stock, se muestra una alerta no bloqueante. Si no hay red, la reconciliación se encola y se reintenta después.
6. El `SyncService` existente sincroniza la venta con Supabase.

## Carga del catálogo

1. Al abrir el menú de staff, `useMenu` y `useProductList` piden categorías, productos y recetas al backend.
2. Si hay respuesta, se usa en memoria y no se muestra el aviso de catálogo local.
3. Si el backend no responde, tarda hasta el timeout (8 s) y luego se usa SQLite con el aviso "Sin datos del servidor: mostrando el catálogo local."

## API de NestJS

Base: `https://<app>.onrender.com/api` (local: `http://localhost:3000/api`).

Todas las rutas de `/mobile` requieren `Authorization: Bearer <access_token de Supabase>`.

### `GET /mobile/catalog/categories`

```json
[{ "id": "...", "name": "Bebidas", "updatedAt": "..." }]
```

### `GET /mobile/catalog/products?category_id=<uuid>`

Devuelve productos visibles de menú (`is_visible_menu = true`, `is_supply = false`, no eliminados), con `price`, `cost`, `stock`, `is_visible_menu`/`is_supply` en 0/1 y `sincronizado: 1`.

### `GET /mobile/catalog/recipes`

Devuelve recetas con `ingredients`, `stock` (calculado), `cost`, `maxUnits` y `canPrepare`.

### `POST /mobile/sales/reconcile`

Body:

```json
{
  "saleId": "33333333-3333-4333-8333-333333333333",
  "total": 45.0,
  "items": [
    { "type": "product", "id": "11111111-1111-4111-8111-111111111111", "quantity": 2, "price": 10.0 },
    { "type": "recipe", "id": "22222222-2222-4222-8222-222222222222", "quantity": 1, "price": 20.0 }
  ],
  "clientId": null,
  "paymentMethod": "cash"
}
```

Respuesta:

```json
{
  "saleId": "33333333-3333-4333-8333-333333333333",
  "accepted": true,
  "replayed": false,
  "submittedTotal": 45.0,
  "serverTotal": 47.0,
  "totalDifference": 2.0,
  "warnings": [
    {
      "type": "price_changed",
      "itemId": "11111111-1111-4111-8111-111111111111",
      "name": "Pollo",
      "quantity": 2,
      "submittedPrice": 10.0,
      "serverPrice": 12.0,
      "priceDifference": -2.0,
      "message": "El precio de Pollo cambió."
    }
  ],
  "reconciledAt": "2026-12-02T18:00:00.000Z"
}
```

Tipos de advertencia:

- `unavailable`: el producto/receta ya no existe o está eliminado.
- `price_changed`: el precio unitario actual difiere del snapshot local.
- `out_of_stock`: el stock actual es menor que la cantidad pedida.

El endpoint es idempotente por `saleId`: si ya existe una reconciliación, devuelve la anterior con `replayed: true`.

## Política de precio/stock

- La venta se cobra con el snapshot local; no se bloquea la caja.
- El backend no modifica la venta ni el stock en este corte.
- El backend guarda una fila en `public.sale_reconciliations` con el payload, el snapshot del servidor y las advertencias.
- Al recibir advertencias, el mobile muestra un resumen. La revisión humana es posterior; el aviso es claro sobre qué cambió y cuánto faltó.

## Cola offline

- `PendingReconciliations` guarda en AsyncStorage las reconciliaciones que no se pudieron enviar.
- Se intenta vaciar al arrancar la app y al recuperar conexión (`AppBootstrap` + `NetInfo`).
- La reconciliación es idempotente por `saleId`, así que reintentar es seguro.
- Si el backend responde 4xx permanente, hoy se sigue encolando; mejorar ese caso está en el backlog.

## KDS

- Queda en Supabase con `OrdersService.createOrderFromMobile`.
- La venta local ya se guardó; si el KDS falla, se avisa y la venta sigue siendo válida.
- Pasar KDS al backend cuando la sync de ventas esté firme.

## Migración SQL necesaria

Aplicar:

`supabase/migrations/20261202180000_create_sale_reconciliations.sql`

Crea `public.sale_reconciliations` (por `sale_id` único, snapshot, advertencias y total del servidor).

## Variables de entorno

Backend:

- `DATABASE_URL` (Postgres de Supabase; SSL).
- `SUPABASE_URL` (para el JWKS) **o** `SUPABASE_JWT_SECRET` (si el proyecto usa clave simétrica).
- Opcionales: `SUPABASE_JWT_ISSUER`, `SUPABASE_JWT_AUDIENCE` (por defecto `authenticated`), `DB_SSL`, `CORS_ORIGIN`, `PORT`.

Mobile:

- `EXPO_PUBLIC_API_URL` (por ejemplo `https://<app>.onrender.com/api`).

## Comparación con el comportamiento local

El spike reutiliza los mismos tipos y filtros que el lector local de SQLite:

- **Categorías:** todas las categorías no eliminadas, ordenadas por nombre. Igual que `CategoriesService.getAll`.
- **Productos:** `deleted_at IS NULL`, `is_visible_menu = true`, `is_supply = false`, opcionalmente filtrados por `category_id`. El backend los devuelve ordenados por nombre y con `sincronizado: 1` y `server_updated_at`.
- **Recetas:** todas las recetas no eliminadas, con ingredientes, `cost`, `stock` calculado, `maxUnits` y `canPrepare` calculados en el servidor.

Diferencias conocidas frente al comportamiento local:

1. Una receta **sin ingredientes** se marca `canPrepare: false` en el backend; el cálculo local la consideraba disponible (`[].every(...)` es `true`). Es una mejora deliberada (no se puede preparar un plato sin ingredientes), pero conviene confirmarlo con el equipo.
2. El backend no escribe el catálogo en SQLite. El móvil usa la respuesta del servidor en memoria; si no hay red, sigue usando el último catálogo local. No se mezclan fuentes en la misma lista.
3. El orden de los productos cambia (el backend ordena por nombre; SQLite no garantiza un orden). La UI no depende del orden.

## Pruebas manuales del spike de catálogo

1. **Online:** abrir el menú de staff. Deben cargarse categorías, productos y recetas desde el backend y **no** debe aparecer el aviso de catálogo local.
2. **Offline:** activar modo avión y reabrir/el refrescar el menú. Debe cargar el catálogo local y aparecer el aviso "Sin datos del servidor: mostrando el catálogo local."
3. **Filtro por categoría:** seleccionar una categoría y verificar que solo aparecen productos/recetas de esa categoría (las recetas se filtran por `category_id`).
4. **Búsqueda:** buscar por nombre y verificar que filtran productos y recetas.
5. **Comparación de precios/stock:** comparar algunos productos y recetas con el catálogo local/Supabase. Los precios deben coincidir; el stock de recetas debe coincidir con el cálculo por ingredientes.
6. **Refresh:** hacer pull-to-refresh y verificar que la lista se reemplaza con la respuesta del servidor (sin duplicar ni perder ítems).
7. **UUID inválido:** con un token válido, `GET /mobile/catalog/products?category_id=not-a-uuid` debe devolver `400` (validación del DTO), no `500`.
8. **Offline tras cambios en el servidor:** modificar un precio/stock en Supabase, salir y entrar al menú en modo online; el catálogo debe reflejar el cambio. Luego repetir en modo offline y verificar que se usa el último catálogo local.

## Pruebas manuales de reconciliación de ventas

1. Modo avión: abrir menú, agregar productos, crear venta. Debe funcionar local y mostrar el aviso de reconciliación pendiente.
2. Recibir red: la reconciliación pendiente se envía; si hay cambios de precio/stock, aparece la alerta de revisión.
3. Crear la misma venta dos veces (replay): no debe duplicar la reconciliación (`replayed: true`).
4. Cambiar un precio en Supabase y crear una venta offline: al reconciliar, debe aparecer `price_changed`.
5. Agotar un producto y crear una venta offline con ese producto: debe aparecer `out_of_stock`.
6. Verificar que la venta sigue en SQLite y que el `SyncService` la sube a Supabase como antes.

## Limitaciones de este corte

- El backend no reemplaza el sync de Supabase para ventas.
- El backend no modifica stock ni totales de venta: solo reconcilia y registra.
- El catálogo del mobile se lee del backend online-first y del local en offline; el backend no escribe el catálogo en SQLite.
- El endpoint `/mobile/me` no está implementado (queda para la fase 0 de base y auditoría).
- No hay refresh automático de token en el cliente API.
