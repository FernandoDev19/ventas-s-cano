# Fase 4: caja y ventas

## Alcance

El backend expone operaciones de caja y ventas para staff:

- **Ventas:** crear (idempotente, con descuento de stock), listar/obtener, editar con ajuste de stock, cancelar con devolución de stock y cobrar fiados.
- **Deliveries:** crear desde una venta, listar/obtener, despachar, marcar entregado (con liquidación opcional), liquidar cobro y cancelar (anula la venta y devuelve stock).
- **Turnos de caja:** abrir, obtener el abierto, historial de cierres, obtener un turno y cerrar con arqueo.
- **Movimientos de caja:** registrar y listar entradas/salidas por turno.

El mobile **todavía no usa estos endpoints**: sigue escribiendo y leyendo en Supabase mediante `SyncService`. La migración de escrituras/lecturas y la consolidación de la cola de sync son fase 6.

## Roles

| Operación | admin | cashier | kitchen |
| --- | --- | --- | --- |
| Crear/editar/cancelar/cobrar ventas | ✅ | ✅ | ❌ |
| Listar/obtener ventas | ✅ | ✅ | ❌ |
| Crear/despachar/entregar/liquidar/cancelar domicilios | ✅ | ✅ | ❌ |
| Listar/obtener domicilios | ✅ | ✅ | ❌ |
| Abrir/cerrar turnos y ver historial | ✅ | ✅ | ❌ |
| Registrar/ver movimientos de caja | ✅ | ✅ | ❌ |

La cocina no toca caja ni ventas: recibe `403` en todos estos endpoints (además del guard de roles).

## Endpoints

Base: `https://<app>.onrender.com/api` (local: `http://localhost:3000/api`).

Todas las rutas requieren `Authorization: Bearer <access_token de Supabase>`.

### Ventas

#### `POST /mobile/sales`

Crea una venta y descuenta stock. Requiere un turno de caja abierto.

Body:

```json
{
  "saleId": "44444444-4444-4444-8444-444444444444",
  "items": [
    { "type": "product", "id": "11111111-1111-4111-8111-111111111111", "quantity": 2, "price": 10.0 },
    { "type": "recipe", "id": "22222222-2222-4222-8222-222222222222", "quantity": 1, "price": 20.0 }
  ],
  "deliveryFee": 0,
  "total": 40.0,
  "paymentMethod": "cash",
  "clientId": null,
  "isDebt": false,
  "debtAmount": 0,
  "debtDate": null,
  "note": "Para llevar"
}
```

- `saleId` es opcional; si se envía y ya existe, se devuelve la venta existente (idempotente). Si se omite, se genera UUID.
- `items`: 1-50 ítems, sin duplicados por `type`+`id`, cantidad 1-1000, precio >= 0.
- `total` es opcional y se valida contra el total calculado (`sum(precio * cantidad) + deliveryFee`). Si no coincide, `400`.
- `deliveryFee` por defecto `0`.
- `paymentMethod` por defecto `cash`.
- `isDebt` por defecto `false`. Si es `true` y no viene `debtAmount`, se usa el total.
- `debtAmount` no puede ser mayor al total.
- La venta se rechaza con `409` si no hay turno abierto.
- Valida stock de producto y de receta (ingredientes). Un producto `is_supply` no se puede vender como producto. Una receta sin ingredientes se rechaza.
- Respuesta: `SaleResponse` con los ítems y el cliente.

#### `GET /mobile/sales?from=YYYY-MM-DD&to=YYYY-MM-DD&status=active|cancelled&limit=50&offset=0`

Lista ventas ordenadas por `created_at DESC`. `from`/`to` son fechas inclusivas (por día). `status` filtra activas o canceladas. Por defecto `limit=50`, `offset=0`.

#### `GET /mobile/sales/:id`

Devuelve la venta con ítems y cliente. `404` si no existe o está eliminada.

#### `PATCH /mobile/sales/:id`

Edición parcial. Campos: `items` (reemplaza la lista), `deliveryFee`, `total` (validación), `paymentMethod`, `note`, `isDebt`, `debtAmount`, `debtDate` (`null` para limpiar), `clientId` (`null` para limpiar), `editReason`.

- Si envía `items`, restaura el stock de los ítems anteriores, reemplaza los ítems y descuenta el stock nuevo.
- Recalcula el total como `sum(precio * cantidad) + deliveryFee`.
- Si la venta era fiada y no envía `debtAmount`, el fiado pasa al nuevo total.
- Rechaza ventas canceladas (`409`) y ediciones sin campos (`400`).

