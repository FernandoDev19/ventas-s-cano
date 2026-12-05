# Backlog / trabajo pendiente

Todo lo que no entra en el primer corte va aquí. Se va marcando según se avance.

## Alta prioridad

### Fase 4 — Caja/ventas (backend)

- **Implementado:** ventas (crear idempotente, listar/obtener, editar con ajuste de stock, cancelar con devolución de stock y cobrar fiados), deliveries (crear, listar, despachar, entregar, liquidar y cancelar), shifts (abrir, abierto, historial, cerrar con arqueo) y cash movements (registrar/listar), con transacciones, `FOR UPDATE`, validación de stock y totales de turno (ver `docs/cashier-sales.md`).
- **Pendiente (fase 6):** conectar el mobile a estos endpoints online-first y migrar la sync de ventas/domicilios/turnos/movimientos desde Supabase.
- **Pendiente:** política de precio/stock al sincronizar y aviso al cajero cuando el snapshot local difiera del servidor.

### Fase 3 — Órdenes y mesas (backend)

- **Implementado:** crear pedido idempotente, listar/obtener con ítems, máquina de estados, `kitchen_status`/`cashier_status`, solicitud de servicio y mesas. Roles admin/cashier/kitchen, transacciones y liberación de mesa al entregar/cancelar (ver `docs/orders-tables.md`).
- **Pendiente (fase 6):** conectar el mobile a estos endpoints y migrar el sync de órdenes/mesas.

1. **Conmutar el catálogo del mobile al backend** — hecho como spike online-first
   - Usar `GET /mobile/catalog/*` para refrescar el catálogo.
   - Decisión tomada: el mobile usa el catálogo del servidor cuando hay red y el local de SQLite cuando no. El backend no escribe el catálogo en SQLite; la respuesta se usa en memoria.
   - Mantener la lectura offline funcional (fallback a `CategoriesService`, `ProductsService.getAllMenu` y `RecipesService.getAll`).
   - Pendiente: validar el spike en un dispositivo real y decidir si en una fase posterior queremos cachear el catálogo del servidor en SQLite (para leer/escribir sin red).

2. **Hacer del backend el destino de la sync de ventas**
   - Definir el contrato de pull/push para `sales`, `sale_products`, `sale_recipes` (y eventualmente catálogo).
   - Revisar el `SyncService` actual (Supabase) y permitir un target de backend por feature/tabla.
   - Una vez validado, desactivar el sync de Supabase para esas tablas y evitar duplicados.
   - Consolidar la cola de reconciliaciones con el mecanismo de sync principal.

3. **KDS al backend**
   - Crear la orden/commanda en el backend al sincronizar la venta.
   - Actualizar el estado de la mesa.
   - Mantener un estado "pendiente de KDS" cuando no hay red.
   - Solo después de que la sync de ventas esté firme.

## Media prioridad

4. **Entrega, fiado y pagos**
   - Domicilio, dirección, teléfono, barrio, propinas, contraentrega, fiado, métodos de pago.
   - Validaciones de dirección/cliente/fiado y reglas de caja.
   - Deliveries y su sync.

5. **Cliente API y sesión**
   - Refresh automático del token de Supabase antes de usar el access token.
   - Manejo de 401: refresh, reintento y logout controlado.
   - No reencolar errores 4xx permanentes; clasificar errores transientes vs permanentes.
   - Reintentos con backoff y límite.
   - Resumen de advertencias de varias reconciliaciones pendientes.

6. **Catálogo y stock** — backend de escrituras implementado (fase 2)
   - El backend es el destino de escrituras: admin escribe categorías/productos/recetas; admin/cashier ajustan stock; kitchen solo lee.
   - Decisión: el backend actualiza el servidor; el móvil mantiene su SQLite local y el sync a Supabase hasta la fase 6.
   - Validación e integridad: nombres únicos, referencias válidas, precio > 0 si no es insumo, recetas con al menos un ingrediente y sin duplicados, stock no negativo, bloqueo de productos usados en recetas y de categorías con contenido.
   - Pendiente (fase 6): conectar el mobile a estos endpoints online-first y migrar la escritura local/Supabase; definir política de precio/stock al sincronizar y comunicación al cajero.

7. **Auth**
   - Refresh de token en el cliente.
   - Cierre de sesión global si el backend rechaza el token.
   - Auditoría básica de quién reconcilió qué.

## Menor prioridad

8. **Tiempo real**
   - SSE/WebSockets para pedidos/KDS si se migra.
   - Suscripciones y reconexión.

9. **Operación**
   - Health checks y métricas.
   - Logs estructurados y alertas de errores de sync/reconciliación.
   - E2E con Postgres real y migraciones.
   - Seed/reset de desarrollo.
   - Plan de despliegue pago si Render free aprieta.

10. **Seguridad**
    - Rate limiting en endpoints públicos/reconciliación.
    - Validación estricta y límites de tamaño.
    - Revisión de permisos por endpoint/rol.
    - Backups y recuperación.

11. **Futuro: dejar de depender de Supabase Auth**
    - Si se quiere Nest como emisor de JWT, migrar usuarios/contraseñas, refresh y recuperación.
    - Mantener la API estable durante el cambio.

## Regla de trabajo

- Una feature/fase a la vez.
- No desactivar el sync actual sin una alternativa probada.
- Probar en caliente: modo avión, crear venta, reconectar, verificar una sola reconciliación y sin duplicados.
- Si algo no está en este documento, no se asume que ya está decidido.
