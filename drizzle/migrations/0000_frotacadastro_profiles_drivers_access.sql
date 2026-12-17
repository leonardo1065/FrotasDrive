CREATE TYPE public.app_role AS ENUM ('admin');
CREATE TABLE public.profiles (id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE, display_name text NOT NULL DEFAULT '', avatar_path text, created_at timestamptz NOT NULL DEFAULT now(), CONSTRAINT display_name_length CHECK (length(display_name)<=120));
GRANT SELECT, UPDATE ON public.profiles TO authenticated; GRANT ALL ON public.profiles TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY profiles_read ON public.profiles FOR SELECT TO authenticated USING (id=(select auth.uid()));
CREATE POLICY profiles_update ON public.profiles FOR UPDATE TO authenticated USING(id=(select auth.uid())) WITH CHECK(id=(select auth.uid()));
CREATE TABLE public.user_roles (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE, role public.app_role NOT NULL, UNIQUE(user_id,role));
GRANT SELECT ON public.user_roles TO authenticated; GRANT ALL ON public.user_roles TO service_role;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
CREATE POLICY roles_read ON public.user_roles FOR SELECT TO authenticated USING(user_id=(select auth.uid()));
CREATE FUNCTION public.has_role(_user_id uuid,_role public.app_role) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT EXISTS(SELECT 1 FROM public.user_roles WHERE user_id=_user_id AND role=_role) $$;
REVOKE ALL ON FUNCTION public.has_role(uuid,public.app_role) FROM PUBLIC,anon; GRANT EXECUTE ON FUNCTION public.has_role(uuid,public.app_role) TO authenticated,service_role;
CREATE FUNCTION public.create_user_profile() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN INSERT INTO public.profiles(id,display_name) VALUES(new.id,left(coalesce(new.raw_user_meta_data->>'display_name',''),120)); RETURN new; END $$;
REVOKE ALL ON FUNCTION public.create_user_profile() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER create_profile AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION public.create_user_profile();
CREATE TABLE public.drivers (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), created_by uuid NOT NULL DEFAULT auth.uid(), user_id uuid UNIQUE REFERENCES public.profiles(id) ON DELETE SET NULL,
 nome text NOT NULL CHECK(length(trim(nome)) BETWEEN 1 AND 120), data_nascimento date,
 cep text CHECK(cep IS NULL OR cep='' OR cep ~ '^\d{8}$'), logradouro text CHECK(length(logradouro)<=200), bairro text CHECK(length(bairro)<=120), cidade text CHECK(length(cidade)<=120), uf text CHECK(length(uf)<=2), numero text CHECK(length(numero)<=30), tipo_residencia text CHECK(tipo_residencia IN ('casa','apartamento','outro')), complemento text CHECK(length(complemento)<=200),
 cpf text NOT NULL UNIQUE CHECK(cpf ~ '^\d{11}$'), cnh text CHECK(cnh IS NULL OR cnh='' OR cnh ~ '^\d{1,11}$'), cnh_vencimento date,
 email text CHECK(length(email)<=255), whatsapp text CHECK(whatsapp IS NULL OR whatsapp='' OR whatsapp ~ '^\d{10,11}$'), classificacao int NOT NULL DEFAULT 0 CHECK(classificacao BETWEEN 0 AND 5), foto_path text,
 created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now());
