BEGIN;

CREATE SEQUENCE IF NOT EXISTS public.orders_order_number_seq;

ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS order_number bigint;

WITH ordered AS (
  SELECT id
  FROM public.orders
  WHERE order_number IS NULL
  ORDER BY created_at ASC, id ASC
)
UPDATE public.orders o
SET order_number = nextval('public.orders_order_number_seq')
FROM ordered
WHERE o.id = ordered.id;

SELECT setval(
  'public.orders_order_number_seq',
  GREATEST(COALESCE((SELECT MAX(order_number) FROM public.orders), 0), 1),
  EXISTS (SELECT 1 FROM public.orders WHERE order_number IS NOT NULL)
);

ALTER TABLE public.orders
  ALTER COLUMN order_number SET DEFAULT nextval('public.orders_order_number_seq');

ALTER TABLE public.orders
  ALTER COLUMN order_number SET NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS orders_order_number_uidx
  ON public.orders (order_number);

CREATE OR REPLACE FUNCTION public.submit_public_order(
  p_order_id uuid,
  p_items jsonb,
  p_customer_name text,
  p_customer_phone text,
  p_delivery_type text,
  p_delivery_address text,
  p_comments text,
  p_table_number integer,
  p_origin text
)
RETURNS TABLE (order_id uuid, order_number bigint, total_price numeric)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_item jsonb;
  v_item_id uuid;
  v_quantity integer;
  v_is_recipe boolean;
  v_price numeric;
  v_stock integer;
  v_client_id uuid;
  v_table_id integer;
  v_total numeric := 0;
  v_lines jsonb := '[]'::jsonb;
  v_allow_no_stock boolean := false;
  v_existing_number bigint;
  v_existing_total numeric;