#### `POST /mobile/sales/:id/cancel`

Cancela la venta, devuelve el stock de productos e ingredientes y marca la venta como `cancelled` con `cancelReason`.

Body: `{ "reason": "Cliente pidió" }` (opcional).

Rechaza una venta ya cancelada (`409`).

#### `POST /mobile/sales/:id/pay`

Cobra el saldo de fiado de una venta. Requiere turno abierto.

Body: `{ "paymentMethod": "efectivo" | "nequi" | ... }`.

- Marca `is_debt = false`, `debt_amount = 0` y actualiza `payment_method`.
- Si había `debt_amount > 0`, registra un movimiento de caja `entry` en el turno abierto (`Cobro fiado #...` o `Cobro contraentrega #...`).
- Rechaza ventas sin saldo de fiado (`409`) o sin turno abierto (`409`).

### Deliveries

#### `POST /mobile/deliveries`

Crea un domicilio para una venta activa. Idempotente por `id` (si se envía) o por `saleId` (una sola entrega activa por venta).

Body:

```json
{
  "id": "66666666-6666-4666-8666-666666666666",
  "saleId": "44444444-4444-4444-8444-444444444444",
  "customerName": "Cliente",
  "customerPhone": "3001234567",
  "address": "Calle 1",
  "neighborhood": "Centro",
  "tip": 2.0,
  "collectMode": "contraentrega",
  "payMethod": "efectivo",
  "cashGiven": null,
  "notes": "Dejar en la portería",
  "orderId": null
}
```

- `collectMode`: `pagado` | `contraentrega` | `fiado`.
- La venta no puede estar cancelada (`409`).
- Respuesta: `DeliveryResponse` con los datos de la venta (`total`, `deliveryFee`, `isDebt`, `saleNote`).

#### `GET /mobile/deliveries?status=pendiente&limit=50&offset=0`

Lista domicilios con la información de la venta, ordenados por `created_at DESC`.

#### `GET /mobile/deliveries/:id`

Devuelve el domicilio con la información de la venta.

#### `POST /mobile/deliveries/:id/dispatch`

Dispacha un domicilio `pendiente`. Body: `{ "courier": "Nombre" }`. Cambia a `en_camino` y setea `dispatched_at`.

#### `POST /mobile/deliveries/:id/delivered`

Marca un domicilio `en_camino` como `entregado`. Body opcional:

```json
{ "settleMethod": "efectivo" }
```

- Sin `settleMethod`: solo cambia el estado y setea `delivered_at`.
- Con `settleMethod`: además liquida el cobro. Si es `contraentrega` y la venta está fiada, marca la venta como pagada y registra el movimiento de caja; en cualquier caso setea `cash_settled = true`.

#### `POST /mobile/deliveries/:id/settle`

Liquida el cobro de un domicilio `entregado` y aún no cobrado, solo si es `contraentrega`. Body: `{ "method": "efectivo" | "nequi" }`.

- Si la venta está fiada, la marca como pagada.
- Setea `cash_settled = true`.

#### `POST /mobile/deliveries/:id/cancel`

Cancela un domicilio `pendiente` o `en_camino`. Body: `{ "reason": "Cliente canceló" }`.

- Anula la venta (devuelve stock) y cancela la orden asociada si existe y aún no está entregada/cancelada.
- Rechaza domicilios `entregado` o ya `cancelado` (`409`).

### Turnos de caja

#### `POST /mobile/shifts`

Abre un turno. Body: `{ "openingBalance": 100.0, "notes": "Efectivo + cheques" }`.

- Rechaza con `409` si ya existe un turno abierto.
- Respuesta: `CashierShiftResponse` con los totales del turno recién abierto.

#### `GET /mobile/shifts/current`

Devuelve el turno abierto con sus totales, o `null` si no hay.

#### `GET /mobile/shifts?limit=30&date=YYYY-MM-DD`

Lista turnos cerrados, más recientes primero. Con `date`, solo los cierres de ese día de apertura.

#### `GET /mobile/shifts/:id`

Devuelve un turno con sus totales.

#### `POST /mobile/shifts/:id/close`

Cierra un turno abierto. Body:

```json
{
  "actual": { "cash": 140.0, "nequi": 0.0 },
  "notes": "Arqueo"
}
```

- Si el turno ya está cerrado, devuelve el turno existente con `replayed: true` (idempotente).
- Calcula los totales, el total contado y la diferencia, guarda el resumen en `summary` y devuelve el turno cerrado.

### Movimientos de caja

#### `POST /mobile/shifts/:id/movements`

