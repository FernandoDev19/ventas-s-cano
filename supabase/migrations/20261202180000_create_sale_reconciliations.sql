BEGIN;

CREATE TABLE IF NOT EXISTS public.sale_reconciliations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sale_id uuid NOT NULL UNIQUE,
  user_id uuid NOT NULL,
  total numeric(12, 2) NOT NULL,
  server_total numeric(12, 2) NOT NULL,
  payload jsonb NOT NULL,
  server_snapshot jsonb NOT NULL,
  warnings jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS sale_reconciliations_user_created_idx
  ON public.sale_reconciliations (user_id, created_at DESC);

COMMIT;