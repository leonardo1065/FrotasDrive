ALTER TABLE public.drivers ADD COLUMN tipo_veiculo text;
ALTER TABLE public.drivers ADD CONSTRAINT drivers_tipo_veiculo_check CHECK (tipo_veiculo IN ('carro','moto','van','caminhao','outro'));
COMMENT ON COLUMN public.drivers.tipo_veiculo IS 'Tipo de veículo: carro, moto, van, caminhao ou outro. Nulo permanece permitido para compatibilidade com registros e clientes anteriores; register_my_driver exige um valor válido.';

CREATE FUNCTION public.register_my_driver(_nome text, _cpf text, _tipo_veiculo text)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_email text;
  v_cpf text;
  v_driver_id uuid;
  v_constraint text;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION USING ERRCODE='42501', MESSAGE='Autenticação necessária';
  END IF;
  SELECT u.email::text INTO v_email
  FROM auth.users AS u
  WHERE u.id=v_user_id AND u.email_confirmed_at IS NOT NULL AND u.email IS NOT NULL;
  IF NOT FOUND THEN
    RAISE EXCEPTION USING ERRCODE='42501', MESSAGE='Confirme o e-mail da conta antes de cadastrar sua ficha';
  END IF;
  IF _nome IS NULL OR length(btrim(_nome)) NOT BETWEEN 1 AND 120 THEN
    RAISE EXCEPTION USING ERRCODE='22023', MESSAGE='Informe um nome de até 120 caracteres';
  END IF;
  IF _tipo_veiculo IS NULL OR _tipo_veiculo NOT IN ('carro','moto','van','caminhao','outro') THEN
    RAISE EXCEPTION USING ERRCODE='22023', MESSAGE='Tipo de veículo inválido';
  END IF;
  IF _cpf IS NULL OR length(_cpf)>32 OR _cpf !~ '^[0-9.[:space:]-]+$' THEN
    RAISE EXCEPTION USING ERRCODE='22023', MESSAGE='CPF inválido';
  END IF;
  v_cpf := regexp_replace(_cpf,'[^0-9]','','g');
  IF v_cpf !~ '^[0-9]{11}$' THEN
    RAISE EXCEPTION USING ERRCODE='22023', MESSAGE='CPF inválido';
  END IF;

  -- Serialize registration attempts for the same caller; unique constraints also
  -- protect against concurrent administrative links or another caller's CPF.
  PERFORM pg_advisory_xact_lock(hashtextextended(v_user_id::text,0));
  IF EXISTS(SELECT 1 FROM public.drivers WHERE user_id=v_user_id) THEN
    RAISE EXCEPTION USING ERRCODE='23505', MESSAGE='Sua conta já possui uma ficha de motorista';
  END IF;
  -- No lookup by CPF is used to claim, update or link any existing driver.
  -- The existing validate_driver trigger checks the CPF digits on this insert.
  INSERT INTO public.profiles(id) VALUES(v_user_id) ON CONFLICT(id) DO NOTHING;
  BEGIN
    INSERT INTO public.drivers(nome,cpf,tipo_veiculo,created_by,user_id,email,classificacao)
    VALUES(btrim(_nome),v_cpf,_tipo_veiculo,v_user_id,v_user_id,v_email,0)
    RETURNING id INTO v_driver_id;
  EXCEPTION WHEN unique_violation THEN
    GET STACKED DIAGNOSTICS v_constraint=CONSTRAINT_NAME;
    IF v_constraint='drivers_cpf_key' THEN
      RAISE EXCEPTION USING ERRCODE='23505', MESSAGE='CPF já cadastrado; nenhuma ficha existente foi vinculada';
    ELSIF v_constraint='drivers_user_id_key' THEN
      RAISE EXCEPTION USING ERRCODE='23505', MESSAGE='Sua conta já possui uma ficha de motorista';
    ELSE
      RAISE;
    END IF;
  END;
  RETURN v_driver_id;
END;
$$;
REVOKE ALL ON FUNCTION public.register_my_driver(text,text,text) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.register_my_driver(text,text,text) TO authenticated;
COMMENT ON FUNCTION public.register_my_driver(text,text,text) IS 'Cria exclusivamente a ficha do chamador confirmado; titular, criador, e-mail e classificação são definidos no servidor. Não altera roles nem vincula CPF existente.';