Registra un movimiento en un turno abierto. Body:

```json
{
  "type": "entry" | "exit",
  "description": "Compra de hielo",
  "amount": 50.0,
  "notes": "Optional",
  "method": "efectivo" | "nequi"
}
```

- `amount` > 0. `method` por defecto `efectivo`.
- Rechaza turnos inexistentes (`404`) o cerrados (`409`).

#### `GET /mobile/shifts/:id/movements?limit=50&offset=0`

Lista los movimientos del turno en orden cronológico.

## Totales de turno

Los totales replican la lógica local del móvil:

- **Ventas** en el rango `[inicio, fin]` del turno (excluyendo canceladas y eliminadas):
  - `gross`: suma de `total`.
  - `fiado`: `debt_amount` de ventas fiadas (no contraentrega).
  - `route`: `debt_amount` de contraentregas.
  - `cash` / `nequi` / `other`: lo efectivamente cobrado por método (`total - debt_amount` si es fiado).
- **Gastos** pagados del turno (por `shift_id` o, si no lo tiene, con `updated_at` en el rango), excluyendo `kind = 'consumo'`:
  - `cashExpenses`, `nequiExpenses`, `otherExpenses` por `payment_method`.
- **Movimientos** del turno: suma de `entry` menos `exit` por `method`.
- **Esperado**:
  - `expectedCash = opening_balance + cashSales + cashMovementsNet - cashExpenses`
  - `expectedNequi = nequiSales + nequiMovementsNet - nequiExpenses`
  - `expectedTotal = expectedCash + expectedNequi + otherSales - otherExpenses + inRoute`
- **Cierre**:
  - `counted = actual.cash + actual.nequi + (otherSales - otherExpenses) + inRoute`
  - `difference = counted - expectedTotal`
  - `dCash = actual.cash - expectedCash`
  - `dNequi = actual.nequi - expectedNequi`

## Validación e integridad

- Stock: no negativo; la venta valida producto y receta antes de descontar. El ajuste de stock usa `FOR UPDATE` sobre los productos para evitar condiciones de carrera.
- Recetas: al menos un ingrediente, sin duplicados, productos existentes y no eliminados.
- Idempotencia: `saleId` en ventas; `id` o `saleId` en domicilios; cierre de turno repetido devuelve el turno existente.
- Transacciones: creación/edición/cancelación de ventas, creación/estado de domicilios, cierre de turno y movimientos.
- `FOR UPDATE` sobre la venta, el domicilio y el turno cuando se modifican.
- Borrado lógico: las ventas canceladas y los ítems anulados se marcan con `status = 'cancelled'` / `deleted_at`; no se borran filas.
- Los totales se calculan en el servidor a partir de las filas, no se confían en el cliente.

## Pruebas manuales

1. **Venta online:** con turno abierto, crear venta con producto y receta; verifica stock y total.
2. **Sin turno:** crear venta sin turno abierto → `409`.
3. **Stock insuficiente:** vender más de lo disponible → `400` y no se crea la venta.
4. **Idempotencia:** reenviar la misma creación con el mismo `saleId` → una sola venta.
5. **Edición:** editar cantidades; el stock anterior se devuelve y el nuevo se descuenta.
6. **Cancelación:** cancelar una venta; el stock vuelve y la venta queda `cancelled`.
7. **Fiado:** crear fiado, cobrarlo; se registra el movimiento de caja y la venta queda pagada.
8. **Domicilio:** crear, despachar, entregar sin liquidar, luego liquidar; la venta fiada se cobra al liquidar.
9. **Cancelar domicilio:** un domicilio en ruta se cancela, se anula la venta, se devuelve el stock y se cancela la orden.
10. **Turno:** abrir, registrar movimientos, vender, cerrar con arqueo; verificar `expectedTotal`, `actualTotal` y `difference`.
11. **Cierre repetido:** cerrar dos veces el mismo turno → una sola vez, con `replayed: true`.
12. **Roles:** kitchen recibe `403` en todos los endpoints de caja/ventas.

## Relación con la fase 6

- La fase 6 migra el mobile a estos endpoints online-first, con fallback local/Supabase y cola de reconciliación.
- Mientras tanto, `SalesService`, `DeliveriesService` y `CashierService` del mobile siguen usando Supabase; no se desactivan sin una alternativa probada.
- La política de precio/stock al sincronizar (quién manda y cómo se avisa al cajero) queda para la fase 6, reutilizando las advertencias de reconciliación.
- El backend no modifica el catálogo ni las órdenes de KDS en esta fase; solo ventas, domicilios, turnos y movimientos.