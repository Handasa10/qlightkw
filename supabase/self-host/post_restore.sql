-- Run on the self-hosted database after every restore from the hosted project.
-- `supabase db dump` leaves out Supabase's own schemas (auth, storage), so objects the
-- project added there have to be recreated by hand. Safe to run more than once.

-- 1. New sign-ups get a profile, role and wishlist (trigger lives on auth.users)
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- 2. Storage access rules (copied from the hosted project's storage.objects policies)
DROP POLICY IF EXISTS "Admin can delete blog images" ON storage.objects;
CREATE POLICY "Admin can delete blog images" ON storage.objects AS PERMISSIVE FOR DELETE TO public
  USING (((bucket_id = 'blog-images'::text) AND ( SELECT public.is_admin() AS is_admin)));
DROP POLICY IF EXISTS "Admin can delete project images" ON storage.objects;
CREATE POLICY "Admin can delete project images" ON storage.objects AS PERMISSIVE FOR DELETE TO public
  USING (((bucket_id = 'project-images'::text) AND ( SELECT public.is_admin() AS is_admin)));
DROP POLICY IF EXISTS "Admin can upload blog images" ON storage.objects;
CREATE POLICY "Admin can upload blog images" ON storage.objects AS PERMISSIVE FOR INSERT TO public
  WITH CHECK (((bucket_id = 'blog-images'::text) AND ( SELECT public.is_admin() AS is_admin)));
DROP POLICY IF EXISTS "Admin can upload project images" ON storage.objects;
CREATE POLICY "Admin can upload project images" ON storage.objects AS PERMISSIVE FOR INSERT TO public
  WITH CHECK (((bucket_id = 'project-images'::text) AND ( SELECT public.is_admin() AS is_admin)));
DROP POLICY IF EXISTS "Admins can delete from hero-section" ON storage.objects;
CREATE POLICY "Admins can delete from hero-section" ON storage.objects AS PERMISSIVE FOR DELETE TO public
  USING (((bucket_id = 'hero-section'::text) AND public.is_admin()));
DROP POLICY IF EXISTS "Admins can delete product images" ON storage.objects;
CREATE POLICY "Admins can delete product images" ON storage.objects AS PERMISSIVE FOR DELETE TO authenticated
  USING (((bucket_id = 'product-images'::text) AND public.is_admin()));
DROP POLICY IF EXISTS "Admins can update hero-section files" ON storage.objects;
CREATE POLICY "Admins can update hero-section files" ON storage.objects AS PERMISSIVE FOR UPDATE TO public
  USING (((bucket_id = 'hero-section'::text) AND public.is_admin()));
DROP POLICY IF EXISTS "Admins can update product images" ON storage.objects;
CREATE POLICY "Admins can update product images" ON storage.objects AS PERMISSIVE FOR UPDATE TO authenticated
  USING (((bucket_id = 'product-images'::text) AND public.is_admin()));
DROP POLICY IF EXISTS "Admins can upload product images" ON storage.objects;
CREATE POLICY "Admins can upload product images" ON storage.objects AS PERMISSIVE FOR INSERT TO authenticated
  WITH CHECK (((bucket_id = 'product-images'::text) AND public.is_admin()));
DROP POLICY IF EXISTS "Admins can upload to hero-section" ON storage.objects;
CREATE POLICY "Admins can upload to hero-section" ON storage.objects AS PERMISSIVE FOR INSERT TO public
  WITH CHECK (((bucket_id = 'hero-section'::text) AND public.is_admin()));
DROP POLICY IF EXISTS "Admins read quote requests" ON storage.objects;
CREATE POLICY "Admins read quote requests" ON storage.objects AS PERMISSIVE FOR SELECT TO authenticated
  USING (((bucket_id = 'quote-requests'::text) AND public.has_role(auth.uid(), 'admin'::public.app_role)));
DROP POLICY IF EXISTS "Allow admin delete from Hero_image_1" ON storage.objects;
CREATE POLICY "Allow admin delete from Hero_image_1" ON storage.objects AS PERMISSIVE FOR DELETE TO public
  USING (((bucket_id = 'Hero_image_1'::text) AND public.is_admin()));
DROP POLICY IF EXISTS "Allow admin delete from Hero_image_2" ON storage.objects;
CREATE POLICY "Allow admin delete from Hero_image_2" ON storage.objects AS PERMISSIVE FOR DELETE TO public
  USING (((bucket_id = 'Hero_image_2'::text) AND public.is_admin()));
DROP POLICY IF EXISTS "Allow admin delete from Hero_image_3" ON storage.objects;
CREATE POLICY "Allow admin delete from Hero_image_3" ON storage.objects AS PERMISSIVE FOR DELETE TO public
  USING (((bucket_id = 'Hero_image_3'::text) AND public.is_admin()));
DROP POLICY IF EXISTS "Allow admin upload to Hero_image_1" ON storage.objects;
CREATE POLICY "Allow admin upload to Hero_image_1" ON storage.objects AS PERMISSIVE FOR INSERT TO public
  WITH CHECK (((bucket_id = 'Hero_image_1'::text) AND public.is_admin()));
DROP POLICY IF EXISTS "Allow admin upload to Hero_image_2" ON storage.objects;
CREATE POLICY "Allow admin upload to Hero_image_2" ON storage.objects AS PERMISSIVE FOR INSERT TO public
  WITH CHECK (((bucket_id = 'Hero_image_2'::text) AND public.is_admin()));
DROP POLICY IF EXISTS "Allow admin upload to Hero_image_3" ON storage.objects;
CREATE POLICY "Allow admin upload to Hero_image_3" ON storage.objects AS PERMISSIVE FOR INSERT TO public
  WITH CHECK (((bucket_id = 'Hero_image_3'::text) AND public.is_admin()));
DROP POLICY IF EXISTS "Allow public read access on Hero_image_1" ON storage.objects;
CREATE POLICY "Allow public read access on Hero_image_1" ON storage.objects AS PERMISSIVE FOR SELECT TO public
  USING ((bucket_id = 'Hero_image_1'::text));
DROP POLICY IF EXISTS "Allow public read access on Hero_image_2" ON storage.objects;
CREATE POLICY "Allow public read access on Hero_image_2" ON storage.objects AS PERMISSIVE FOR SELECT TO public
  USING ((bucket_id = 'Hero_image_2'::text));
DROP POLICY IF EXISTS "Allow public read access on Hero_image_3" ON storage.objects;
CREATE POLICY "Allow public read access on Hero_image_3" ON storage.objects AS PERMISSIVE FOR SELECT TO public
  USING ((bucket_id = 'Hero_image_3'::text));
DROP POLICY IF EXISTS "Anyone can view hero-section files" ON storage.objects;
CREATE POLICY "Anyone can view hero-section files" ON storage.objects AS PERMISSIVE FOR SELECT TO public
  USING ((bucket_id = 'hero-section'::text));
DROP POLICY IF EXISTS "Anyone can view product images" ON storage.objects;
CREATE POLICY "Anyone can view product images" ON storage.objects AS PERMISSIVE FOR SELECT TO public
  USING ((bucket_id = 'product-images'::text));
DROP POLICY IF EXISTS "Public read access for blog images" ON storage.objects;
CREATE POLICY "Public read access for blog images" ON storage.objects AS PERMISSIVE FOR SELECT TO public
  USING ((bucket_id = 'blog-images'::text));
DROP POLICY IF EXISTS "Public read access for project images" ON storage.objects;
CREATE POLICY "Public read access for project images" ON storage.objects AS PERMISSIVE FOR SELECT TO public
  USING ((bucket_id = 'project-images'::text));

-- 3. Table grants: the self-hosted default privileges open every new table to anon and
--    authenticated. On the hosted project these two are service_role only.
REVOKE ALL ON public.ql_control FROM anon, authenticated;
REVOKE ALL ON public.ql_jobs FROM anon, authenticated;

-- 4. Report
SELECT (SELECT count(*) FROM pg_trigger WHERE tgname = 'on_auth_user_created') AS signup_trigger,
       (SELECT count(*) FROM pg_policies WHERE schemaname = 'storage' AND tablename = 'objects') AS storage_policies,
       has_table_privilege('anon', 'public.ql_jobs', 'select') AS anon_can_read_ql_jobs;
