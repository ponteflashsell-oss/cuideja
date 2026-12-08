ALTER TABLE public.verificacoes ADD COLUMN IF NOT EXISTS motivo text NOT NULL DEFAULT '';
CREATE OR REPLACE FUNCTION public.admin_decidir_verificacao(_verificacao uuid, _usuario uuid, _decisao text, _motivo text DEFAULT '', _observacoes text DEFAULT '') RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE v public.verificacoes; ultimo uuid;
BEGIN
IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'Acesso restrito à equipe administrativa.'; END IF;
IF _decisao NOT IN ('aprovado','reprovado','em_analise') THEN RAISE EXCEPTION 'Decisão inválida.'; END IF;
IF _decisao='reprovado' AND length(trim(coalesce(_motivo,'')))=0 THEN RAISE EXCEPTION 'Informe o motivo da reprovação.'; END IF;
IF length(coalesce(_motivo,''))>400 OR length(coalesce(_observacoes,''))>400 THEN RAISE EXCEPTION 'Justificativa muito longa.'; END IF;
PERFORM 1 FROM public.profiles WHERE id=_usuario FOR UPDATE;
IF NOT FOUND THEN RAISE EXCEPTION 'Cadastro não encontrado.'; END IF;
SELECT * INTO v FROM public.verificacoes WHERE id=_verificacao AND user_id=_usuario FOR UPDATE;
IF NOT FOUND THEN RAISE EXCEPTION 'Verificação não encontrada.'; END IF;
SELECT id INTO ultimo FROM public.verificacoes WHERE user_id=_usuario ORDER BY created_at DESC,id DESC LIMIT 1;
IF ultimo<>_verificacao THEN RAISE EXCEPTION 'Confira a última verificação antes de decidir.'; END IF;
IF v.status IN ('aprovado','reprovado') THEN RAISE EXCEPTION 'Esta verificação já foi decidida. Atualize os dados.'; END IF;
IF _decisao='aprovado' AND (v.documento_path='' OR v.selfie_path='') THEN RAISE EXCEPTION 'Confira o documento e a foto antes de aprovar.'; END IF;
UPDATE public.verificacoes SET status=_decisao,motivo=trim(coalesce(_motivo,'')),observacoes=coalesce(_observacoes,''),revisao_manual=(_decisao='em_analise'),updated_at=now() WHERE id=_verificacao;
UPDATE public.profiles SET verificado=(_decisao='aprovado'),status_verificacao=_decisao,updated_at=now() WHERE id=_usuario;
INSERT INTO public.admin_auditoria(admin_id,user_id,acao,caminho,detalhe) VALUES(auth.uid(),_usuario,'verificacao_'||_decisao,'verificacao/'||_verificacao,concat_ws(' — ',nullif(trim(_motivo),''),nullif(_observacoes,'')));
END $$;
REVOKE ALL ON FUNCTION public.admin_decidir_verificacao(uuid,uuid,text,text,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.admin_decidir_verificacao(uuid,uuid,text,text,text) TO authenticated;
CREATE OR REPLACE FUNCTION public.admin_definir_acesso(_usuario uuid,_verificado boolean,_justificativa text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE ultimo text;
BEGIN
IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'Acesso restrito à equipe administrativa.'; END IF;
IF length(trim(coalesce(_justificativa,'')))<3 OR length(_justificativa)>400 THEN RAISE EXCEPTION 'Informe uma justificativa de 3 a 400 caracteres.'; END IF;
PERFORM 1 FROM public.profiles WHERE id=_usuario FOR UPDATE;
IF NOT FOUND THEN RAISE EXCEPTION 'Cadastro não encontrado.'; END IF;
SELECT status INTO ultimo FROM public.verificacoes WHERE user_id=_usuario ORDER BY created_at DESC,id DESC LIMIT 1;
IF _verificado AND ultimo IS DISTINCT FROM 'aprovado' THEN RAISE EXCEPTION 'O acesso exige documentos aprovados na última verificação.'; END IF;
UPDATE public.profiles SET verificado=_verificado,status_verificacao=CASE WHEN _verificado THEN 'aprovado' ELSE 'em_analise' END,updated_at=now() WHERE id=_usuario;
INSERT INTO public.admin_auditoria(admin_id,user_id,acao,caminho,detalhe) VALUES(auth.uid(),_usuario,CASE WHEN _verificado THEN 'liberou_acesso' ELSE 'revogou_selo' END,'perfil/'||_usuario,trim(_justificativa));
END $$;
REVOKE ALL ON FUNCTION public.admin_definir_acesso(uuid,boolean,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.admin_definir_acesso(uuid,boolean,text) TO authenticated;