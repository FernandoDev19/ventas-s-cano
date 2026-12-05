# Arquitectura objetivo y decisiones

## Objetivo

Migrar el mobile a una API NestJS sin romper el uso diario ni el modo offline. La app debe seguir funcionando sin internet: la venta se registra local y se sincroniza cuando vuelve la conexión.

## Decisiones tomadas

- **Auth:** Supabase Auth por ahora. El mobile mantiene su login/sesión de Supabase y envía el access token a NestJS. Nest verifica el JWT y aplica roles.
- **Offline-first por feature:** la caché local SQLite sigue siendo la fuente para leer y vender. El backend es validación/reconciliación y, más adelante, destino de sincronización.
- **Primer corte:** catálogo + venta simple (aquí/para llevar). KDS se queda en Supabase. Entrega, fiado y demás se agregan después.
- **Precio/stock offline:** se acepta el snapshot local para no frenar la caja. Al sincronizar/reconciliar se compara con el servidor y se avisa si cambió un precio o faltó stock. No se bloquea la venta.
- **KDS:** por ahora en Supabase (`OrdersService.createOrderFromMobile`). Cuando la sincronización de ventas esté firme, se pasa al backend.
- **Hosting inicial:** Render free + keep-alive. La venta offline no depende de que el servidor esté despierto; la sync se reintenta cuando vuelve. Si el tráfico o la latencia aprietan, se pasa a un plan pago sin drama.

## Componentes

- **Mobile (Expo/RN):** UI, carrito, caja, SQLite local, `SyncService` (hoy contra Supabase), cola de reconciliaciones pendientes.
- **NestJS API:** auth JWT, catálogo de staff, reconciliación de ventas, y más adelante la sync de ventas y otros dominios.
- **Supabase:** Auth, Postgres, Storage y (por ahora) KDS/Realtime.
- **Render:** proceso NestJS free con keep-alive.

## Auth y roles

- El mobile usa Supabase Auth (email/password). El access token se envía como `Authorization: Bearer`.
- Nest verifica el JWT con el JWKS de Supabase (`SUPABASE_URL`) o con `SUPABASE_JWT_SECRET` si el proyecto usa clave simétrica.
- El `sub` del token se usa para leer `public.profiles.role` (`admin`, `cashier`, `kitchen`). El cliente nunca manda el rol.
- Guards: `JwtAuthGuard` y `RolesGuard`. El catálogo lo pueden leer los tres roles; la reconciliación de ventas, admin/cashier.

## Flujo de la venta en el primer corte

1. El usuario agrega productos/recetas y confirma.
2. `SalesService.createSale` guarda la venta y los ítems en SQLite local (offline 가능).
3. Si se pide KDS, se envía la comanda a Supabase (hoy). Si falla, la venta ya está guardada y se avisa.
4. Sin bloquear la caja, se envía la venta al endpoint de reconciliación de NestJS:
   - El backend lee precios/stock actuales, compara con el snapshot local y devuelve advertencias.
   - Si no hay red, la reconciliación se encola en AsyncStorage y se reintenta al arrancar/recuperar red.
5. El `SyncService` existente sigue sincronizando la venta con Supabase (por ahora). El backend no modifica stock ni la venta: solo registra la reconciliación y avisa diferencias.

## Catálogo

- El mobile consume el catálogo de staff del backend online-first (`GET /mobile/catalog/categories`, `/products`, `/recipes`).
- Si el backend no responde (offline, timeout o error), el mobile cae al catálogo local de SQLite y muestra un aviso. La lectura offline sigue funcionando.
- El backend no escribe el catálogo en SQLite: la respuesta del servidor se usa en memoria. No se mezclan fuentes en la misma lista.
- Las escrituras de catálogo/productos/recetas siguen siendo locales (fase 2); el spike es read-only.
- El spike usa un timeout de 8 s por petición de catálogo. Si el backend está durmiendo (Render free), la primera carga puede caer al catálogo local; el pull-to-refresh o la próxima recarga lo reintenta.
- Los endpoints de backend no reemplazan la lectura local todavía en el caso offline, pero sí en el caso online.

## Escrituras de catálogo y stock

- El backend expone CRUD de categorías/productos/recetas y ajuste de stock en `/mobile/catalog/*` (ver `docs/catalog-writes.md`).
- Roles: `admin` escribe catálogo; `admin`/`cashier` ajustan stock; `kitchen` solo lee. El backend valida esto además de la RLS de Supabase.
- Transacciones y validación: nombres de categoría únicos, referencias válidas, precio > 0 si no es insumo, recetas con al menos un ingrediente y sin duplicados, stock no negativo, bloqueo de productos usados en recetas y de categorías con contenido.
- El mobile **todavía no usa estos endpoints**: sigue escribiendo en SQLite y sincronizando con Supabase. La migración de escrituras/sync es fase 6.

## Órdenes y mesas

- El backend expone creación idempotente de pedidos, listado/obtención, máquina de estados, `kitchen_status`/`cashier_status`, solicitud de servicio y mesas en `/mobile/orders` y `/mobile/tables` (ver `docs/orders-tables.md`).
- Roles: admin/cashier crean y administran pedidos/mesas; kitchen lee y avanza preparación; la cocina no acepta, no entrega ni toca `cashier_status`.
- Transiciones con `FOR UPDATE`, tabla liberada al entregar/cancelar, y endpoints idempotentes por `orderId`/estado.
- El mobile **todavía no usa estos endpoints**: sigue usando Supabase. La migración de sync es fase 6.

## Hosting

- Render free + ping de keep-alive cada 10–14 min a `/api/health`.
- Si el servicio duerme, la venta local sigue funcionando; la sync/reconciliación se reintenta al despertar.
- Variables del backend: `DATABASE_URL`, `SUPABASE_URL` (o `SUPABASE_JWT_SECRET`), `JWT` issuer/audience opcionales, `PORT`, `DB_SSL`, `CORS_ORIGIN`.
- Variable del mobile: `EXPO_PUBLIC_API_URL` (por ejemplo `https://<app>.onrender.com/api`).

## Lo que NO es este corte

- El backend no es todavía el único origen de las ventas: el sync de Supabase sigue activo.
- El KDS no pasa por el backend.
- El catálogo del mobile ya se conmuta al backend online-first, con fallback local.
- El mobile aún no usa los endpoints de escritura de catálogo/stock; esa migración es fase 6.
- El mobile aún no usa los endpoints de órdenes/mesas; esa migración es fase 6.
- No hay refresh automático de token en el cliente API (quedará en el backlog).
