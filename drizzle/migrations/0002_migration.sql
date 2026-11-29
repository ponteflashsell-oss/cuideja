CREATE TABLE public.bot_varreduras (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  origem text NOT NULL DEFAULT 'automatica',
  iniciado_em timestamptz NOT NULL DEFAULT now(),
  concluido_em timestamptz,
  status text NOT NULL DEFAULT 'rodando',
  itens_verificados integer NOT NULL DEFAULT 0,
  incidentes_novos integer NOT NULL DEFAULT 0,
  log jsonb NOT NULL DEFAULT '[]'::jsonb
);
CREATE TABLE public.bot_incidentes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  chave text NOT NULL UNIQUE,
  categoria text NOT NULL,
  severidade text NOT NULL DEFAULT 'media',
  titulo text NOT NULL,
  detalhe text NOT NULL DEFAULT '',
  usuario_id uuid,
  referencia text,
  status text NOT NULL DEFAULT 'aberto',
  resolvido_por uuid,
  resolvido_em timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX bot_incidentes_status_idx ON public.bot_incidentes (status, created_at DESC);
CREATE INDEX bot_varreduras_inicio_idx ON public.bot_varreduras (iniciado_em DESC);
GRANT SELECT, UPDATE ON public.bot_incidentes TO authenticated;
GRANT SELECT ON public.bot_varreduras TO authenticated;
GRANT ALL ON public.bot_incidentes TO service_role;
GRANT ALL ON public.bot_varreduras TO service_role;
ALTER TABLE public.bot_incidentes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bot_varreduras ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins leem incidentes" ON public.bot_incidentes FOR SELECT TO authenticated USING ((select public.has_role((select auth.uid()), 'admin')));
CREATE POLICY "Admins revisam incidentes" ON public.bot_incidentes FOR UPDATE TO authenticated USING ((select public.has_role((select auth.uid()), 'admin'))) WITH CHECK ((select public.has_role((select auth.uid()), 'admin')));
CREATE POLICY "Admins leem varreduras" ON public.bot_varreduras FOR SELECT TO authenticated USING ((select public.has_role((select auth.uid()), 'admin')));