CREATE FUNCTION public.claim_initial_admin()
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE v_user_id uuid := auth.uid();
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION USING ERRCODE='42501', MESSAGE='Autenticação necessária';
  END IF;
  IF NOT EXISTS(SELECT 1 FROM auth.users AS u WHERE u.id=v_user_id AND u.email_confirmed_at IS NOT NULL AND u.email::text COLLATE "C" = 'lpteck@gmail.com' COLLATE "C") THEN
    RAISE EXCEPTION USING ERRCODE='42501', MESSAGE='Conta não autorizada a solicitar administração';
  END IF;
  INSERT INTO public.user_roles(user_id,role) VALUES(v_user_id,'admin') ON CONFLICT(user_id,role) DO NOTHING;
  RETURN true;
END;
$$;
REVOKE ALL ON FUNCTION public.claim_initial_admin() FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.claim_initial_admin() TO authenticated;
COMMENT ON FUNCTION public.claim_initial_admin() IS 'Concessão idempotente de admin somente ao chamador cujo e-mail real da conta é exatamente lpteck@gmail.com e já foi confirmado. Não confia em metadados ou e-mail do JWT.';

-- Backfill of the new bootstrap mechanism for the designated, already verified
-- account. Never edits auth.users or credentials and never removes other roles.
INSERT INTO public.user_roles(user_id,role)
SELECT u.id,'admin'::public.app_role FROM auth.users AS u
WHERE u.email_confirmed_at IS NOT NULL AND u.email::text COLLATE "C" = 'lpteck@gmail.com' COLLATE "C"
ON CONFLICT(user_id,role) DO NOTHING;

-- Migration assertions. Every fixture and RPC write is inside a subtransaction
-- that is deliberately rolled back; real profiles/drivers/roles are preserved.
DO $$
DECLARE
  v_uid uuid;
  v_email text;
  v_id uuid;
  v_fixture uuid;
  v_type text;
  v_row public.drivers%ROWTYPE;
  v_before bigint;
  v_expected_rejection boolean;
  v_previous_sub text := current_setting('request.jwt.claim.sub',true);
  v_previous_claims text := current_setting('request.jwt.claims',true);
