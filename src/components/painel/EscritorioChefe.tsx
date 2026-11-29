import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { rodarVarreduraGuardiao, revisarIncidente } from "@/lib/guardiao.functions";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { Check, Radar, X } from "lucide-react";
import { useState } from "react";
import { AGENTES, type AgenteId } from "@/lib/guardiao-regras";

type Linha = { hora: string; texto: string; nivel: "ok" | "alerta" | "erro"; agente?: AgenteId };

export function EscritorioChefe() {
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
    onError: (e) => toast.error(e instanceof Error ? e.message : "Falha na varredura."),
  });
  const decidir = useMutation({
    mutationFn: (v: { id: string; status: "resolvido" | "descartado" }) => revisar({ data: v }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["bot_incidentes"] }),
  });

  const todosAbertos = incidentes.data ?? [];
  const abertos = filtro === "todos" ? todosAbertos : todosAbertos.filter((i) => i.agente === filtro);
  const corAgente = (id: AgenteId) => { const l = todosAbertos.filter((i) => i.agente === id); return l.some((i) => i.severidade === "alta") ? "#ef4444" : l.length ? "#eab308" : "#22c55e"; };
  const altos = todosAbertos.filter((i) => i.severidade === "alta").length;
  const estado = altos ? "vermelho" : todosAbertos.length ? "amarelo" : "verde";
  const cor = { verde: "#22c55e", amarelo: "#eab308", vermelho: "#ef4444" }[estado];
  const frase = { verde: "Tudo calmo e auditado", amarelo: "Em investigação", vermelho: "Intervenção necessária" }[estado];
  const trabalhando = varrer.isPending;

  const linhas: Linha[] = (varreduras.data ?? []).slice(0, 4).flatMap((v) => ((v.log as Linha[]) ?? []).slice().reverse()).slice(0, 14);
  const ultimas24 = (varreduras.data ?? []).filter((v) => Date.now() - new Date(v.iniciado_em).getTime() < 86400000);
  const ultima = varreduras.data?.[0];

  return (
    <div className="space-y-5">
      <Card className="overflow-hidden">
        <div className="relative bg-linear-to-b from-slate-800 to-slate-950 p-4 sm:p-6 text-slate-100">
          <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
            {/* Cena do escritório */}
            <div className="relative">
              <svg viewBox="0 0 400 260" className="w-full" role="img" aria-label="Escritório do Guardião">
                <rect x="0" y="0" width="400" height="190" fill="#1e293b" />
                <rect x="260" y="20" width="110" height="70" rx="4" fill="#0f172a" stroke="#475569" />
                <line x1="315" y1="20" x2="315" y2="90" stroke="#475569" />
                <circle cx="290" cy="45" r="8" fill="#fde68a" opacity="0.6" />
                <circle cx="40" cy="40" r="12" fill={cor}>
                  <animate attributeName="opacity" values="1;0.4;1" dur={estado === "verde" ? "3s" : "1s"} repeatCount="indefinite" />
                </circle>
                <rect x="0" y="190" width="400" height="70" fill="#3f2a1d" />
                {/* Chefe */}
                <g>
                  <circle cx="200" cy="95" r="22" fill="#f1c27d" />
                  <path d="M178 90 q22 -30 44 0" fill="#334155" />
                  <rect x="186" y="92" width="10" height="5" rx="2" fill="#0f172a" />
                  <rect x="204" y="92" width="10" height="5" rx="2" fill="#0f172a" />
                  <line x1="196" y1="94" x2="204" y2="94" stroke="#0f172a" />
                  <path d="M165 165 q35 -55 70 0 z" fill="#1d4ed8" />
                  <path d="M196 120 l4 25 l4 -25 z" fill="#dc2626" />
                  <g>
                    <rect x="160" y="150" width="18" height="10" rx="4" fill="#f1c27d">
                      {trabalhando && <animate attributeName="y" values="150;146;150" dur="0.25s" repeatCount="indefinite" />}
                    </rect>
                    <rect x="222" y="150" width="18" height="10" rx="4" fill="#f1c27d">
                      {trabalhando && <animate attributeName="y" values="146;150;146" dur="0.25s" repeatCount="indefinite" />}
                    </rect>
                  </g>
                </g>
                {/* Mesa */}
                <rect x="60" y="160" width="280" height="14" rx="3" fill="#78350f" />
                <rect x="70" y="174" width="12" height="70" fill="#5b2a0c" />
                <rect x="318" y="174" width="12" height="70" fill="#5b2a0c" />
                {/* Monitores */}
                {[95, 255].map((x) => (
                  <g key={x}>
                    <rect x={x - 35} y="110" width="70" height="44" rx="3" fill="#0f172a" stroke="#64748b" />
                    <rect x={x - 30} y="115" width="60" height="34" fill={trabalhando ? "#064e3b" : "#082f49"}>
                      <animate attributeName="opacity" values="0.7;1;0.7" dur="2s" repeatCount="indefinite" />
                    </rect>
                    <rect x={x - 3} y="154" width="6" height="6" fill="#64748b" />
                  </g>
                ))}
                {/* Café e luminária */}
                <rect x="290" y="148" width="12" height="12" rx="2" fill="#e2e8f0" />
                {trabalhando || <path d="M294 144 q3 -6 0 -12 M299 144 q3 -6 0 -12" stroke="#cbd5e1" fill="none"><animate attributeName="opacity" values="0;1;0" dur="2s" repeatCount="indefinite" /></path>}
                <line x1="130" y1="160" x2="140" y2="130" stroke="#94a3b8" strokeWidth="3" />
                <path d="M132 128 l18 0 l-6 -12 l-8 0 z" fill="#fbbf24" />
              </svg>
              <div className="mt-2 flex items-center gap-2 text-sm">
                <span className="inline-block h-3 w-3 shrink-0 rounded-full" style={{ background: cor }} />
                <span className="font-semibold">{trabalhando ? "Varrendo o sistema agora…" : frase}</span>
              </div>
            </div>
            {/* Terminal */}
            <div className="flex min-w-0 flex-col">
              <div className="mb-2 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
                <p className="truncate font-mono text-xs text-slate-400">chefe@cuideja ~ relatórios da equipe</p>
                <Button size="sm" onClick={() => varrer.mutate()} disabled={trabalhando}>
                  <Radar className="mr-1 h-4 w-4" /> {trabalhando ? "Varrendo…" : "Varredura geral"}
                </Button>
              </div>
              <div className="h-64 overflow-y-auto rounded-md bg-black/70 p-3 font-mono text-xs leading-relaxed">
                {linhas.length === 0 && <p className="text-slate-500">Nenhuma vistoria ainda. Clique em "Varredura geral".</p>}
                {linhas.map((l, i) => (
                  <p key={i} className={l.nivel === "erro" ? "text-red-400" : l.nivel === "alerta" ? "text-yellow-300" : "text-emerald-400"}>
                    <span className="text-slate-500">{new Date(l.hora).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}</span> {l.texto}
                  </p>
                ))}
              </div>
              <p className="mt-2 text-xs text-slate-400">
                Ronda automática a cada 15 minutos.{ultima && <> Última: {new Date(ultima.iniciado_em).toLocaleString("pt-BR")}.</>}
              </p>
            </div>
          </div>
        </div>
      </Card>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {AGENTES.map((a) => {
          const n = todosAbertos.filter((i) => i.agente === a.id).length;
          const ativo = filtro === a.id;
          return (
            <button key={a.id} type="button" onClick={() => setFiltro(ativo ? "todos" : a.id)} aria-pressed={ativo}
              className={`grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-lg border p-3 text-left transition ${ativo ? "border-primary ring-2 ring-primary/30" : "hover:bg-muted"}`}>
              <svg viewBox="0 0 40 40" className="h-10 w-10 shrink-0" aria-hidden>
                <rect x="2" y="26" width="36" height="6" rx="1" fill="#78350f" />
                <rect x="20" y="14" width="16" height="11" rx="1" fill="#0f172a" />
                <rect x="22" y="16" width="12" height="7" fill={trabalhando ? "#064e3b" : "#082f49"} />
                <circle cx="11" cy="13" r="5" fill="#f1c27d" />
                <path d="M4 26 q7 -12 14 0 z" fill={a.id === "juridico" ? "#475569" : a.id === "financeiro" ? "#15803d" : a.id === "cuidadora" ? "#be185d" : "#0369a1"} />
                <circle cx="35" cy="6" r="3" fill={corAgente(a.id)} />
              </svg>
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold">{a.nome}</p>
                <p className="truncate text-xs text-muted-foreground">{a.funcao}</p>
              </div>
              <Badge variant={n ? "destructive" : "secondary"} className="shrink-0">{n}</Badge>
            </button>
          );
        })}
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <Card><CardContent className="pt-5"><p className="text-xs text-muted-foreground">Varreduras nas últimas 24h</p><p className="text-2xl font-bold">{ultimas24.length}</p></CardContent></Card>
        <Card><CardContent className="pt-5"><p className="text-xs text-muted-foreground">Incidentes detectados (24h)</p><p className="text-2xl font-bold">{ultimas24.reduce((s, v) => s + v.incidentes_novos, 0)}</p></CardContent></Card>
        <Card><CardContent className="pt-5"><p className="text-xs text-muted-foreground">Aguardando sua revisão</p><p className="text-2xl font-bold">{todosAbertos.length}</p></CardContent></Card>
      </div>

      <Card>
        <CardHeader><CardTitle className="text-base">Incidentes interceptados{filtro !== "todos" && <> · {AGENTES.find((a) => a.id === filtro)?.nome} <button type="button" className="ml-2 text-xs font-normal underline" onClick={() => setFiltro("todos")}>ver todos</button></>}</CardTitle></CardHeader>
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
              <div className="flex gap-2 sm:flex-col">
                <Button size="sm" onClick={() => decidir.mutate({ id: i.id, status: "resolvido" })}><Check className="mr-1 h-4 w-4" />Resolvido</Button>
                <Button size="sm" variant="outline" onClick={() => decidir.mutate({ id: i.id, status: "descartado" })}><X className="mr-1 h-4 w-4" />Descartar</Button>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
