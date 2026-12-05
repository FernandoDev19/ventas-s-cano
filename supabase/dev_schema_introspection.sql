WITH targets(schema_name, table_name) AS (
  VALUES
    ('public', 'profiles'),
    ('public', 'categories'),
    ('public', 'products'),
    ('public', 'recipes'),
    ('public', 'recipe_ingredients'),
    ('public', 'clients'),
    ('public', 'suppliers'),
    ('public', 'employees'),
    ('public', 'payroll_payments'),
    ('public', 'expenses'),
    ('public', 'expense_items'),
    ('public', 'tables'),
    ('public', 'cashier_shifts'),
    ('public', 'cash_movements'),
    ('public', 'sales'),
    ('public', 'deliveries'),
    ('public', 'sale_products'),
    ('public', 'sale_recipes'),
    ('public', 'orders'),
    ('public', 'order_items'),
    ('public', 'app_settings'),
    ('public', 'push_tokens'),
    ('storage', 'objects'),
    ('storage', 'buckets')
)
SELECT jsonb_pretty(
  jsonb_build_object(
    'tables',
    (
      SELECT COALESCE(
        jsonb_agg(
          jsonb_build_object(
            'schema', t.schema_name,
            'table', t.table_name,
            'rls_enabled', c.relrowsecurity,
            'rls_forced', c.relforcerowsecurity
          )
          ORDER BY t.schema_name, t.table_name
        ),
        '[]'::jsonb
      )
      FROM targets t
      LEFT JOIN pg_namespace n ON n.nspname = t.schema_name
      LEFT JOIN pg_class c
        ON c.relnamespace = n.oid
        AND c.relname = t.table_name
        AND c.relkind IN ('r', 'p', 'v', 'm')
    ),
    'columns',
    (
      SELECT COALESCE(
        jsonb_agg(
          jsonb_build_object(
            'schema', c.table_schema,
            'table', c.table_name,
            'column', c.column_name,
            'type', c.data_type,
            'udt', c.udt_name,
            'nullable', c.is_nullable,
            'default', c.column_default,
            'identity', c.is_identity,
            'generated', c.is_generated
          )
          ORDER BY c.table_schema, c.table_name, c.ordinal_position
        ),
        '[]'::jsonb
      )
      FROM information_schema.columns c
      JOIN targets t
        ON t.schema_name = c.table_schema
        AND t.table_name = c.table_name
    ),
    'constraints',
    (
      SELECT COALESCE(
        jsonb_agg(
          jsonb_build_object(
            'schema', n.nspname,
            'table', c.relname,
            'name', con.conname,
            'type', con.contype,
            'definition', pg_get_constraintdef(con.oid, true)
          )
          ORDER BY n.nspname, c.relname, con.conname
        ),
        '[]'::jsonb
      )
      FROM pg_constraint con
      JOIN pg_class c ON c.oid = con.conrelid
      JOIN pg_namespace n ON n.oid = c.relnamespace
      JOIN targets t ON t.schema_name = n.nspname AND t.table_name = c.relname
    ),
    'indexes',
    (
      SELECT COALESCE(
        jsonb_agg(
          jsonb_build_object(
            'schema', i.schemaname,
            'table', i.tablename,
            'name', i.indexname,
            'definition', i.indexdef
          )
          ORDER BY i.schemaname, i.tablename, i.indexname
        ),
        '[]'::jsonb
      )
      FROM pg_indexes i
      JOIN targets t
        ON t.schema_name = i.schemaname
        AND t.table_name = i.tablename
    ),
    'policies',
    (
      SELECT COALESCE(
        jsonb_agg(
          jsonb_build_object(
            'schema', p.schemaname,
            'table', p.tablename,
            'name', p.policyname,
            'command', p.cmd,
            'roles', p.roles,
            'using', p.qual,
            'with_check', p.with_check
          )
          ORDER BY p.schemaname, p.tablename, p.policyname
        ),
        '[]'::jsonb
      )
      FROM pg_policies p
      JOIN targets t
        ON t.schema_name = p.schemaname
        AND t.table_name = p.tablename
    ),
    'table_grants',
    (
      SELECT COALESCE(
        jsonb_agg(
          jsonb_build_object(
            'schema', g.table_schema,
            'table', g.table_name,
            'grantee', g.grantee,
            'privilege', g.privilege_type,
            'grantable', g.is_grantable
          )
          ORDER BY g.table_schema, g.table_name, g.grantee, g.privilege_type
        ),
        '[]'::jsonb
      )
      FROM information_schema.role_table_grants g
      JOIN targets t
        ON t.schema_name = g.table_schema
        AND t.table_name = g.table_name
    ),
    'column_grants',
    (
      SELECT COALESCE(
        jsonb_agg(
          jsonb_build_object(
            'schema', g.table_schema,
            'table', g.table_name,
            'column', g.column_name,
            'grantee', g.grantee,
            'privilege', g.privilege_type,
            'grantable', g.is_grantable
          )
          ORDER BY g.table_schema, g.table_name, g.column_name, g.grantee
        ),
        '[]'::jsonb
      )
      FROM information_schema.column_privileges g
      JOIN targets t
        ON t.schema_name = g.table_schema
        AND t.table_name = g.table_name
    ),
    'function_grants',
    (
      SELECT COALESCE(
        jsonb_agg(
          jsonb_build_object(
            'function', g.routine_name,
            'grantee', g.grantee,
            'privilege', g.privilege_type,
            'grantable', g.is_grantable
          )
          ORDER BY g.routine_name, g.grantee, g.privilege_type
        ),
        '[]'::jsonb
      )
      FROM information_schema.routine_privileges g
      WHERE g.routine_schema = 'public'
        AND EXISTS (
          SELECT 1
          FROM pg_proc p
          JOIN pg_namespace n ON n.oid = p.pronamespace
          WHERE n.nspname = 'public'
            AND p.proname = g.routine_name
            AND (
              p.proname = ANY (
                ARRAY[
                  'request_table_service',
                  'get_order_status',
                  'get_popular_items'
                ]::text[]
              )
              OR EXISTS (
                SELECT 1
                FROM targets t
                WHERE t.schema_name = 'public'
                  AND p.prosrc ILIKE '%' || t.table_name || '%'
              )
            )
        )
    ),
    'realtime_publication',
    (
      SELECT COALESCE(
        jsonb_agg(
          jsonb_build_object(
            'publication', p.pubname,
            'schema', p.schemaname,
            'table', p.tablename
          )
          ORDER BY p.pubname, p.schemaname, p.tablename
        ),
        '[]'::jsonb
      )
      FROM pg_publication_tables p
      JOIN targets t
        ON t.schema_name = p.schemaname
        AND t.table_name = p.tablename
    ),
    'triggers',
    (
      SELECT COALESCE(
        jsonb_agg(
          jsonb_build_object(
            'schema', n.nspname,
            'table', c.relname,
            'name', tr.tgname,
            'definition', pg_get_triggerdef(tr.oid, true)
          )
          ORDER BY n.nspname, c.relname, tr.tgname
        ),
        '[]'::jsonb
      )
      FROM pg_trigger tr
      JOIN pg_class c ON c.oid = tr.tgrelid
      JOIN pg_namespace n ON n.oid = c.relnamespace
      JOIN targets t ON t.schema_name = n.nspname AND t.table_name = c.relname
      WHERE NOT tr.tgisinternal
    ),
    'storage_buckets',
    (
      SELECT COALESCE(
        jsonb_agg(
          jsonb_build_object(
            'id', b.id,
            'name', b.name,
            'public', b.public,
            'file_size_limit', b.file_size_limit,
            'allowed_mime_types', b.allowed_mime_types
          )
          ORDER BY b.id
        ),
        '[]'::jsonb
      )
      FROM storage.buckets b
      WHERE b.id = 'product-images'
    ),
    'functions',
    (
      SELECT COALESCE(
        jsonb_agg(
          jsonb_build_object(
            'name', p.proname,
            'arguments', pg_get_function_identity_arguments(p.oid),
            'security_definer', p.prosecdef,
            'config', p.proconfig,
            'definition', pg_get_functiondef(p.oid)
          )
          ORDER BY p.proname, pg_get_function_identity_arguments(p.oid)
        ),
        '[]'::jsonb
      )
      FROM pg_proc p
      JOIN pg_namespace n ON n.oid = p.pronamespace
      WHERE n.nspname = 'public'
        AND p.prokind = 'f'
        AND (
          p.proname = ANY (
            ARRAY[
              'request_table_service',
              'get_order_status',
              'get_popular_items'
            ]::text[]
          )
          OR EXISTS (
            SELECT 1
            FROM targets t
            WHERE t.schema_name = 'public'
              AND p.prosrc ILIKE '%' || t.table_name || '%'
          )
        )
    )
  )
) AS development_schema;
