# Fase 3: órdenes y mesas

## Alcance

El backend expone operaciones de órdenes y mesas para staff:

- Crear pedido (idempotente, transacción, validación de stock y ocupación de mesa).
- Listar/obtener pedidos con ítems para KDS y caja.
- Cambiar estado del pedido con máquina de estados y permisos.
- Actualizar `kitchen_status` y `cashier_status`.
- Solicitud de servicio de mesa y CRUD básico de estado de mesas.

El mobile **todavía no usa estos endpoints**: sigue leyendo/escribiendo órdenes y mesas en Supabase. La migración de sync es fase 6.

## Roles

| Operación | admin | cashier | kitchen |
| --- | --- | --- | --- |
| Crear pedido | ✅ | ✅ | ❌ |
| Listar/obtener pedidos | ✅ | ✅ | ✅ |
| Cambiar estado del pedido | ✅ | ✅ | limitado |
| `kitchen_status` | ✅ | ✅ | ✅ |
| `cashier_status` | ✅ | ✅ | ❌ |
| Solicitud de servicio de mesa | ✅ | ✅ | ❌ |
| Listar/editar mesas | ✅ | ✅ | ❌ |

## Endpoints

Base: `https://<app>.onrender.com/api` (local: `http://localhost:3000/api`).

Todas las rutas requieren `Authorization: Bearer <access_token de Supabase>`.

### Crear pedido

`POST /mobile/orders`

Body: mismo `CreateOrderDto` que el menú público, más `origin` opcional (`caja` | `qr_cliente`). Para pedidos de staff se envía `origin: 'caja'`, incluso si hay `tableNumber`.

- Idempotente por `orderId`: si ya existe, devuelve el pedido existente.
- Transacción: cliente, pedido, ítems y ocupación de mesa.
- Valida stock salvo `app_settings.allow_no_stock`.
- Rechaza ítems repetidos, cantidades inválidas, productos/recetas inexistentes o sin stock.
- Si la mesa no existe, `400`.

Respuesta: `{ orderId, orderNumber, totalPrice }`.

### Listar/obtener pedidos

`GET /mobile/orders?status=pending&limit=50`

- `status` por defecto `pending`; valores: `pending`, `accepted`, `preparing`, `ready`, `delivered`, `cancelled`.
- `limit` 1-100, por defecto 50.
- Devuelve pedidos con `items` (producto/receta, cantidad, precio, nombre).

`GET /mobile/orders/:id`

Devuelve el pedido completo con ítems.

### Cambiar estado

`PATCH /mobile/orders/:id/status`

Body:

```json
{
  "status": "preparing",
  "kitchenStatus": "pending",
  "cashierStatus": "accepted"
}
```

- `status`: `pending`, `accepted`, `preparing`, `ready`, `delivered`, `cancelled`.
- `kitchenStatus` opcional: `unseen`, `pending`, `ready`.
- `cashierStatus` opcional: `pending`, `accepted`, `rejected`.

Máquina de estados:

| Desde | Hasta permitidos |
| --- | --- |
| `pending` | `accepted`, `cancelled` |
| `accepted` | `preparing`, `cancelled` |
| `preparing` | `ready`, `cancelled` |
| `ready` | `delivered`, `cancelled` |
| `delivered` | — |
| `cancelled` | — |

Reglas de rol:

- `pending -> accepted`: admin/cashier. La cocina no puede aceptar.
- `accepted -> preparing` y `preparing -> ready`: admin/cashier/kitchen.
- `ready -> delivered`: admin/cashier. La cocina no puede entregar.
- `cancelled`: admin/cashier en cualquier estado activo; kitchen solo desde `pending` o `accepted`.
- Estado final (`delivered`/`cancelled`): no hay transiciones.
- Si el pedido ya está en el estado objetivo, la petición es idempotente y devuelve el estado actual (actualizando sub-estados si vienen).
- Al entregar o cancelar un pedido con mesa, la mesa se libera a `libre` en la misma transacción.

Respuesta: `{ orderId, orderNumber, status, kitchenStatus, cashierStatus, deliveryType, totalPrice, createdAt }`.

### Sub-estados

`PATCH /mobile/orders/:id/kitchen-status`

Body: `{ "kitchenStatus": "ready" }`. Roles: admin/cashier/kitchen.

`PATCH /mobile/orders/:id/cashier-status`

Body: `{ "cashierStatus": "accepted" }`. Roles: admin/cashier. La cocina recibe `403`.

### Mesas

`POST /mobile/tables/:number/service-request`

Body: `{ "status": "por_cobrar" | "esperando_cuenta" }`. Roles: admin/cashier. Idempotente.

`GET /mobile/tables`

Lista mesas activas ordenadas por número.

`PATCH /mobile/tables/:id`

Body: `{ "status": "libre" | "ocupada" | "esperando_cuenta" | "por_cobrar" }`. Roles: admin/cashier.

## Validación e idempotencia

- `orderId` opcional en creación; si se omite, se genera UUID. Si se envía y ya existe, se devuelve el pedido existente.
- Máximo 50 ítems, sin duplicados por tipo/id, cantidades válidas.
- Nombre de cliente obligatorio; teléfono/dirección/comentarios con límites.
- `tableNumber` solo con `mesa`, `comer_aqui` o `para_llevar`; `mesa` requiere número.
- Estados y sub-estados con enumeración.
- Transacciones en creación de pedido, cambio de estado y liberación de mesa.
- `FOR UPDATE` sobre la orden al cambiar estado para evitar transiciones concurrentes.

## Pruebas manuales

1. **Crear pedido** desde staff con `origin: 'caja'` y mesa: se ocupa la mesa y se devuelve `orderNumber`/`totalPrice`.
2. **Reintentar la misma creación** con el mismo `orderId`: no duplica, devuelve el pedido existente.
3. **KDS:** kitchen lista `pending`/`accepted`/`preparing`, pasa a `preparing` y `ready`.
4. **Caja:** acepta `pending`, entrega `ready -> delivered` y verifica que la mesa queda `libre`.
5. **Transiciones inválidas:** `pending -> ready` devuelve `409`; `delivered -> accepted` devuelve `409`.
6. **Roles:** kitchen no acepta, no entrega y no toca `cashier_status`; cashier sí puede usar endpoints de mesas (admin/cashier); kitchen recibe `403` en creación y en `cashier-status`.
7. **Idempotencia de estado:** repetir el mismo `PATCH` con el mismo estado no cambia nada ni libera la mesa dos veces.
8. **Solicitud de servicio:** `por_cobrar` y `esperando_cuenta` son idempotentes y fallan si la mesa no existe.

## Relación con la fase 6

- La fase 6 migra el mobile a estos endpoints online-first, con fallback local/Supabase y cola de reconciliación.
- Mientras tanto, `OrdersService`/`TablesService` del mobile siguen usando Supabase; no se desactiva sin una alternativa probada.
- La integración con ventas/domicilios/fiado queda para fases 4-5.