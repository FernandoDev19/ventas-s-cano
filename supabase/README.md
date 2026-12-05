# Mobile auth and Supabase access

The current schema has no business/tenant identifier. This migration therefore
assumes **one Supabase project per business**; do not put multiple businesses in
the same project without first adding tenant ownership to every business table.

## Development rollout

1. Back up the development project. If
   `migrations/20261201210000_secure_anon_access.sql` has not been applied yet,
   apply it first. Then apply
   `migrations/20261201215000_server_sync_timestamps.sql`.
   The first app sync after this change performs a full pull once; subsequent
   pulls use the per-table `server_updated_at` cursor.
2. In Supabase Auth, keep email/password enabled and disable public sign-ups.
   Create staff accounts from the Supabase dashboard, then assign their role in
   `public.profiles`. The app intentionally has no self-registration or
   self-service role changes.
3. To provision an existing Auth user, run a statement like this in the SQL
   Editor, replacing the email and display name:

   ```sql
   INSERT INTO public.profiles (id, name, role)
   SELECT id, 'Dueño', 'admin'::public.user_role
   FROM auth.users
   WHERE email = 'owner@example.com'
   ON CONFLICT (id) DO UPDATE
   SET name = EXCLUDED.name, role = EXCLUDED.role;
   ```

   Use `cashier` or `kitchen` for staff. Only the project owner should assign
   `admin`.
4. Configure mobile with `EXPO_PUBLIC_SUPABASE_URL` and
   `EXPO_PUBLIC_SUPABASE_ANON_KEY`. The menu web also uses its anon key.
   Neither client should contain a `service_role` key.
5. Test login, role permissions, offline sync, product images, menu loading,
   table QR orders, order tracking, and push-token registration before
   promoting the same migration to production.

## Product image Storage setup

Storage is managed by Supabase, so the SQL migration intentionally does not
change `storage.objects` or `storage.buckets`. In the Supabase Dashboard:

1. Create a **public** bucket named `product-images`, with a 5 MB file limit
   and allowed MIME types `image/jpeg`, `image/png`, and `image/webp`.
2. In Storage policies for `storage.objects`, add a SELECT policy for
   `anon` and `authenticated` with:

   ```sql
   bucket_id = 'product-images'
   ```

3. Add an INSERT policy for `authenticated`. Put this expression in the
   **WITH CHECK** field (INSERT policies do not use **USING**):

   ```sql
   bucket_id = 'product-images'
   AND public.user_has_any_role(ARRAY['admin']::text[])
   ```

4. Add a DELETE policy for `authenticated` with that expression in the
   **USING** field. Add an UPDATE policy for `authenticated` with that same
   expression in both the **USING** and **WITH CHECK** fields.

Review existing Storage policies and ensure none grant broader write access.
Do not delete policies for other buckets.

If an upload still fails with an RLS error, verify the bucket and policy:

```sql
SELECT id, name, public
FROM storage.buckets
WHERE id = 'product-images';

SELECT policyname, roles, cmd, qual, with_check
FROM pg_policies
WHERE schemaname = 'storage'
  AND tablename = 'objects';
```

Also confirm that the account used in the mobile app has role `admin` in
`public.profiles` and that the app points to the same Supabase project where
the bucket and policy were created.

The migration exposes menu data and public order submission only through
restricted RPCs; public clients cannot directly read customer, sales, payroll,
or employee tables. A public checkout endpoint can still receive abusive
requests; add CAPTCHA/rate limiting before a high-traffic public launch.

Mobile keeps offline records in SQLite. Before reassigning a device to another
person, sync pending work and clear the app's local data; this migration does
not erase the device's existing database.

If a `service_role` key was ever included in a distributed mobile build, rotate
that key in Supabase. Do not copy it into a client environment file or build
configuration.
