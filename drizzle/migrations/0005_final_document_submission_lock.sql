CREATE INDEX IF NOT EXISTS verificacoes_user_created_idx ON public.verificacoes(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS documentos_user_created_idx ON public.documentos(user_id, created_at DESC);
CREATE OR REPLACE FUNCTION public.documentos_editaveis() RETURNS boolean LANGUAGE sql STABLE SET search_path = public AS $$ SELECT NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND verificado) AND NOT EXISTS (SELECT 1 FROM public.verificacoes WHERE user_id = auth.uid() AND status = 'aprovado') AND COALESCE((SELECT status = 'reprovado' FROM public.verificacoes WHERE user_id = auth.uid() ORDER BY created_at DESC LIMIT 1), true) $$;
REVOKE ALL ON FUNCTION public.documentos_editaveis() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.documentos_editaveis() TO authenticated, service_role;
CREATE OR REPLACE FUNCTION public.proteger_documentos() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$ BEGIN
IF auth.uid() IS NOT NULL AND NOT public.has_role(auth.uid(), 'admin') THEN
PERFORM pg_advisory_xact_lock(hashtextextended(auth.uid()::text, 0));
IF NOT public.documentos_editaveis() THEN RAISE EXCEPTION 'Documentos enviados ou aprovados não podem ser alterados.'; END IF;
END IF;
IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
RETURN NEW; END $$;
CREATE TRIGGER proteger_documentos BEFORE INSERT OR UPDATE OR DELETE ON public.documentos FOR EACH ROW EXECUTE FUNCTION public.proteger_documentos();
CREATE TRIGGER proteger_verificacoes BEFORE INSERT OR UPDATE OR DELETE ON public.verificacoes FOR EACH ROW EXECUTE FUNCTION public.proteger_documentos();
CREATE OR REPLACE FUNCTION public.proteger_aprovacao_perfil() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$ BEGIN
IF auth.uid() IS NOT NULL AND NOT public.has_role(auth.uid(), 'admin') THEN
IF NEW.verificado IS DISTINCT FROM OLD.verificado THEN RAISE EXCEPTION 'Somente a equipe pode alterar a aprovação.'; END IF;
IF (OLD.verificado OR EXISTS (SELECT 1 FROM public.verificacoes WHERE user_id = OLD.id AND status = 'aprovado')) AND (NEW.selfie_url IS DISTINCT FROM OLD.selfie_url OR NEW.status_verificacao IS DISTINCT FROM OLD.status_verificacao) THEN RAISE EXCEPTION 'Documentos aprovados não podem ser alterados.'; END IF;
IF NEW.status_verificacao = 'aprovado' AND NEW.status_verificacao IS DISTINCT FROM OLD.status_verificacao THEN RAISE EXCEPTION 'Somente a equipe pode aprovar.'; END IF;
END IF; RETURN NEW; END $$;
CREATE TRIGGER proteger_aprovacao_perfil BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.proteger_aprovacao_perfil();
ALTER POLICY verif_owner_insert ON storage.objects WITH CHECK (bucket_id='verificacoes' AND (storage.foldername(name))[1]=(SELECT auth.uid())::text AND (SELECT public.documentos_editaveis()));
ALTER POLICY verif_owner_update ON storage.objects USING (bucket_id='verificacoes' AND (storage.foldername(name))[1]=(SELECT auth.uid())::text AND (SELECT public.documentos_editaveis())) WITH CHECK (bucket_id='verificacoes' AND (storage.foldername(name))[1]=(SELECT auth.uid())::text AND (SELECT public.documentos_editaveis()));
ALTER POLICY verif_owner_delete ON storage.objects USING (bucket_id='verificacoes' AND (storage.foldername(name))[1]=(SELECT auth.uid())::text AND (SELECT public.documentos_editaveis()));
CREATE OR REPLACE FUNCTION public.enviar_documentos_final(_documento text, _selfie text, _nome text, _mime text, _tamanho bigint) RETURNS uuid LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$ DECLARE _id uuid; _uid uuid := auth.uid(); BEGIN
IF _uid IS NULL THEN RAISE EXCEPTION 'Entre novamente para enviar.'; END IF;
PERFORM pg_advisory_xact_lock(hashtextextended(_uid::text, 0));
IF NOT public.documentos_editaveis() THEN RAISE EXCEPTION 'Seu envio já foi confirmado ou aprovado.'; END IF;
IF _documento NOT LIKE _uid::text || '/%' OR _selfie NOT LIKE _uid::text || '/%' OR _documento = _selfie THEN RAISE EXCEPTION 'Prepare o documento e a foto de conferência.'; END IF;
IF NOT EXISTS (SELECT 1 FROM storage.objects WHERE bucket_id='verificacoes' AND name=_documento) OR NOT EXISTS (SELECT 1 FROM storage.objects WHERE bucket_id='verificacoes' AND name=_selfie) THEN RAISE EXCEPTION 'Os arquivos ainda não foram guardados. Tente novamente.'; END IF;
INSERT INTO public.documentos(user_id,caminho,tipo,origem,mime,nome_arquivo,tamanho) VALUES (_uid,_documento,'documento_oficial','upload',_mime,left(_nome,200),_tamanho);
INSERT INTO public.verificacoes(user_id,documento_path,selfie_path,status,tipo_documento,antecedentes_status,observacoes) VALUES (_uid,_documento,_selfie,'em_analise','outro','nao_consultado','Envio final confirmado pelo titular. Aguardando conferência manual da equipe.') RETURNING id INTO _id;
UPDATE public.profiles SET selfie_url=_selfie,status_verificacao='pendente' WHERE id=_uid;
RETURN _id; END $$;
REVOKE ALL ON FUNCTION public.enviar_documentos_final(text,text,text,text,bigint) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.enviar_documentos_final(text,text,text,text,bigint) TO authenticated;
