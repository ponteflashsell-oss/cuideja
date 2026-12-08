import { erroAdmin } from "@/lib/erros-admin";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { rodarVarreduraGuardiao, revisarIncidente } from "@/lib/guardiao.functions";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { Check, Radar, X } from "lucide-react";
import { useEffect, useState } from "react";
import { ChatEscritorio, EscritorioCena, montarConversa } from "./EscritorioCena";
import { AGENTES, type AgenteId } from "@/lib/guardiao-regras";

type Linha = { hora: string; texto: string; nivel: "ok" | "alerta" | "erro"; agente?: AgenteId };

export function EscritorioChefe({ onAbrirCadastro }: { onAbrirCadastro?: (id: string) => void }) {
  const qc = useQueryClient();
  const [filtro, setFiltro] = useState<AgenteId | "todos">("todos");
  const rodar = useServerFn(rodarVarreduraGuardiao);
  const revisar = useServerFn(revisarIncidente);

  const varreduras = useQuery({
    queryKey: ["bot_varreduras"],
    refetchInterval: 20000,
    queryFn: async () => {
      const { data, error } = await supabase.from("bot_varreduras").select("*").order("iniciado_em", { ascending: false }).limit(20);
      if (error) throw error;
      return data;
    },
  });
  const incidentes = useQuery({
    queryKey: ["bot_incidentes"],
    refetchInterval: 20000,
    queryFn: async () => {
      const { data, error } = await supabase.from("bot_incidentes").select("*").eq("status", "aberto").order("created_at", { ascending: false }).limit(100);
      if (error) throw error;
      return data;
    },
  });

  const varrer = useMutation({
    mutationFn: () => rodar(),
    onSuccess: (r) => {
      toast[r.ok ? "success" : "error"](r.ok ? `Varredura concluída: ${r.novos} incidentes novos.` : "A varredura falhou.");
      qc.invalidateQueries({ queryKey: ["bot_varreduras"] });
      qc.invalidateQueries({ queryKey: ["bot_incidentes"] });
    },
    onError: (e) => toast.error(erroAdmin(e)),
  });
  const decidir = useMutation({
    mutationFn: (v: { id: string; status: "resolvido" | "descartado" }) => revisar({ data: v }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["bot_incidentes"] }),
    onError: (e) => toast.error(erroAdmin(e)),
  });

  const todosAbertos = incidentes.data ?? [];
  const abertos = filtro === "todos" ? todosAbertos : todosAbertos.filter((i) => i.agente === filtro);
  const corAgente = (id: AgenteId) => { const l = todosAbertos.filter((i) => i.agente === id); return l.some((i) => i.severidade === "alta") ? "var(--office-error)" : l.length ? "var(--office-warning)" : "var(--office-ok)"; };
  const altos = todosAbertos.filter((i) => i.severidade === "alta").length;
  const estado = altos ? "vermelho" : todosAbertos.length ? "amarelo" : "verde";
  const cor = { verde: "var(--office-ok)", amarelo: "var(--office-warning)", vermelho: "var(--office-error)" }[estado];
  const frase = { verde: "Nenhum incidente aberto", amarelo: "Em investigação", vermelho: "Intervenção necessária" }[estado];
  const trabalhando = varrer.isPending;

  const linhas: Linha[] = (varreduras.data ?? []).slice(0, 3).reverse().flatMap((v) => (v.log as Linha[]) ?? []);
  const conversa = montarConversa(linhas).slice(-30);
  const cores = { chefe: cor, familia: corAgente("familia"), cuidadora: corAgente("cuidadora"), financeiro: corAgente("financeiro"), juridico: corAgente("juridico"), ti: corAgente("ti") };
  const ordem: AgenteId[] = ["familia", "chefe", "cuidadora", "chefe", "financeiro", "chefe", "juridico", "chefe", "ti", "chefe"];
  const [passo, setPasso] = useState(0);
  useEffect(() => { const t = setInterval(() => setPasso((p) => p + 1), trabalhando ? 700 : 2200); return () => clearInterval(t); }, [trabalhando]);
  const falando = ordem[passo % ordem.length] ?? null;
  const ultimas24 = (varreduras.data ?? []).filter((v) => Date.now() - new Date(v.iniciado_em).getTime() < 86400000);
  const ultima = varreduras.data?.[0];
  const tiLinhas = ((ultima?.log as Linha[] | undefined) ?? []).filter((l) => l.agente === "ti");

  return (
    <div className="space-y-5">
      <Card className="overflow-hidden">
        <div className="bg-office-wall p-4 text-office-text sm:p-6">
          <div className="mb-3 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
            <div className="flex min-w-0 items-center gap-2 text-sm">
              <span className="inline-block h-3 w-3 shrink-0 rounded-full" style={{ background: cor }} />
              <span className="font-semibold">{trabalhando ? "Equipe reunida, varrendo o sistema…" : frase}</span>
            </div>
            <Button size="sm" onClick={() => varrer.mutate()} disabled={trabalhando}>
              <Radar className="mr-1 h-4 w-4" /> {trabalhando ? "Varrendo…" : "Varredura geral"}
            </Button>
          </div>
          <EscritorioCena cores={cores} falando={falando} trabalhando={trabalhando} />
          <p className="mb-2 mt-4 text-xs font-semibold uppercase tracking-wide text-office-muted">Bate-papo da equipe</p>
          <ChatEscritorio mensagens={conversa} />
          <p className="mt-2 text-xs text-office-muted">
            Ronda automática a cada 15 minutos.{ultima && <> Última: {new Date(ultima.iniciado_em).toLocaleString("pt-BR")}.</>}
          </p>
        </div>
      </Card>

      {(varreduras.isError || incidentes.isError) && <p role="alert" className="text-sm text-destructive">Não foi possível carregar os relatórios. Atualize a página para tentar novamente.</p>}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {AGENTES.map((a) => {
          const n = todosAbertos.filter((i) => i.agente === a.id).length;
          const ativo = filtro === a.id;
          return (
            <Button key={a.id} variant="outline" type="button" onClick={() => setFiltro(ativo ? "todos" : a.id)} aria-pressed={ativo}
              className={`grid h-auto grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 whitespace-normal rounded-lg border p-3 text-left transition ${ativo ? "border-primary ring-2 ring-primary/30" : "hover:bg-muted"}`}>
              <svg viewBox="0 0 40 40" className="h-10 w-10 shrink-0" aria-hidden>
                <rect x="2" y="26" width="36" height="6" rx="1" fill="var(--office-desk)" />
                <rect x="20" y="14" width="16" height="11" rx="1" fill="var(--office-ink)" />
                <rect x="22" y="16" width="12" height="7" fill="var(--office-screen)" />
                <circle cx="11" cy="13" r="5" fill="var(--office-skin)" />
                <path d="M4 26 q7 -12 14 0 z" fill={`var(--office-${a.id})`} />
                <circle cx="35" cy="6" r="3" fill={corAgente(a.id)} />
              </svg>
              <div className="min-w-0">
                <p className="text-sm font-semibold">{a.nome}</p>
                <p className="text-xs text-muted-foreground">{a.funcao}</p>
              </div>
              <Badge variant={n ? "destructive" : "secondary"} className="shrink-0">{n}</Badge>
            </Button>
          );
        })}
      </div>

      <section className="border-y py-4" aria-label="Diagnósticos do Agente TI">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-base font-semibold">Relatório do Agente TI</h3>
          <Badge variant="outline">{trabalhando ? "Em execução" : ultima?.status === "erro" ? "Varredura interrompida" : tiLinhas.length ? "Última varredura" : "Ainda não executado"}</Badge>
        </div>
        {!tiLinhas.length && <p className="text-sm text-muted-foreground">Nenhum diagnóstico TI registrado nesta varredura.</p>}
        <ul className="divide-y">
          {tiLinhas.map((l, i) => <li key={i} className="flex items-start gap-3 py-3 text-sm">
            <Badge variant={l.nivel === "erro" ? "destructive" : "secondary"} className="shrink-0">{l.nivel === "erro" ? "Falha" : l.nivel === "alerta" ? "Atenção" : "OK"}</Badge>
            <p className="min-w-0 break-words">{l.texto.replace(/^\[[^\]]+\]\s*/, "")}</p>
          </li>)}
        </ul>
      </section>

      <div className="grid gap-3 sm:grid-cols-3">
        <Card><CardContent className="pt-5"><p className="text-xs text-muted-foreground">Varreduras nas últimas 24h</p><p className="text-2xl font-bold">{ultimas24.length}</p></CardContent></Card>
        <Card><CardContent className="pt-5"><p className="text-xs text-muted-foreground">Incidentes detectados (24h)</p><p className="text-2xl font-bold">{ultimas24.reduce((s, v) => s + v.incidentes_novos, 0)}</p></CardContent></Card>
        <Card><CardContent className="pt-5"><p className="text-xs text-muted-foreground">Aguardando sua revisão</p><p className="text-2xl font-bold">{todosAbertos.length}</p></CardContent></Card>
      </div>

      <Card>
        <CardHeader><CardTitle className="text-base">Incidentes interceptados{filtro !== "todos" && <> · {AGENTES.find((a) => a.id === filtro)?.nome} <Button variant="link" size="sm" onClick={() => setFiltro("todos")}>ver todos</Button></>}</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          {abertos.length === 0 && <p className="text-sm text-muted-foreground">Nenhum incidente aberto.</p>}
          {abertos.map((i) => (
            <div key={i.id} className="grid grid-cols-[minmax(0,1fr)] gap-2 rounded-md border p-3 sm:grid-cols-[minmax(0,1fr)_auto]">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant={i.severidade === "alta" ? "destructive" : "secondary"}>{i.severidade}</Badge>
                  <Badge variant="outline">{AGENTES.find((a) => a.id === i.agente)?.nome ?? "O Chefe"}</Badge>
                  <Badge variant="outline">{i.categoria}</Badge>
                  <span className="text-xs text-muted-foreground">{new Date(i.created_at).toLocaleString("pt-BR")}</span>
                </div>
                <p className="mt-1 font-medium">{i.titulo}</p>
                {i.detalhe && <p className="break-words text-sm text-muted-foreground">{i.detalhe}</p>}
                {i.usuario_id && <p className="font-mono text-xs text-muted-foreground">Usuário: {i.usuario_id}</p>}
              </div>
              <div className="flex flex-wrap gap-2 sm:flex-col">
                {i.usuario_id && onAbrirCadastro && <Button size="sm" variant="outline" onClick={() => { if (i.usuario_id) onAbrirCadastro(i.usuario_id); }}>Abrir cadastro</Button>}
                <Button size="sm" disabled={decidir.isPending} onClick={() => decidir.mutate({ id: i.id, status: "resolvido" })}><Check className="mr-1 h-4 w-4" />Resolvido</Button>
                <Button size="sm" variant="outline" disabled={decidir.isPending} onClick={() => decidir.mutate({ id: i.id, status: "descartado" })}><X className="mr-1 h-4 w-4" />Descartar</Button>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
