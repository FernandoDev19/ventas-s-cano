CREATE TABLE IF NOT EXISTS public.deliveries (
  id text PRIMARY KEY,
  sale_id text NOT NULL,
  order_id text,
  customer_name text,
  customer_phone text,
  address text,
  neighborhood text,
  status text DEFAULT 'pendiente',
  courier text,
  tip double precision DEFAULT 0,
  collect_mode text DEFAULT 'pagado',
  pay_method text,
  cash_given double precision,
  dispatched_at timestamptz,
  delivered_at timestamptz,
  cash_settled integer DEFAULT 0,
  notes text,
  created_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);

ALTER TABLE public.deliveries ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.deliveries TO service_role;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime'
  ) AND NOT EXISTS (
    SELECT 1
    FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime'
      AND schemaname = 'public'
      AND tablename = 'deliveries'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.deliveries;
  END IF;
END
$$;

NOTIFY pgrst, 'reload schema';
