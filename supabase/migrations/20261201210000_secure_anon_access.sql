BEGIN;

CREATE OR REPLACE FUNCTION public.user_has_any_role(p_roles text[])
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles p
    WHERE p.id = auth.uid()
      AND p.role::text = ANY (p_roles)
  );
$$;

REVOKE ALL ON FUNCTION public.user_has_any_role(text[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.user_has_any_role(text[]) TO authenticated;

DO $$
DECLARE
  policy_row record;
BEGIN
  FOR policy_row IN
    SELECT schemaname, tablename, policyname
    FROM pg_policies
    WHERE (
      schemaname = 'public'
      AND tablename = ANY (
        ARRAY[
          'profiles',
          'categories',
          'products',
          'recipes',
          'recipe_ingredients',
          'clients',
          'suppliers',
          'employees',
          'payroll_payments',
          'expenses',
          'expense_items',
          'tables',
          'cashier_shifts',
          'cash_movements',
          'sales',
          'deliveries',
          'sale_products',
          'sale_recipes',
          'orders',
          'order_items',
          'app_settings',
          'push_tokens'
        ]::text[]
      )
    )
  LOOP
    EXECUTE format(
      'DROP POLICY %I ON %I.%I',
      policy_row.policyname,
      policy_row.schemaname,
      policy_row.tablename
    );
  END LOOP;
END;
$$;

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.recipes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.recipe_ingredients ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.clients ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.suppliers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.employees ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payroll_payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.expenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.expense_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tables ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cashier_shifts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cash_movements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sales ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.deliveries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sale_products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sale_recipes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.app_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.push_tokens ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.push_tokens
  ADD COLUMN IF NOT EXISTS user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE;
CREATE INDEX IF NOT EXISTS push_tokens_user_id_idx
  ON public.push_tokens(user_id);

REVOKE ALL ON TABLE
  public.profiles,
  public.categories,
  public.products,
  public.recipes,
  public.recipe_ingredients,
  public.clients,
  public.suppliers,
  public.employees,
  public.payroll_payments,
  public.expenses,
  public.expense_items,
  public.tables,
  public.cashier_shifts,
  public.cash_movements,
  public.sales,
  public.deliveries,
  public.sale_products,
  public.sale_recipes,
  public.orders,
  public.order_items,
  public.app_settings,
  public.push_tokens
FROM anon, authenticated, PUBLIC;

GRANT SELECT ON TABLE
  public.profiles,
  public.categories,
  public.products,
  public.recipes,
  public.recipe_ingredients,
  public.clients,
  public.suppliers,
  public.employees,
  public.payroll_payments,
  public.expenses,
  public.expense_items,
  public.tables,
  public.cashier_shifts,
  public.cash_movements,
  public.sales,
  public.deliveries,
  public.sale_products,
  public.sale_recipes,
  public.orders,
  public.order_items,
  public.app_settings
TO authenticated;

GRANT INSERT, UPDATE ON TABLE
  public.categories,
  public.products,
  public.recipes,
  public.recipe_ingredients,
  public.clients,
  public.suppliers,
  public.employees,
  public.payroll_payments,
  public.expenses,
  public.expense_items,
  public.tables,
  public.cashier_shifts,
  public.cash_movements,
  public.sales,
  public.deliveries,
  public.sale_products,
  public.sale_recipes
TO authenticated;

GRANT INSERT ON TABLE public.orders, public.order_items TO authenticated;
GRANT UPDATE (status, kitchen_status, cashier_status)
  ON TABLE public.orders TO authenticated;
GRANT INSERT, UPDATE ON TABLE public.app_settings TO authenticated;
GRANT SELECT ON TABLE public.app_settings TO anon;

CREATE POLICY profiles_read_self
  ON public.profiles FOR SELECT TO authenticated
  USING (id = auth.uid());

CREATE POLICY catalog_read_staff
  ON public.categories FOR SELECT TO authenticated
  USING (public.user_has_any_role(ARRAY['admin', 'cashier', 'kitchen']));
CREATE POLICY catalog_admin_write
  ON public.categories FOR ALL TO authenticated
  USING (public.user_has_any_role(ARRAY['admin']))
  WITH CHECK (public.user_has_any_role(ARRAY['admin']));

CREATE POLICY products_read_staff
  ON public.products FOR SELECT TO authenticated
  USING (public.user_has_any_role(ARRAY['admin', 'cashier', 'kitchen']));
CREATE POLICY products_admin_write
  ON public.products FOR ALL TO authenticated
  USING (public.user_has_any_role(ARRAY['admin']))
  WITH CHECK (public.user_has_any_role(ARRAY['admin']));
CREATE POLICY products_cashier_stock_update
  ON public.products FOR UPDATE TO authenticated
  USING (public.user_has_any_role(ARRAY['cashier']))
  WITH CHECK (public.user_has_any_role(ARRAY['cashier']));

CREATE POLICY recipes_read_staff
  ON public.recipes FOR SELECT TO authenticated
  USING (public.user_has_any_role(ARRAY['admin', 'cashier', 'kitchen']));
CREATE POLICY recipes_admin_write
  ON public.recipes FOR ALL TO authenticated
  USING (public.user_has_any_role(ARRAY['admin']))
  WITH CHECK (public.user_has_any_role(ARRAY['admin']));

CREATE POLICY recipe_ingredients_read_staff
  ON public.recipe_ingredients FOR SELECT TO authenticated
  USING (public.user_has_any_role(ARRAY['admin', 'cashier', 'kitchen']));
CREATE POLICY recipe_ingredients_admin_write
  ON public.recipe_ingredients FOR ALL TO authenticated
  USING (public.user_has_any_role(ARRAY['admin']))
  WITH CHECK (public.user_has_any_role(ARRAY['admin']));

CREATE POLICY clients_cashier_admin
  ON public.clients FOR ALL TO authenticated
  USING (public.user_has_any_role(ARRAY['admin', 'cashier']))
  WITH CHECK (public.user_has_any_role(ARRAY['admin', 'cashier']));

CREATE POLICY suppliers_admin
  ON public.suppliers FOR ALL TO authenticated
  USING (public.user_has_any_role(ARRAY['admin']))
  WITH CHECK (public.user_has_any_role(ARRAY['admin']));
CREATE POLICY employees_admin
  ON public.employees FOR ALL TO authenticated
  USING (public.user_has_any_role(ARRAY['admin']))
  WITH CHECK (public.user_has_any_role(ARRAY['admin']));
CREATE POLICY payroll_payments_admin
  ON public.payroll_payments FOR ALL TO authenticated
  USING (public.user_has_any_role(ARRAY['admin']))
  WITH CHECK (public.user_has_any_role(ARRAY['admin']));
CREATE POLICY expenses_admin
  ON public.expenses FOR ALL TO authenticated
  USING (public.user_has_any_role(ARRAY['admin']))
  WITH CHECK (public.user_has_any_role(ARRAY['admin']));
CREATE POLICY expense_items_admin
  ON public.expense_items FOR ALL TO authenticated
  USING (public.user_has_any_role(ARRAY['admin']))
  WITH CHECK (public.user_has_any_role(ARRAY['admin']));

CREATE POLICY tables_cashier_admin
  ON public.tables FOR ALL TO authenticated
  USING (public.user_has_any_role(ARRAY['admin', 'cashier']))
  WITH CHECK (public.user_has_any_role(ARRAY['admin', 'cashier']));
CREATE POLICY cashier_shifts_cashier_admin
  ON public.cashier_shifts FOR ALL TO authenticated
  USING (public.user_has_any_role(ARRAY['admin', 'cashier']))
  WITH CHECK (public.user_has_any_role(ARRAY['admin', 'cashier']));
CREATE POLICY cash_movements_cashier_admin
  ON public.cash_movements FOR ALL TO authenticated
  USING (public.user_has_any_role(ARRAY['admin', 'cashier']))
  WITH CHECK (public.user_has_any_role(ARRAY['admin', 'cashier']));

CREATE POLICY sales_cashier_admin
  ON public.sales FOR ALL TO authenticated
  USING (public.user_has_any_role(ARRAY['admin', 'cashier']))
  WITH CHECK (public.user_has_any_role(ARRAY['admin', 'cashier']));
CREATE POLICY deliveries_cashier_admin
  ON public.deliveries FOR ALL TO authenticated
  USING (public.user_has_any_role(ARRAY['admin', 'cashier']))
  WITH CHECK (public.user_has_any_role(ARRAY['admin', 'cashier']));
CREATE POLICY sale_products_cashier_admin
  ON public.sale_products FOR ALL TO authenticated
  USING (public.user_has_any_role(ARRAY['admin', 'cashier']))
  WITH CHECK (public.user_has_any_role(ARRAY['admin', 'cashier']));
CREATE POLICY sale_recipes_cashier_admin
  ON public.sale_recipes FOR ALL TO authenticated
  USING (public.user_has_any_role(ARRAY['admin', 'cashier']))
  WITH CHECK (public.user_has_any_role(ARRAY['admin', 'cashier']));

CREATE POLICY orders_read_staff
  ON public.orders FOR SELECT TO authenticated
  USING (public.user_has_any_role(ARRAY['admin', 'cashier', 'kitchen']));
CREATE POLICY orders_insert_cashier_admin
  ON public.orders FOR INSERT TO authenticated
  WITH CHECK (public.user_has_any_role(ARRAY['admin', 'cashier']));
CREATE POLICY orders_update_staff
  ON public.orders FOR UPDATE TO authenticated
  USING (public.user_has_any_role(ARRAY['admin', 'cashier', 'kitchen']))
  WITH CHECK (public.user_has_any_role(ARRAY['admin', 'cashier', 'kitchen']));

CREATE POLICY order_items_read_staff
  ON public.order_items FOR SELECT TO authenticated
  USING (public.user_has_any_role(ARRAY['admin', 'cashier', 'kitchen']));
CREATE POLICY order_items_insert_cashier_admin
  ON public.order_items FOR INSERT TO authenticated
  WITH CHECK (public.user_has_any_role(ARRAY['admin', 'cashier']));

CREATE POLICY app_settings_public_read
  ON public.app_settings FOR SELECT TO anon, authenticated
  USING (key = 'allow_no_stock');
CREATE POLICY app_settings_admin_insert
  ON public.app_settings FOR INSERT TO authenticated
  WITH CHECK (
    key = 'allow_no_stock'
    AND public.user_has_any_role(ARRAY['admin'])
  );
CREATE POLICY app_settings_admin_update
  ON public.app_settings FOR UPDATE TO authenticated
  USING (
    key = 'allow_no_stock'
    AND public.user_has_any_role(ARRAY['admin'])
  )
  WITH CHECK (
    key = 'allow_no_stock'
    AND public.user_has_any_role(ARRAY['admin'])
  );

CREATE OR REPLACE FUNCTION public.get_public_menu(p_category_id uuid DEFAULT NULL)
RETURNS TABLE (
  id uuid,
  name text,
  description text,
  image_url text,
  price numeric,
  stock integer,
  category_id uuid,
  is_recipe boolean
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
  SELECT
    r.id,
    r.name,
    r.description,
    r.image_url,
    r.selling_price,
    COALESCE(
      MIN(FLOOR(COALESCE(p.stock, 0) / NULLIF(ri.quantity, 0)))
        FILTER (WHERE ri.id IS NOT NULL),
      0
    )::integer,
    r.category_id,
    true
  FROM public.recipes r
  LEFT JOIN public.recipe_ingredients ri
    ON ri.recipe_id = r.id
    AND ri.deleted_at IS NULL
  LEFT JOIN public.products p
    ON p.id = ri.product_id
    AND p.deleted_at IS NULL
  WHERE r.deleted_at IS NULL
    AND (p_category_id IS NULL OR r.category_id = p_category_id)
  GROUP BY r.id

  UNION ALL

  SELECT
    p.id,
    p.name,
    NULL::text,
    p.image_url,
    p.price,
    FLOOR(COALESCE(p.stock, 0))::integer,
    p.category_id,
    false
  FROM public.products p
  WHERE p.deleted_at IS NULL
    AND p.is_visible_menu IS TRUE
    AND (p_category_id IS NULL OR p.category_id = p_category_id);
$$;

CREATE OR REPLACE FUNCTION public.get_public_categories()
RETURNS TABLE (id uuid, name text)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
  SELECT c.id, c.name
  FROM public.categories c
  WHERE c.deleted_at IS NULL
    AND (
      EXISTS (
        SELECT 1
        FROM public.products p
        WHERE p.category_id = c.id
          AND p.deleted_at IS NULL
          AND p.is_visible_menu IS TRUE
      )
      OR EXISTS (
        SELECT 1
        FROM public.recipes r
        WHERE r.category_id = c.id
          AND r.deleted_at IS NULL
      )
    )
  ORDER BY c.name;
$$;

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
RETURNS TABLE (order_id uuid, total_price numeric)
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
  v_existing_total numeric;
BEGIN
  IF p_order_id IS NULL THEN
    RAISE EXCEPTION 'El identificador del pedido es obligatorio.'
      USING ERRCODE = '22023';
  END IF;

  SELECT o.total_price
  INTO v_existing_total
  FROM public.orders o
  WHERE o.id = p_order_id;

  IF FOUND THEN
    RETURN QUERY SELECT p_order_id, v_existing_total;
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
    id,
    client_id,
    customer_name,
    customer_phone,
    delivery_type,
    delivery_address,
    comments,
    total_price,
    status,
    created_at,
    table_id,
    origin,
    kitchen_status,
    cashier_status
  )
  VALUES (
    p_order_id,
    v_client_id,
    btrim(p_customer_name),
    btrim(COALESCE(p_customer_phone, '')),
    p_delivery_type,
    NULLIF(btrim(COALESCE(p_delivery_address, '')), ''),
    NULLIF(btrim(COALESCE(p_comments, '')), ''),
    v_total,
    'pending',
    now(),
    v_table_id,
    p_origin,
    'unseen',
    'pending'
  );

  FOR v_item IN
    SELECT item
    FROM jsonb_array_elements(v_lines) AS items(item)
  LOOP
    v_item_id := (v_item ->> 'id')::uuid;
    v_quantity := (v_item ->> 'quantity')::integer;
    v_is_recipe := (v_item ->> 'is_recipe')::boolean;
    v_price := (v_item ->> 'price')::numeric;

    INSERT INTO public.order_items (
      id,
      order_id,
      product_id,
      recipe_id,
      quantity,
      price_at_time
    )
    VALUES (
      gen_random_uuid(),
      p_order_id,
      CASE WHEN v_is_recipe THEN NULL ELSE v_item_id END,
      CASE WHEN v_is_recipe THEN v_item_id ELSE NULL END,
      v_quantity,
      v_price
    );
  END LOOP;

  IF v_table_id IS NOT NULL THEN
    UPDATE public.tables
    SET status = 'ocupada',
        updated_at = now()
    WHERE id = v_table_id;
  END IF;

  RETURN QUERY SELECT p_order_id, v_total;
END;
$$;

CREATE OR REPLACE FUNCTION public.get_order_status(p_id uuid)
RETURNS TABLE (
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

CREATE OR REPLACE FUNCTION public.request_table_service(
  p_number integer,
  p_status text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
BEGIN
  IF p_status IS NULL OR p_status NOT IN ('por_cobrar', 'esperando_cuenta') THEN
    RAISE EXCEPTION 'Solicitud de mesa no permitida.'
      USING ERRCODE = '22023';
  END IF;

  UPDATE public.tables
  SET status = p_status,
      updated_at = now()
  WHERE number_mesa = p_number
    AND deleted_at IS NULL;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'No existe la mesa indicada.'
      USING ERRCODE = '22023';
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.get_popular_items(limit_n integer DEFAULT 6)
RETURNS TABLE (item_id uuid, is_recipe boolean)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
  SELECT ranked.item_id, ranked.is_recipe
  FROM (
    SELECT oi.product_id AS item_id, false AS is_recipe, SUM(oi.quantity) AS quantity
    FROM public.order_items oi
    WHERE oi.product_id IS NOT NULL
    GROUP BY oi.product_id
    UNION ALL
    SELECT oi.recipe_id AS item_id, true AS is_recipe, SUM(oi.quantity) AS quantity
    FROM public.order_items oi
    WHERE oi.recipe_id IS NOT NULL
    GROUP BY oi.recipe_id
  ) ranked
  ORDER BY ranked.quantity DESC, ranked.item_id
  LIMIT LEAST(GREATEST(COALESCE(limit_n, 6), 1), 12);
$$;

CREATE OR REPLACE FUNCTION public.register_push_token(
  p_token text,
  p_platform text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_role text;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Se requiere una sesión autenticada.'
      USING ERRCODE = '42501';
  END IF;

  IF p_token IS NULL OR length(p_token) < 10 OR length(p_token) > 512 THEN
    RAISE EXCEPTION 'Token de notificación no válido.'
      USING ERRCODE = '22023';
  END IF;

  SELECT p.role::text
  INTO v_role
  FROM public.profiles p
  WHERE p.id = auth.uid();

  IF v_role IS NULL THEN
    RAISE EXCEPTION 'La sesión no tiene un perfil autorizado.'
      USING ERRCODE = '42501';
  END IF;

  INSERT INTO public.push_tokens AS existing_token (
    user_id,
    token,
    role,
    platform,
    updated_at
  )
  VALUES (auth.uid(), p_token, v_role, p_platform, now())
  ON CONFLICT (token) DO UPDATE
  SET user_id = EXCLUDED.user_id,
      role = EXCLUDED.role,
      platform = EXCLUDED.platform,
      updated_at = EXCLUDED.updated_at
  WHERE existing_token.user_id IS NULL
     OR existing_token.user_id = auth.uid();

  IF NOT FOUND THEN
    RAISE EXCEPTION 'El token de notificación ya pertenece a otro usuario.'
      USING ERRCODE = '42501';
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.get_public_menu(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_public_categories() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.submit_public_order(uuid, jsonb, text, text, text, text, text, integer, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_order_status(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.request_table_service(integer, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_popular_items(integer) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.register_push_token(text, text) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.get_public_menu(uuid) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_public_categories() TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.submit_public_order(uuid, jsonb, text, text, text, text, text, integer, text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_order_status(uuid) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.request_table_service(integer, text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_popular_items(integer) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.register_push_token(text, text) TO authenticated;

CREATE OR REPLACE FUNCTION public.guard_cashier_product_updates()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
BEGIN
  IF auth.uid() IS NOT NULL
     AND public.user_has_any_role(ARRAY['cashier'])
     AND NOT public.user_has_any_role(ARRAY['admin'])
     AND (to_jsonb(NEW) - ARRAY['stock', 'updated_at', 'server_updated_at'])
       IS DISTINCT FROM
         (to_jsonb(OLD) - ARRAY['stock', 'updated_at', 'server_updated_at']) THEN
    RAISE EXCEPTION 'El rol de caja solo puede sincronizar cambios de stock.'
      USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS products_guard_cashier_updates ON public.products;
CREATE TRIGGER products_guard_cashier_updates
  BEFORE UPDATE ON public.products
  FOR EACH ROW
  EXECUTE FUNCTION public.guard_cashier_product_updates();
REVOKE ALL ON FUNCTION public.guard_cashier_product_updates() FROM PUBLIC, anon, authenticated;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime'
  ) AND NOT EXISTS (
    SELECT 1
    FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime'
      AND schemaname = 'public'
      AND tablename = 'app_settings'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.app_settings;
  END IF;
END;
$$;

COMMIT;
