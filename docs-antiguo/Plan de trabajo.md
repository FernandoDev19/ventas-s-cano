# 📅 PLAN DE TRABAJO: RUTA DE DESARROLLO AVISPADA

## Fase 1: El Corazón en Tiempo Real (Mesa Autónoma QR & KDS) (Listo por ahora)

Focuseado en conectar la web de los clientes con la cocina usando Supabase Realtime.

- Paso 1.1 (Base de Datos): Modificar la tabla pedidos en Supabase añadiendo los campos id_mesa (entero/string) y origen ('cliente_qr' o 'cajero'). Asegurar que el estado del pedido admita: 'pendiente', 'en_cocina', 'listo', 'entregado'.

- Paso 1.2 (Web del Cliente - Netlify): Crear una ruta dinámica en tu app de React/Next.js: /mesa/[id_mesa]. Al escanear el QR, el cliente entra directo, el sistema guarda el id_mesa en el estado y renderiza el menú. Al confirmar el carrito, se hace un INSERT directo a Supabase.

- Paso 1.3 (Monitor de Cocina KDS - Interfaz): Crear una vista tipo Kanban (puedes meterla en la misma web o sección administrativa) que escuche los cambios de la tabla pedidos mediante los canales de Supabase Realtime.

- Paso 1.4 (Lógica de Colores y Alertas): En el KDS, cada tarjeta calcula el tiempo transcurrido en minutos (TiempoActual - HoraCreacion):

< 10 min: Fondo Verde.

10 a 20 min: Fondo Amarillo.

> 20 min: Fondo Rojo + Sonido de alerta (¡Se quema la cocina!).

- Paso 1.5 (Despacho): Al tocar la tarjeta en el KDS, un UPDATE cambia el estado a 'listo', disparando la función que ya tienes para notificar al mesero mediante Expo.

## Fase 2: Automatización y Fidelización (WhatsApp & Caja)

Enfocado en ahorrar papel y amarrar al cliente para que vuelva.

- Paso 2.1 (Generación de PDF): En la app móvil de administración, al cerrar la venta, utilizar una librería ligera para renderizar el ticket de venta en un PDF en memoria (guardado temporalmente en el FileSystem de Expo).

- Paso 2.2 (Disparador de WhatsApp): Conectar la acción de cierre a un webhook. Como ya manejas lógica de notificaciones push en Deno o servicios externos, estructuramos el llamado para enviar el PDF generado o un enlace de descarga directo al WhatsApp del cliente usando su número registrado.

- Paso 2.3 (Alerta de Cumpleaños & Retorno):

En Caja: Al ingresar el documento/teléfono del cliente, una consulta rápida verifica si la fecha de hoy coincide con su cumpleaños para mostrar un banner brillante al cajero: "¡Está de cumple! Regálale un postre".

En la Nube: Programar una Edge Function sencilla en Supabase (un cron job) que corra todas las mañanas, revise qué clientes llevan exactamente 15 días sin registrar compras y les mande un mensaje automático con un gancho: "Te extrañamos en SaborEspress, reclama 10% de desc. con el código VOLVI".

## Fase 3: El Cerebro del Negocio (Analítica Predictiva Básica)

Lógica pura en tus bases de datos (SQLite/Supabase) para anticipar jugadas.

- Paso 3.1 (Predicción de Demanda - Query Agrupado): Crear una vista o consulta SQL que agrupe las ventas históricas por DíaDeLaSemana, Hora y ProductoId. El sistema promedia las cantidades vendidas en esos rangos de tiempo de los últimos 4 fines de semana.

- Paso 3.2 (Dashboard Visual): En la app administrativa, crear una sección de "Alertas de Preparación" que muestre este análisis predictivo de forma digerible para el dueño antes de arrancar el turno.