BEGIN
  IF p_order_id IS NULL THEN
    RAISE EXCEPTION 'El identificador del pedido es obligatorio.'
      USING ERRCODE = '22023';
  END IF;

  SELECT o.order_number, o.total_price
  INTO v_existing_number, v_existing_total
  FROM public.orders o
  WHERE o.id = p_order_id;

  IF FOUND THEN
    RETURN QUERY SELECT p_order_id, v_existing_number, v_existing_total;
    RETURN;
  END IF;

  IF p_items IS NULL OR jsonb_typeof(p_items) <> 'array' THEN
    RAISE EXCEPTION 'El formato del pedido no es válido.'
      USING ERRCODE = '22023';
  END IF;

  IF jsonb_array_length(p_items) < 1 OR jsonb_array_length(p_items) > 50 THEN
    RAISE EXCEPTION 'El pedido debe contener entre 1 y 50 productos.'
      USING ERRCODE = '22023';
  END IF;

  IF p_customer_name IS NULL
     OR length(btrim(p_customer_name)) < 1
     OR length(p_customer_name) > 120
     OR length(COALESCE(p_customer_phone, '')) > 40
     OR length(COALESCE(p_delivery_address, '')) > 500
     OR length(COALESCE(p_comments, '')) > 3000 THEN
    RAISE EXCEPTION 'Los datos del cliente exceden los límites permitidos.'
      USING ERRCODE = '22023';
  END IF;

  IF p_delivery_type IS NULL OR p_delivery_type NOT IN (
    'mesa',
    'comer_aqui',
    'para_llevar',
    'domicilio',
    'local'
  ) THEN
    RAISE EXCEPTION 'Tipo de entrega no permitido.'
      USING ERRCODE = '22023';
  END IF;

  IF p_origin IS NULL OR p_origin NOT IN ('caja', 'qr_cliente') THEN
    RAISE EXCEPTION 'Origen de pedido no permitido.'
      USING ERRCODE = '22023';
  END IF;

  IF (p_origin = 'qr_cliente') <> (p_table_number IS NOT NULL) THEN
    RAISE EXCEPTION 'El pedido QR debe corresponder a una mesa válida.'
      USING ERRCODE = '22023';
  END IF;

  IF p_table_number IS NOT NULL THEN
    SELECT t.id
    INTO v_table_id
    FROM public.tables t
    WHERE t.number_mesa = p_table_number
      AND t.deleted_at IS NULL;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'No existe la mesa indicada.'
        USING ERRCODE = '22023';
    END IF;
  END IF;

  SELECT COALESCE((s.value #>> '{}')::boolean, false)
  INTO v_allow_no_stock
  FROM public.app_settings s
  WHERE s.key = 'allow_no_stock';
  v_allow_no_stock := COALESCE(v_allow_no_stock, false);

  IF NULLIF(btrim(COALESCE(p_customer_phone, '')), '') IS NOT NULL
     AND btrim(p_customer_phone) <> 'N/A' THEN
    SELECT c.id
    INTO v_client_id
    FROM public.clients c
    WHERE c.phone = btrim(p_customer_phone)
      AND c.deleted_at IS NULL
    ORDER BY c.updated_at DESC
    LIMIT 1;

    IF v_client_id IS NULL THEN
      INSERT INTO public.clients (id, name, phone, notes, updated_at)
      VALUES (
        gen_random_uuid(),
        btrim(p_customer_name),
        btrim(p_customer_phone),
        NULLIF(btrim(COALESCE(p_delivery_address, '')), ''),
        now()
      )
      RETURNING id INTO v_client_id;
    END IF;
  END IF;

  FOR v_item IN
    SELECT item
    FROM jsonb_array_elements(p_items) AS items(item)
  LOOP
    v_item_id := NULLIF(v_item ->> 'id', '')::uuid;
    v_quantity := NULLIF(v_item ->> 'quantity', '')::integer;
    v_is_recipe := COALESCE((v_item ->> 'is_recipe')::boolean, false);

    IF v_item_id IS NULL OR v_quantity IS NULL OR v_quantity < 1 OR v_quantity > 1000 THEN
      RAISE EXCEPTION 'Producto o cantidad no válida.'
        USING ERRCODE = '22023';
    END IF;

    IF EXISTS (
      SELECT 1
      FROM jsonb_array_elements(v_lines) AS existing(item)
      WHERE existing.item ->> 'id' = v_item_id::text
        AND (existing.item ->> 'is_recipe')::boolean = v_is_recipe
    ) THEN
      RAISE EXCEPTION 'El pedido contiene productos repetidos.'
        USING ERRCODE = '22023';
    END IF;

    IF v_is_recipe THEN
      SELECT r.selling_price
      INTO v_price
      FROM public.recipes r
      WHERE r.id = v_item_id
        AND r.deleted_at IS NULL;

      IF NOT FOUND THEN
        RAISE EXCEPTION 'Uno de los platos ya no está disponible.'
          USING ERRCODE = '22023';
      END IF;

      SELECT COALESCE(
        MIN(FLOOR(COALESCE(p.stock, 0) / NULLIF(ri.quantity, 0)))
          FILTER (WHERE ri.id IS NOT NULL),
        0
      )::integer
      INTO v_stock
      FROM public.recipe_ingredients ri
      LEFT JOIN public.products p
        ON p.id = ri.product_id
        AND p.deleted_at IS NULL
      WHERE ri.recipe_id = v_item_id
        AND ri.deleted_at IS NULL
        AND ri.quantity > 0;
    ELSE
      SELECT p.price, FLOOR(COALESCE(p.stock, 0))::integer
      INTO v_price, v_stock
      FROM public.products p
      WHERE p.id = v_item_id
        AND p.deleted_at IS NULL
        AND p.is_visible_menu IS TRUE;

      IF NOT FOUND THEN
        RAISE EXCEPTION 'Uno de los productos ya no está disponible.'
          USING ERRCODE = '22023';
      END IF;
    END IF;

    IF NOT v_allow_no_stock AND COALESCE(v_stock, 0) < v_quantity THEN
      RAISE EXCEPTION 'No hay existencias suficientes para uno de los productos.'
        USING ERRCODE = '22023';
    END IF;

    v_total := v_total + v_price * v_quantity;
    v_lines := v_lines || jsonb_build_array(
      jsonb_build_object(
        'id', v_item_id,
        'is_recipe', v_is_recipe,
        'quantity', v_quantity,
        'price', v_price
      )
    );
  END LOOP;

  INSERT INTO public.orders (
    id, client_id, customer_name, customer_phone,
    delivery_type, delivery_address, comments, total_price,
    status, created_at, table_id, origin, kitchen_status, cashier_status
  )
  VALUES (
    p_order_id, v_client_id, btrim(p_customer_name),
    btrim(COALESCE(p_customer_phone, '')),
    p_delivery_type,
    NULLIF(btrim(COALESCE(p_delivery_address, '')), ''),
    NULLIF(btrim(COALESCE(p_comments, '')), ''),
    v_total, 'pending', now(), v_table_id, p_origin,
    'unseen', 'pending'
  )
  RETURNING order_number INTO v_existing_number;

  FOR v_item IN
    SELECT item
    FROM jsonb_array_elements(v_lines) AS items(item)
  LOOP
    v_item_id := (v_item ->> 'id')::uuid;
    v_quantity := (v_item ->> 'quantity')::integer;
    v_is_recipe := (v_item ->> 'is_recipe')::boolean;
    v_price := (v_item ->> 'price')::numeric;

    INSERT INTO public.order_items (
      id, order_id, product_id, recipe_id, quantity, price_at_time
    )
    VALUES (
      gen_random_uuid(), p_order_id,
      CASE WHEN v_is_recipe THEN NULL ELSE v_item_id END,
      CASE WHEN v_is_recipe THEN v_item_id ELSE NULL END,
      v_quantity, v_price
    );
  END LOOP;

  IF v_table_id IS NOT NULL THEN
    UPDATE public.tables
    SET status = 'ocupada', updated_at = now()
    WHERE id = v_table_id;
  END IF;

  RETURN QUERY SELECT p_order_id, v_existing_number, v_total;
END;
$$;

CREATE OR REPLACE FUNCTION public.get_order_status(p_id uuid)
RETURNS TABLE (
  order_number bigint,
  status text,
  cashier_status text,
  delivery_type text,
  total_price numeric,
  created_at timestamptz
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
  SELECT
    o.order_number,
    o.status,
    o.cashier_status,
    o.delivery_type,
    o.total_price,
    o.created_at
  FROM public.orders o
  WHERE o.id = p_id
    AND o.origin IN ('caja', 'qr_cliente')
  LIMIT 1;
$$;

REVOKE ALL ON FUNCTION public.submit_public_order(uuid, jsonb, text, text, text, text, text, integer, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_order_status(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.submit_public_order(uuid, jsonb, text, text, text, text, text, integer, text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_order_status(uuid) TO anon, authenticated;

COMMIT;
