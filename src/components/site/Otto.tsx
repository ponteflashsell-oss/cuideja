import { useEffect, useRef, useState } from "react";
import { Pencil, X } from "lucide-react";
import ottoVovo from "@/assets/otto-vovo.webp";
import { Conversation, ConversationContent, ConversationScrollButton } from "@/components/ai-elements/conversation";
import { Message, MessageContent, MessageResponse } from "@/components/ai-elements/message";
import { PromptInput, PromptInputFooter, PromptInputSubmit, PromptInputTextarea } from "@/components/ai-elements/prompt-input";
import { Shimmer } from "@/components/ai-elements/shimmer";
import { Button } from "@/components/ui/button";
import type { OttoMensagem } from "@/lib/otto";

type Item = OttoMensagem & { id: string };
type Estado = "ready" | "submitted" | "streaming" | "error";

const SUGESTOES = [
  "Como funciona o pagamento?",
  "Como verifico meu perfil?",
  "Como negociar horas e valor?",
  "Qual a regra de cancelamento?",
];

export function Otto() {
  const [mensagens, setMensagens] = useState<Item[]>([]);
  const [estado, setEstado] = useState<Estado>("ready");
  const [erro, setErro] = useState<string | null>(null);
  const [escrevendo, setEscrevendo] = useState(false);
  const parar = useRef<AbortController | null>(null);
  const campo = useRef<HTMLTextAreaElement>(null);
  const ocupado = estado === "submitted" || estado === "streaming";
  const conversando = mensagens.length > 0;

  useEffect(() => {
    if (escrevendo && !ocupado) campo.current?.focus({ preventScroll: true });
  }, [escrevendo, ocupado]);

  async function enviar(texto: string) {
    const pergunta = texto.trim();
    if (!pergunta || ocupado) return;
    const nova: Item = { id: crypto.randomUUID(), role: "user", texto: pergunta.slice(0, 2000) };
    const historico: Item[] = [...mensagens, nova].slice(-29);
    const respostaId = crypto.randomUUID();
    setMensagens(historico);
    setErro(null);
    setEstado("submitted");
    const controle = new AbortController();
    parar.current = controle;
    let recebido = "";
    try {
      const r = await fetch("/api/public/otto", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ mensagens: historico.map(({ role, texto }) => ({ role, texto })) }),
        signal: controle.signal,
      });
      if (!r.ok || !r.body) {
        const j = (await r.json().catch(() => null)) as { error?: string } | null;
        throw new Error(j?.error ?? "O Otto não conseguiu responder agora.");
      }
      const leitor = r.body.getReader();
      const decodificador = new TextDecoder();
      setEstado("streaming");
      for (;;) {
        const { done, value } = await leitor.read();
        if (done) break;
        recebido += decodificador.decode(value, { stream: true });
        const atual = recebido;
        setMensagens((m) => [...m.filter((x) => x.id !== respostaId), { id: respostaId, role: "assistant", texto: atual }]);
      }
      if (!recebido.trim()) throw new Error("O Otto não conseguiu responder agora.");
      setEstado("ready");
    } catch (e) {
      if (controle.signal.aborted) { setEstado("ready"); return; }
      setErro(recebido ? "A resposta foi interrompida. Envie a pergunta novamente se precisar." : e instanceof Error ? e.message : "O Otto não conseguiu responder agora.");
      setEstado("error");
    } finally {
      parar.current = null;
    }
  }

  function limpar() {
    setMensagens([]);
    setErro(null);
    setEscrevendo(false);
    setEstado("ready");
  }

  const balao =
    estado === "submitted" || estado === "streaming"
      ? "Deixa eu conferir no protocolo…"
      : erro
        ? "Não consegui responder agora."
        : conversando
          ? "Pode perguntar que eu explico."
          : "Qual é a sua dúvida?";

  return (
    <section id="otto" aria-labelledby="otto-titulo" className="mx-auto max-w-3xl px-5 pt-12 pb-24 md:pb-12">
      <h2 id="otto-titulo" className="sr-only">Fale com o Otto</h2>
      <div className="surface-card flex flex-col overflow-hidden">
        <div className="flex items-center gap-3 p-4">
          <img
            src={ottoVovo}
            width={256}
            height={256}
            alt="Otto, o secretário virtual do CuideJá: um senhor simpático de óculos, bigode branco e suéter, sorrindo"
            className="size-14 shrink-0 rounded-full object-cover shadow-[var(--shadow-soft)] motion-safe:animate-otto-bob"
          />
          <div className="relative min-w-0 flex-1">
            <span aria-hidden="true" className="absolute top-1/2 -left-1 size-2.5 -translate-y-1/2 rotate-45 rounded-[2px] bg-primary" />
            <p
              key={balao}
              className="w-fit max-w-full rounded-2xl bg-primary px-3.5 py-2 font-display text-base leading-snug text-primary-foreground motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-left-1"
            >
              {balao}
            </p>
          </div>
          {conversando && (
            <Button variant="ghost" size="icon-sm" type="button" aria-label="Fechar a conversa com o Otto" onClick={limpar}>
              <X className="size-4" />
            </Button>
          )}
        </div>

        {conversando && (
          <Conversation className="h-[300px] border-t border-border">
            <ConversationContent className="gap-4">
              {mensagens.map((m) => (
                <Message key={m.id} from={m.role}>
                  {m.role === "assistant" ? (
                    <div className="flex items-start gap-2">
                      <img src={ottoVovo} alt="" width={256} height={256} className="size-7 shrink-0 rounded-full object-cover" />
                      <MessageContent>
                        <MessageResponse>{m.texto}</MessageResponse>
                      </MessageContent>
                    </div>
                  ) : (
                    <MessageContent className="group-[.is-user]:bg-primary group-[.is-user]:text-primary-foreground">
                      <p className="whitespace-pre-wrap">{m.texto}</p>
                    </MessageContent>
                  )}
                </Message>
              ))}
              {estado === "submitted" && <Shimmer className="text-sm">Otto está consultando o protocolo…</Shimmer>}
              {erro && <p role="alert" className="text-sm text-destructive">{erro}</p>}
            </ConversationContent>
            <ConversationScrollButton />
          </Conversation>
        )}

        <div className="border-t border-border p-3">
          {escrevendo ? (
            <div className="flex items-end gap-2">
              <PromptInput onSubmit={(m) => enviar(m.text)} className="min-w-0 flex-1">
                <PromptInputTextarea ref={campo} aria-label="Pergunta para o Otto" placeholder="Escreva sua pergunta…" maxLength={2000} />
                <PromptInputFooter className="justify-end">
                  <PromptInputSubmit status={estado} onStop={() => parar.current?.abort()} aria-label={ocupado ? "Parar resposta" : "Enviar pergunta"} />
                </PromptInputFooter>
              </PromptInput>
              <Button variant="ghost" size="icon-sm" type="button" aria-label="Fechar campo de pergunta" onClick={() => setEscrevendo(false)}>
                <X className="size-4" />
              </Button>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-1.5">
              {SUGESTOES.map((s) => (
                <button
                  key={s}
                  type="button"
                  disabled={ocupado}
                  onClick={() => enviar(s)}
                  className="rounded-full border border-border px-2.5 py-1 text-left text-xs transition hover:bg-secondary disabled:opacity-50"
                >
                  {s}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setEscrevendo(true)}
                className="flex items-center gap-1 rounded-full px-2 py-1 text-xs text-muted-foreground underline decoration-dotted underline-offset-4 transition hover:text-foreground"
              >
                <Pencil className="size-3" /> Escrever
              </button>
            </div>
          )}
        </div>
      </div>
      <p className="mt-2 text-[11px] text-muted-foreground">
        A conversa não fica salva. Para assuntos da sua conta, use o botão Suporte.
      </p>
    </section>
  );
}
