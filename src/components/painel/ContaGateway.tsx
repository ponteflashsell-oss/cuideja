import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Copy, KeyRound, Loader2, RefreshCcw, ShieldCheck, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  configuracaoVeopag,
  excluirContaGateway,
  listarContasGateway,
  salvarContaGateway,
  validarContaGateway,
  validarApiVeopag,
} from "@/lib/gateway-pagamento.functions";

const rotulo: Record<string, string> = { nao_validado: "Não validada", validada: "Validada", erro: "Com erro", pendente_configuracao: "Configuração pendente" };

export function ContaGateway() {
  const qc = useQueryClient();
  const listar = useServerFn(listarContasGateway);
  const salvar = useServerFn(salvarContaGateway);
  const validar = useServerFn(validarContaGateway);
  const excluir = useServerFn(excluirContaGateway);
  const obterConfiguracao = useServerFn(configuracaoVeopag);
  const testarApi = useServerFn(validarApiVeopag);
  const [webhook, setWebhook] = useState("");
  const [resultadoApi, setResultadoApi] = useState<{ ok: boolean; mensagem: string } | null>(null);
  useEffect(() => { setWebhook(`${window.location.origin}/api/public/payments/veopag`); }, []);
  const configuracao = useQuery({ queryKey: ["admin", "veopag-configuracao"], queryFn: () => obterConfiguracao() });
  const mTestarApi = useMutation({
    mutationFn: () => testarApi(),
    onSuccess: (r) => { setResultadoApi(r); configuracao.refetch(); },
    onError: (e) => { setResultadoApi({ ok: false, mensagem: e instanceof Error ? e.message : "Não foi possível validar a API." }); },
  });
  const copiarWebhook = async () => {
    try { await navigator.clipboard.writeText(webhook); toast.success("Webhook copiado."); }
    catch { toast.error("Não foi possível copiar. Selecione o endereço e copie manualmente."); }
  };
  const [identificador, setIdentificador] = useState("");
  const [titular, setTitular] = useState("");
  const [documento, setDocumento] = useState("");

  const contas = useQuery({ queryKey: ["admin", "contas-gateway"], queryFn: () => listar() });
  const recarregar = () => qc.invalidateQueries({ queryKey: ["admin", "contas-gateway"] });
  const falha = (e: unknown) => toast.error(e instanceof Error ? e.message : "Operação não concluída.");

  const mSalvar = useMutation({
    mutationFn: () => salvar({ data: { provedor: "veopag", identificador, titular, documento } }),
    onSuccess: () => { toast.success("Conta adicionada. Agora clique em Validar."); setIdentificador(""); setTitular(""); setDocumento(""); recarregar(); },
    onError: falha,
  });
  const mValidar = useMutation({
    mutationFn: (id: string) => validar({ data: { id } }),
    onSuccess: (r) => { r.ok ? toast.success(r.mensagem) : toast.error(r.mensagem); recarregar(); },
    onError: falha,
  });
  const mExcluir = useMutation({
    mutationFn: (id: string) => excluir({ data: { id } }),
    onSuccess: () => { toast.success("Conta removida."); recarregar(); },
    onError: falha,
  });

  return (
    <div className="space-y-5">
      <section className="space-y-4 border-b border-border pb-6" aria-labelledby="veopag-api-titulo">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="veopag-api-titulo" className="flex items-center gap-2 text-lg font-semibold"><KeyRound className="size-5 text-primary" />API Veopag</h2>
          <Button variant="outline" size="sm" onClick={() => { setResultadoApi(null); configuracao.refetch(); }} disabled={configuracao.isFetching}>
            <RefreshCcw className={`mr-2 size-4 ${configuracao.isFetching ? "animate-spin" : ""}`} />Atualizar configuração
          </Button>
        </div>
        {configuracao.isError && <p role="alert" className="text-sm text-destructive">Não foi possível consultar a configuração. Tente atualizar.</p>}
        <dl className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2"><dt className="text-sm font-medium">ID cliente · client_id</dt><dd><Badge variant={configuracao.data?.clientIdConfigurado ? "default" : "secondary"}>{configuracao.isError ? "Indisponível" : configuracao.isPending ? "Consultando…" : configuracao.data?.clientIdConfigurado ? "Configurado com segurança" : "Não configurado"}</Badge></dd></div>
          <div className="space-y-2"><dt className="text-sm font-medium">Secret · client_secret</dt><dd><Badge variant={configuracao.data?.secretConfigurado ? "default" : "secondary"}>{configuracao.isError ? "Indisponível" : configuracao.isPending ? "Consultando…" : configuracao.data?.secretConfigurado ? "Configurado com segurança" : "Não configurado"}</Badge></dd></div>
        </dl>
        <p className="text-sm text-muted-foreground">Para adicionar ou trocar as credenciais, use o formulário seguro do Lovable em Configurações do projeto → Secrets: <code>VEOPAG_CLIENT_ID</code> e <code>VEOPAG_CLIENT_SECRET</code>. Copie os valores da área de API da Veopag; eles não são exibidos neste painel.</p>
        <div className="space-y-2">
          <Label htmlFor="veopag-webhook">Web · endereço do webhook</Label>
          <div className="flex min-w-0 gap-2">
            <Input id="veopag-webhook" readOnly value={webhook} className="min-w-0 font-mono text-xs" />
            <Button variant="outline" size="icon" aria-label="Copiar webhook" title="Copiar webhook" disabled={!webhook} onClick={copiarWebhook}><Copy className="size-4" /></Button>
          </div>
          <p className="text-xs text-muted-foreground">Endereço desta versão do site. Para produção, use o endereço do site publicado. Não é uma credencial.</p>
        </div>
        <Button onClick={() => { setResultadoApi(null); mTestarApi.mutate(); }} disabled={mTestarApi.isPending || !configuracao.data?.clientIdConfigurado || !configuracao.data.secretConfigurado}>
          {mTestarApi.isPending ? <Loader2 className="mr-2 size-4 animate-spin" /> : <ShieldCheck className="mr-2 size-4" />}Validar conexão com a Veopag
        </Button>
        {resultadoApi && <p role="status" className={`text-sm ${resultadoApi.ok ? "text-primary" : "text-destructive"}`}>{resultadoApi.mensagem}</p>}
        <p className="text-xs text-muted-foreground">A validação testa somente a autenticação, sem criar cobrança ou realizar repasse. Não comprova titularidade nem pagamento.</p>
      </section>
      <section className="space-y-4" aria-labelledby="veopag-conta-titulo">
        <h2 id="veopag-conta-titulo" className="text-lg font-semibold">Identificação da conta Veopag</h2>
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="space-y-1.5">
            <Label htmlFor="gw-handle">Nome da conta</Label>
            <Input id="gw-handle" placeholder="Conta CuideJá" value={identificador} onChange={(e) => setIdentificador(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="gw-titular">Titular</Label>
            <Input id="gw-titular" placeholder="Razão social ou nome" value={titular} onChange={(e) => setTitular(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="gw-doc">CNPJ/CPF</Label>
            <Input id="gw-doc" value={documento} onChange={(e) => setDocumento(e.target.value)} />
          </div>
          <div className="sm:col-span-3">
            <Button onClick={() => mSalvar.mutate()} disabled={mSalvar.isPending || identificador.trim().length < 2}>
              {mSalvar.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Adicionar conta
            </Button>
          </div>
        </div>
      </section>

      <section className="space-y-3 border-t border-border pt-5">
        <h2 className="text-lg font-semibold">Contas cadastradas</h2>
        <div className="space-y-3">
          {contas.isLoading && <p className="text-sm text-muted-foreground">Carregando…</p>}
          {contas.isError && <p role="alert" className="text-sm text-destructive">Não foi possível carregar as contas.</p>}
          {contas.data?.length === 0 && <p className="text-sm text-muted-foreground">Nenhuma conta cadastrada ainda.</p>}
          {contas.data?.map((c) => (
            <div key={c.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border p-4">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-medium">{c.identificador}</span>
                  <Badge variant={c.status === "validada" ? "default" : c.status === "erro" ? "destructive" : "secondary"}>{rotulo[c.status] ?? c.status}</Badge>
                </div>
                <p className="text-xs text-muted-foreground">{c.provedor === "veopag" ? "Veopag" : c.provedor}{c.titular ? ` · ${c.titular}` : ""}{c.documento ? ` · ${c.documento}` : ""}</p>
                {c.mensagem && <p className="text-xs text-muted-foreground">{c.mensagem}{c.validado_em ? ` (${new Date(c.validado_em).toLocaleString("pt-BR")})` : ""}</p>}
              </div>
              <div className="flex flex-wrap gap-2">
                <Button size="sm" variant="outline" onClick={() => mValidar.mutate(c.id)} disabled={mValidar.isPending}>
                  {mValidar.isPending && mValidar.variables === c.id ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <ShieldCheck className="mr-1 h-4 w-4" />}Validar
                </Button>
                <Button size="icon" variant="ghost" aria-label="Remover conta" title="Remover conta" disabled={mExcluir.isPending} onClick={() => {
                  if (window.confirm("Remover esta conta cadastrada?")) mExcluir.mutate(c.id);
                }}><Trash2 className="h-4 w-4" /></Button>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