BEGIN
  IF has_function_privilege('anon','public.register_my_driver(text,text,text)','EXECUTE') OR has_function_privilege('anon','public.claim_initial_admin()','EXECUTE') THEN RAISE EXCEPTION 'Anonymous function privilege regression'; END IF;
  IF NOT has_function_privilege('authenticated','public.register_my_driver(text,text,text)','EXECUTE') OR NOT has_function_privilege('authenticated','public.claim_initial_admin()','EXECUTE') THEN RAISE EXCEPTION 'Authenticated function privilege missing'; END IF;
  PERFORM set_config('request.jwt.claim.sub','',true);
  PERFORM set_config('request.jwt.claims','{}',true);
  v_expected_rejection:=false;
  BEGIN PERFORM public.register_my_driver('Teste de migração','52998224725','carro'); EXCEPTION WHEN insufficient_privilege THEN v_expected_rejection:=true; END;
  IF NOT v_expected_rejection THEN RAISE EXCEPTION 'Registration accepted unauthenticated caller'; END IF;
  v_expected_rejection:=false;
  BEGIN PERFORM public.claim_initial_admin(); EXCEPTION WHEN insufficient_privilege THEN v_expected_rejection:=true; END;
  IF NOT v_expected_rejection THEN RAISE EXCEPTION 'Admin claim accepted unauthenticated caller'; END IF;

  SELECT u.id,u.email::text INTO v_uid,v_email FROM auth.users u
  WHERE u.email::text COLLATE "C" = 'lpteck@gmail.com' COLLATE "C" AND u.email_confirmed_at IS NOT NULL LIMIT 1;
  IF v_uid IS NOT NULL THEN
    PERFORM set_config('request.jwt.claim.sub',v_uid::text,true);
    PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',v_uid,'role','authenticated')::text,true);
    IF NOT public.claim_initial_admin() OR NOT public.claim_initial_admin() THEN RAISE EXCEPTION 'Verified initial admin claim failed'; END IF;
    IF NOT EXISTS(SELECT 1 FROM public.user_roles WHERE user_id=v_uid AND role='admin') THEN RAISE EXCEPTION 'Initial admin role missing'; END IF;

    IF NOT EXISTS(SELECT 1 FROM public.drivers WHERE user_id=v_uid OR cpf IN ('52998224725','11144477735')) THEN
      SELECT count(*) INTO v_before FROM public.drivers;
      FOREACH v_type IN ARRAY ARRAY['carro','moto','van','caminhao','outro'] LOOP
        BEGIN
          v_id:=public.register_my_driver('  Teste de migração  ','529.982.247-25',v_type);
          SELECT * INTO STRICT v_row FROM public.drivers WHERE id=v_id;
          IF v_row.user_id IS DISTINCT FROM v_uid OR v_row.created_by IS DISTINCT FROM v_uid OR v_row.email IS DISTINCT FROM v_email OR v_row.classificacao<>0 OR v_row.cpf<>'52998224725' OR v_row.nome<>'Teste de migração' OR v_row.tipo_veiculo IS DISTINCT FROM v_type THEN RAISE EXCEPTION 'Self registration field validation failed'; END IF;
          v_expected_rejection:=false;
          BEGIN PERFORM public.register_my_driver('Segundo cadastro','11144477735','carro'); EXCEPTION WHEN unique_violation THEN v_expected_rejection:=true; END;
          IF NOT v_expected_rejection THEN RAISE EXCEPTION 'Second driver registration was accepted'; END IF;
          IF (SELECT count(*) FROM public.drivers WHERE user_id=v_uid)<>1 THEN RAISE EXCEPTION 'More than one driver linked to caller'; END IF;
          RAISE EXCEPTION USING ERRCODE='P0099',MESSAGE='rollback successful registration fixture';
        EXCEPTION WHEN SQLSTATE 'P0099' THEN NULL;
        END;
      END LOOP;
      v_expected_rejection:=false;
      BEGIN PERFORM public.register_my_driver('Teste de migração','52998224725','onibus'); EXCEPTION WHEN invalid_parameter_value THEN v_expected_rejection:=true; END;
      IF NOT v_expected_rejection THEN RAISE EXCEPTION 'Invalid vehicle type accepted'; END IF;
      v_expected_rejection:=false;
      BEGIN PERFORM public.register_my_driver('Teste de migração','52998224725',NULL); EXCEPTION WHEN invalid_parameter_value THEN v_expected_rejection:=true; END;
      IF NOT v_expected_rejection THEN RAISE EXCEPTION 'Null vehicle type accepted'; END IF;
      v_expected_rejection:=false;
      BEGIN PERFORM public.register_my_driver('Teste de migração','52998224724','carro'); EXCEPTION WHEN raise_exception THEN v_expected_rejection:=true; END;
      IF NOT v_expected_rejection THEN RAISE EXCEPTION 'Existing CPF trigger did not reject incorrect digits'; END IF;
      v_expected_rejection:=false;
      BEGIN PERFORM public.register_my_driver('Teste de migração','11111111111','carro'); EXCEPTION WHEN raise_exception THEN v_expected_rejection:=true; END;
      IF NOT v_expected_rejection THEN RAISE EXCEPTION 'Existing CPF trigger did not reject repeated digits'; END IF;
      BEGIN
        INSERT INTO public.drivers(nome,cpf,created_by,user_id) VALUES('Fixture CPF existente','52998224725',v_uid,NULL) RETURNING id INTO v_fixture;
        v_expected_rejection:=false;
        BEGIN PERFORM public.register_my_driver('Teste de migração','52998224725','carro'); EXCEPTION WHEN unique_violation THEN v_expected_rejection:=true; END;
        IF NOT v_expected_rejection THEN RAISE EXCEPTION 'Duplicate CPF was accepted'; END IF;
        IF EXISTS(SELECT 1 FROM public.drivers WHERE id=v_fixture AND user_id IS NOT NULL) THEN RAISE EXCEPTION 'Existing driver was claimed'; END IF;
        RAISE EXCEPTION USING ERRCODE='P0099',MESSAGE='rollback duplicate CPF fixture';
      EXCEPTION WHEN SQLSTATE 'P0099' THEN NULL;
      END;
      IF (SELECT count(*) FROM public.drivers)<>v_before THEN RAISE EXCEPTION 'Migration fixtures were not rolled back'; END IF;
    END IF;
  END IF;
  PERFORM set_config('request.jwt.claim.sub',coalesce(v_previous_sub,''),true);
  PERFORM set_config('request.jwt.claims',coalesce(v_previous_claims,'{}'),true);
END;
$$;