CREATE INDEX drivers_nome_id_idx ON public.drivers(nome,id); CREATE INDEX drivers_created_by_idx ON public.drivers(created_by); CREATE INDEX drivers_cnh_vencimento_idx ON public.drivers(cnh_vencimento);
GRANT SELECT,INSERT,UPDATE,DELETE ON public.drivers TO authenticated; GRANT ALL ON public.drivers TO service_role;
ALTER TABLE public.drivers ENABLE ROW LEVEL SECURITY;
CREATE POLICY drivers_read ON public.drivers FOR SELECT TO authenticated USING(user_id=(select auth.uid()) OR (select public.has_role(auth.uid(),'admin')));
CREATE POLICY drivers_insert ON public.drivers FOR INSERT TO authenticated WITH CHECK((select public.has_role(auth.uid(),'admin')) AND created_by=(select auth.uid()));
CREATE POLICY drivers_update ON public.drivers FOR UPDATE TO authenticated USING(user_id=(select auth.uid()) OR (select public.has_role(auth.uid(),'admin'))) WITH CHECK(user_id=(select auth.uid()) OR (select public.has_role(auth.uid(),'admin')));
CREATE POLICY drivers_delete ON public.drivers FOR DELETE TO authenticated USING((select public.has_role(auth.uid(),'admin')));
CREATE FUNCTION public.validate_driver_write() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$ DECLARE s int; r int; i int; BEGIN
 IF TG_OP='UPDATE' AND (new.id IS DISTINCT FROM old.id OR new.created_by IS DISTINCT FROM old.created_by OR new.created_at IS DISTINCT FROM old.created_at) THEN RAISE EXCEPTION 'Campos de controle não podem ser alterados'; END IF;
 IF TG_OP='UPDATE' AND new.user_id IS DISTINCT FROM old.user_id AND auth.uid() IS NOT NULL AND NOT public.has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'Somente administrador pode vincular contas'; END IF;
 IF new.cpf ~ '^(\d)\1{10}$' THEN RAISE EXCEPTION 'CPF inválido'; END IF;
 FOR i IN 9..10 LOOP s:=0; FOR r IN 1..i LOOP s:=s+substring(new.cpf,r,1)::int*(i+2-r); END LOOP; r:=(s*10)%11; IF r=10 THEN r:=0; END IF; IF r<>substring(new.cpf,i+1,1)::int THEN RAISE EXCEPTION 'CPF inválido'; END IF; END LOOP;
 IF new.foto_path IS NOT NULL AND new.foto_path NOT LIKE new.id::text||'/%' THEN RAISE EXCEPTION 'Foto inválida'; END IF;
 IF new.email IS NOT NULL AND new.email<>'' AND new.email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' THEN RAISE EXCEPTION 'E-mail inválido'; END IF;
 new.updated_at:=now(); RETURN new; END $$;
REVOKE ALL ON FUNCTION public.validate_driver_write() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER validate_driver BEFORE INSERT OR UPDATE ON public.drivers FOR EACH ROW EXECUTE FUNCTION public.validate_driver_write();
CREATE FUNCTION public.admin_accounts() RETURNS TABLE(user_id uuid,email text,verified boolean,driver_id uuid,driver_name text) LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$ BEGIN
 IF NOT public.has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'Acesso negado'; END IF;
 RETURN QUERY SELECT u.id,u.email::text,u.email_confirmed_at IS NOT NULL,d.id,d.nome FROM auth.users u LEFT JOIN public.drivers d ON d.user_id=u.id ORDER BY u.created_at DESC; END $$;
REVOKE ALL ON FUNCTION public.admin_accounts() FROM PUBLIC,anon; GRANT EXECUTE ON FUNCTION public.admin_accounts() TO authenticated;
CREATE FUNCTION public.assign_driver(_driver_id uuid,_user_id uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN
 IF NOT public.has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'Acesso negado'; END IF;
 IF _user_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM auth.users WHERE id=_user_id AND email_confirmed_at IS NOT NULL) THEN RAISE EXCEPTION 'Conta não confirmada'; END IF;
 UPDATE public.drivers SET user_id=_user_id WHERE id=_driver_id;
 IF NOT FOUND THEN RAISE EXCEPTION 'Motorista não encontrado'; END IF; END $$;
REVOKE ALL ON FUNCTION public.assign_driver(uuid,uuid) FROM PUBLIC,anon; GRANT EXECUTE ON FUNCTION public.assign_driver(uuid,uuid) TO authenticated;
CREATE POLICY driver_photos_read ON storage.objects FOR SELECT TO authenticated USING(bucket_id='driver-photos' AND ((select public.has_role(auth.uid(),'admin')) OR (storage.foldername(name))[1] IN (SELECT id::text FROM public.drivers WHERE user_id=(select auth.uid()))));
CREATE POLICY driver_photos_insert ON storage.objects FOR INSERT TO authenticated WITH CHECK(bucket_id='driver-photos' AND ((select public.has_role(auth.uid(),'admin')) OR (storage.foldername(name))[1] IN (SELECT id::text FROM public.drivers WHERE user_id=(select auth.uid()))));
CREATE POLICY driver_photos_delete ON storage.objects FOR DELETE TO authenticated USING(bucket_id='driver-photos' AND ((select public.has_role(auth.uid(),'admin')) OR (storage.foldername(name))[1] IN (SELECT id::text FROM public.drivers WHERE user_id=(select auth.uid()))));
CREATE POLICY profile_photos_read ON storage.objects FOR SELECT TO authenticated USING(bucket_id='profile-photos' AND (storage.foldername(name))[1]=(select auth.uid())::text);
CREATE POLICY profile_photos_insert ON storage.objects FOR INSERT TO authenticated WITH CHECK(bucket_id='profile-photos' AND (storage.foldername(name))[1]=(select auth.uid())::text);
CREATE POLICY profile_photos_delete ON storage.objects FOR DELETE TO authenticated USING(bucket_id='profile-photos' AND (storage.foldername(name))[1]=(select auth.uid())::text);