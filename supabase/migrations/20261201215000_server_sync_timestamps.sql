BEGIN;

CREATE OR REPLACE FUNCTION public.touch_server_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $$
BEGIN
  NEW.server_updated_at := clock_timestamp();
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.touch_server_updated_at()
  FROM PUBLIC, anon, authenticated;

DO $$
DECLARE
  v_table_name text;
  timestamp_type text;
BEGIN
  FOREACH v_table_name IN ARRAY ARRAY[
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
    'sale_recipes'
  ]
  LOOP
    SELECT c.data_type
    INTO timestamp_type
    FROM information_schema.columns c
    WHERE c.table_schema = 'public'
      AND c.table_name = v_table_name
      AND c.column_name = 'server_updated_at';

    IF NOT EXISTS (
      SELECT 1
      FROM information_schema.columns c
      WHERE c.table_schema = 'public'
        AND c.table_name = v_table_name
        AND c.column_name = 'updated_at'
    ) THEN
      RAISE EXCEPTION
        'public.% no tiene updated_at; revisa el esquema antes de activar el cursor incremental.',
        v_table_name;
    END IF;

    IF timestamp_type IS NOT NULL
       AND timestamp_type <> 'timestamp with time zone' THEN
      RAISE EXCEPTION
        'public.%.server_updated_at existe con tipo %, se esperaba timestamptz.',
        v_table_name,
        timestamp_type;
    END IF;

    EXECUTE format(
      'ALTER TABLE public.%I ADD COLUMN IF NOT EXISTS server_updated_at timestamptz',
      v_table_name
    );
    EXECUTE format(
      'UPDATE public.%I SET server_updated_at = LEAST(COALESCE(updated_at::timestamptz, now()), now()) WHERE server_updated_at IS NULL',
      v_table_name
    );
    EXECUTE format(
      'ALTER TABLE public.%I ALTER COLUMN server_updated_at SET DEFAULT now()',
      v_table_name
    );
    EXECUTE format(
      'ALTER TABLE public.%I ALTER COLUMN server_updated_at SET NOT NULL',
      v_table_name
    );
    EXECUTE format(
      'CREATE INDEX IF NOT EXISTS %I ON public.%I (server_updated_at, id)',
      v_table_name || '_server_updated_at_id_idx',
      v_table_name
    );
    EXECUTE format(
      'DROP TRIGGER IF EXISTS %I ON public.%I',
      v_table_name || '_server_updated_at',
      v_table_name
    );
    EXECUTE format(
      'CREATE TRIGGER %I BEFORE INSERT OR UPDATE ON public.%I ' ||
      'FOR EACH ROW EXECUTE FUNCTION public.touch_server_updated_at()',
      v_table_name || '_server_updated_at',
      v_table_name
    );
  END LOOP;
END;
$$;

COMMIT;
