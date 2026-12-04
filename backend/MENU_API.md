# Módulo de menú (menu web)

Backend NestJS + TypeORM sobre la PostgreSQL de Supabase. Sirve el catálogo público,
el estado de los pedidos y las solicitudes de mesa que hoy consume `menu-web` directamente
desde Supabase.

Todas las rutas tienen el prefijo global `/api` (por ejemplo, `/api/menu/orders`).

## Arranque

```bash
cp .env.example .env
# Edita .env con DATABASE_URL (conexión directa de Supabase) y DB_SSL=true
npm install
npm run start:dev
```

Requiere Node 20+ y acceso a la base de datos. El backend **no** crea ni modifica tablas:
`synchronize` está desactivado porque las tablas y los datos de prueba ya existen.

## Endpoints

| Método | Ruta | Descripción |
| --- | --- | --- |
| `GET` | `/menu/categories` | Categorías con al menos un producto visible o receta. |
| `GET` | `/menu/items?categoryId=<uuid>` | Productos y recetas visibles, con stock calculado de recetas. Sin `categoryId` devuelve todo. |
| `GET` | `/menu/popular?limit=6` | Más pedidos históricos (máximo 12). |
| `GET` | `/menu/settings/allow-no-stock` | Lee `app_settings.key = 'allow_no_stock'`. |
| `POST` | `/menu/orders` | Crea un pedido, sus ítems, el cliente si es nuevo y ocupa la mesa (si aplica). |
| `GET` | `/menu/orders/:id/status` | Estado del pedido para la pantalla de seguimiento. |
| `POST` | `/menu/tables/:number/service-request` | Marca una mesa como `por_cobrar` o `esperando_cuenta`. |

### Ejemplo: crear pedido

```bash
curl -X POST http://localhost:3000/api/menu/orders \
  -H 'Content-Type: application/json' \
  -d '{
    "orderId": "33333333-3333-4333-8333-333333333333",
    "customerName": "Ana",
    "customerPhone": "3001234567",
    "deliveryType": "domicilio",
    "deliveryAddress": "Cra 43 # 70-10",
    "items": [
      { "id": "11111111-1111-4111-8111-111111111111", "is_recipe": false, "quantity": 2 },
      { "id": "22222222-2222-4222-8222-222222222222", "is_recipe": true, "quantity": 1 }
    ]
  }'
```

Respuesta:

```json
{ "orderId": "33333333-3333-4333-8333-333333333333", "orderNumber": 1, "totalPrice": 40 }
```

El precio y el stock se leen de la base en el momento del pedido; el cliente no envía
precios. Si el `orderId` ya existe, se devuelve el pedido existente (idempotencia).

## Decisiones importantes

- **No usar `synchronize: true`** contra Supabase: puede borrar columnas o datos. Las entidades
  solo mapean el esquema existente. Para cambios de esquema, usa migraciones de TypeORM.
- **Conexión**: usa la conexión directa para un proceso largo (VPS, Railway, Render con un
  worker). En serverless o muchas instancias, usa el pooler de Supabase y ajusta `DB_POOL_MAX`.
  Supabase exige SSL (`DB_SSL=true`).
- **Numeros monetarios**: TypeORM devuelve `numeric` como string; la respuesta convierte a
  number para el frontend. El total se calcula en centavos para evitar errores de punto flotante.
- **`order_number`**: el endpoint de estado lo requiere. Asegúrate de haber aplicado
  `supabase/migrations/20261202170000_add_order_number.sql`.
- **`tables.id`**: se mapea como entero (`int`), coherente con `number_mesa` y con el uso en
  `orders.table_id`. Si tu esquema real usa otro tipo, ajusta `table.entity.ts`.
- **Autorización**: el backend se conecta con un rol de Postgres y, por tanto, se salta RLS.
  Las reglas de público/privado están implementadas en los servicios (solo catálogo visible,
  validación de stock, etc.). No expongas esta API con una credencial `service_role` sin
  revisar esas reglas.
- **CORS**: `CORS_ORIGIN` acepta una lista separada por comas. En producción, pon los orígenes
  exactos de `menu-web` y `mobile` (si usa HTTP).

## Siguiente paso

`menu-web` todavía consulta Supabase directamente. Para conectarla, sustituye las llamadas a
`supabase.rpc(...)` y la lectura de `app_settings` por `fetch` a estas rutas (y define
`VITE_API_URL`). Puedo hacer ese cambio cuando quieras.