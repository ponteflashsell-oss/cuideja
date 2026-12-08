import { useEffect, useRef, useState } from "react";
import { Camera, CheckCircle2, FileUp, Loader2, LockKeyhole, Send } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { estadoDocumentos, podeEnviarTudo } from "@/lib/envio-documentos";
import { CapturaDocumento } from "./CapturaDocumento";
import { CapturaSelfie } from "./CapturaSelfie";
import { FotoAmpliavel } from "./FotoAmpliavel";

type Documento = { corpo: Blob; nome: string; previa: string | null };

export function EnvioFinalDocumentos({ onEnviado }: { onEnviado?: () => void }) {
  const [documento, setDocumento] = useState<Documento | null>(null);
  const [selfie, setSelfie] = useState<string | null>(null);
  const [estado, setEstado] = useState("carregando");
  const [erro, setErro] = useState("");
  const [observacoes, setObservacoes] = useState("");
  const [enviando, setEnviando] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const emEnvio = useRef(false);
  const onEnviadoRef = useRef(onEnviado);
  onEnviadoRef.current = onEnviado;

  useEffect(() => {
    let ativo = true;
    async function carregar() {
      try {
        const { data: auth, error: authError } = await supabase.auth.getUser();
        if (authError || !auth.user) throw new Error("Entre novamente para enviar os documentos.");
        const [perfil, verificacao, aprovado] = await Promise.all([
          supabase.from("profiles").select("verificado").eq("id", auth.user.id).single(),
          supabase.from("verificacoes").select("status, observacoes, motivo").eq("user_id", auth.user.id).order("created_at", { ascending: false }).limit(1).maybeSingle(),
          supabase.from("verificacoes").select("id").eq("user_id", auth.user.id).eq("status", "aprovado").limit(1).maybeSingle(),
        ]);
        if (perfil.error || verificacao.error || aprovado.error) throw new Error("Não foi possível conferir seu envio. Tente novamente.");
        if (!ativo || emEnvio.current) return;
        const proximo = estadoDocumentos(perfil.data.verificado || Boolean(aprovado.data), verificacao.data?.status ?? null);
        setEstado(proximo);
        setObservacoes([verificacao.data?.motivo, verificacao.data?.observacoes].filter(Boolean).join(" — "));
        setErro("");
        if (proximo !== "rascunho") onEnviadoRef.current?.();
      } catch (e) {
        if (ativo) setErro(e instanceof Error ? e.message : "Não foi possível conferir seu envio.");
      }
    }
    void carregar();
    const timer = window.setInterval(() => void carregar(), 20_000);
    return () => { ativo = false; window.clearInterval(timer); };
  }, []);

  useEffect(() => () => {
    if (documento?.previa?.startsWith("blob:")) URL.revokeObjectURL(documento.previa);
  }, [documento]);

  function selecionar(file: File | undefined) {
    if (!file || estado !== "rascunho" || enviando) return;
    if (!(file.type.startsWith("image/") || file.type === "application/pdf")) {
      toast.error("Escolha uma foto ou PDF do RG ou CNH."); return;
    }
    if (file.size > 20 * 1024 * 1024) { toast.error("Cada arquivo pode ter até 20 MB."); return; }
    setDocumento({ corpo: file, nome: file.name, previa: file.type.startsWith("image/") ? URL.createObjectURL(file) : null });
  }

  async function fotografar(imagem: string) {
    const corpo = await (await fetch(imagem)).blob();
    selecionar(new File([corpo], "documento.jpg", { type: corpo.type || "image/jpeg" }));
  }

  async function enviarTudo() {
    if (emEnvio.current || !documento || !selfie || !podeEnviarTudo(Boolean(documento), Boolean(selfie), estado)) return;
    emEnvio.current = true;
    setEnviando(true);
    setErro("");
    const enviados: string[] = [];
    let confirmado = false;
    try {
      const { data: auth } = await supabase.auth.getUser();
      if (!auth.user) throw new Error("Sua sessão expirou. Entre novamente.");
      const lote = `${auth.user.id}/${crypto.randomUUID()}`;
      const docPath = `${lote}/documento.${documento.corpo.type === "application/pdf" ? "pdf" : "jpg"}`;
      const selfiePath = `${lote}/selfie.jpg`;
      const foto = await (await fetch(selfie)).blob();
      for (const [path, blob] of [[docPath, documento.corpo], [selfiePath, foto]] as const) {
        const { error } = await supabase.storage.from("verificacoes").upload(path, blob, { contentType: blob.type || "image/jpeg", upsert: false });
        if (error) throw new Error("Não foi possível guardar todas as fotos. Confira sua conexão e tente novamente.");
        enviados.push(path);
      }
      const { error } = await supabase.rpc("enviar_documentos_final", {
        _documento: docPath, _selfie: selfiePath, _nome: documento.nome,
        _mime: documento.corpo.type, _tamanho: documento.corpo.size,
      });
      if (error) throw new Error(error.message);
      confirmado = true;
      setEstado("enviado");
      setDocumento(null);
      setSelfie(null);
      onEnviadoRef.current?.();
      toast.success("Tudo enviado! Aguarde a conferência da equipe.");
    } catch (e) {
      // Não remove arquivos de um envio confirmado (inclusive se a conexão caiu após a confirmação).
      if (!confirmado && enviados.length) await supabase.storage.from("verificacoes").remove(enviados);
      setErro(e instanceof Error ? e.message : "Não foi possível enviar. Tente novamente.");
    } finally {
      emEnvio.current = false;
      setEnviando(false);
    }
  }

  return (
    <div className="mt-4 space-y-4">
      {erro && <p role="alert" className="text-sm text-destructive">{erro}</p>}
      {estado === "carregando" ? (
        <p className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="size-4 animate-spin" /> Conferindo documentos…</p>
      ) : estado !== "rascunho" ? (
        <div className="flex items-start gap-3 border-t border-border pt-4">
          {estado === "aprovado" ? <LockKeyhole className="size-5 shrink-0 text-primary" /> : <CheckCircle2 className="size-5 shrink-0 text-primary" />}
          <div>
            <p className="text-sm font-medium">{estado === "aprovado" ? "Documentos aprovados e protegidos" : "Envio final confirmado — em análise"}</p>
            <p className="mt-1 text-xs text-muted-foreground">{estado === "aprovado" ? "Seus documentos não podem ser alterados, substituídos ou excluídos. Se precisar de uma correção, fale com o Suporte." : "A equipe está conferindo seus documentos. Um novo envio só será liberado se a equipe solicitar uma correção."}</p>
            {observacoes && <p className="mt-2 text-xs text-muted-foreground">{observacoes}</p>}
          </div>
        </div>
      ) : (
        <>
          {observacoes && <p className="text-xs text-muted-foreground">Orientação da equipe: {observacoes}</p>}
          <div className="border-t border-border pt-4">
            <h4 className="text-sm font-medium">1. Documento oficial — RG ou CNH</h4>
            {documento && (
              <div className="mt-2 space-y-2">
                {documento.previa && <FotoAmpliavel src={documento.previa} alt="Documento preparado para envio" />}
                <p className="break-all text-xs text-muted-foreground">Preparado: {documento.nome}</p>
              </div>
            )}
            <input ref={input} type="file" accept="image/*,application/pdf" className="hidden" disabled={enviando} onChange={(e) => { selecionar(e.target.files?.[0]); e.target.value = ""; }} />
            <div className="mt-3 flex flex-wrap gap-2">
              <CapturaDocumento onConcluir={fotografar}><Button variant="outline" disabled={enviando}><Camera className="size-4" /> {documento ? "Refazer foto" : "Fotografar documento"}</Button></CapturaDocumento>
              <Button variant="outline" disabled={enviando} onClick={() => input.current?.click()}><FileUp className="size-4" /> {documento ? "Trocar arquivo" : "Escolher foto ou PDF"}</Button>
            </div>
          </div>
          <div className="border-t border-border pt-4">
            <h4 className="text-sm font-medium">2. Foto do rosto com o documento</h4>
            {selfie && <div className="mt-2"><FotoAmpliavel src={selfie} alt="Foto de conferência preparada para envio" /></div>}
            <CapturaSelfie disabled={enviando} onConcluir={(imagens) => setSelfie(imagens.selfie)} />
          </div>
          <div className="border-t border-border pt-4">
            <p className="mb-3 text-xs text-muted-foreground">Confira todas as fotos antes de confirmar. Elas só serão enviadas ao tocar em “Enviar tudo”. Após a aprovação, não poderão ser alteradas ou excluídas.</p>
            <Button className="w-full gap-2" disabled={enviando || !podeEnviarTudo(Boolean(documento), Boolean(selfie), estado)} onClick={() => void enviarTudo()}>
              {enviando ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />}
              {enviando ? "Enviando tudo…" : "Enviar tudo"}
            </Button>
          </div>
        </>
      )}
    </div>
  );
}