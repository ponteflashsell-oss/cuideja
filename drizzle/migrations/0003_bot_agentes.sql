ALTER TABLE public.bot_incidentes ADD COLUMN agente text NOT NULL DEFAULT 'chefe';
CREATE INDEX bot_incidentes_agente_idx ON public.bot_incidentes (agente, status);