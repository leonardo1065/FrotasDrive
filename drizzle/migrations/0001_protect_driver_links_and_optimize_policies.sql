ALTER POLICY drivers_read ON public.drivers USING(user_id=(select auth.uid()) OR (select public.has_role((select auth.uid()),'admin')));
ALTER POLICY drivers_insert ON public.drivers WITH CHECK((select public.has_role((select auth.uid()),'admin')) AND created_by=(select auth.uid()));
ALTER POLICY drivers_update ON public.drivers USING(user_id=(select auth.uid()) OR (select public.has_role((select auth.uid()),'admin'))) WITH CHECK(user_id=(select auth.uid()) OR (select public.has_role((select auth.uid()),'admin')));
ALTER POLICY drivers_delete ON public.drivers USING((select public.has_role((select auth.uid()),'admin')));
ALTER POLICY driver_photos_read ON storage.objects USING(bucket_id='driver-photos' AND ((select public.has_role((select auth.uid()),'admin')) OR (storage.foldername(name))[1] IN (SELECT id::text FROM public.drivers WHERE user_id=(select auth.uid()))));
ALTER POLICY driver_photos_insert ON storage.objects WITH CHECK(bucket_id='driver-photos' AND ((select public.has_role((select auth.uid()),'admin')) OR (storage.foldername(name))[1] IN (SELECT id::text FROM public.drivers WHERE user_id=(select auth.uid()))));
ALTER POLICY driver_photos_delete ON storage.objects USING(bucket_id='driver-photos' AND ((select public.has_role((select auth.uid()),'admin')) OR (storage.foldername(name))[1] IN (SELECT id::text FROM public.drivers WHERE user_id=(select auth.uid()))));
REVOKE UPDATE ON public.profiles FROM authenticated; GRANT UPDATE(display_name,avatar_path) ON public.profiles TO authenticated;
CREATE FUNCTION public.validate_driver_link() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN
 IF new.user_id IS NOT NULL AND (TG_OP='INSERT' OR new.user_id IS DISTINCT FROM old.user_id) AND NOT EXISTS(SELECT 1 FROM auth.users WHERE id=new.user_id AND email_confirmed_at IS NOT NULL) THEN RAISE EXCEPTION 'Conta não confirmada'; END IF; RETURN new; END $$;
REVOKE ALL ON FUNCTION public.validate_driver_link() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER validate_driver_link BEFORE INSERT OR UPDATE ON public.drivers FOR EACH ROW EXECUTE FUNCTION public.validate_driver_link();