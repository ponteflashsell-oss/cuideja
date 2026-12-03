import { useEffect, useRef, useState } from "react";
import { ConciergeBell, Pencil, X } from "lucide-react";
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
  "Como funciona o contrato?",
];

export function Otto() {
  const [mensagens, setMensagens] = useState<Item[]>([]);
  const [estado, setEstado] = useState<Estado>("ready");
  const [erro, setErro] = useState<string | null>(null);
  const [escrevendo, setEscrevendo] = useState(false);
  const parar = useRef<AbortController | null>(null);
  const campo = useRef<HTMLTextAreaElement>(null);
  const ocupado = estado === "submitted" || estado === "streaming";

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

  const balao =
    estado === "submitted" || estado === "streaming"
      ? "Deixa eu conferir no protocolo…"
      : erro
        ? "Não consegui responder agora."
        : mensagens.length === 0
          ? "Qual é a sua dúvida?"
          : "Pode perguntar que eu explico.";

  return (
    <section id="otto" aria-labelledby="otto-titulo" className="mx-auto max-w-6xl px-5 pt-20 pb-28 md:pb-20">
      <div className="grid gap-8 lg:grid-cols-[0.8fr_1.2fr]">
        <div className="min-w-0">
          <span className="flex size-16 items-center justify-center rounded-2xl bg-trust text-trust-foreground shadow-[var(--shadow-soft)]" aria-hidden="true">
            <ConciergeBell className="size-8" />
          </span>
          <h2 id="otto-titulo" className="mt-5 text-3xl md:text-4xl">Fale com o Otto</h2>
          <p className="mt-3 text-muted-foreground">
            Nosso secretário virtual explica cadastro, verificação, negociação, pagamento e cancelamento para famílias e cuidadoras.
          </p>
          <p className="mt-4 text-xs text-muted-foreground">
            A conversa não fica salva e termina ao fechar ou atualizar a página. Para assuntos da sua conta, use o botão Suporte.
          </p>
        </div>

        <div className="surface-card flex h-[560px] min-w-0 flex-col overflow-hidden">
          <div className="flex items-center gap-3 border-b border-border p-4">
            <img
              src={ottoVovo}
              width={1024}
              height={1024}
              alt="Otto, o secretário virtual do CuideJá: um senhor simpático de óculos, bigode branco e suéter, sorrindo"
              className="size-20 shrink-0 rounded-2xl object-cover shadow-[var(--shadow-soft)] motion-safe:animate-otto-bob md:size-24"
            />
            <div className="relative min-w-0 flex-1">
              <span aria-hidden="true" className="absolute top-1/2 -left-1.5 size-3 -translate-y-1/2 rotate-45 rounded-[2px] bg-primary" />
              <p
                key={balao}
                className="w-fit max-w-full rounded-2xl bg-primary px-4 py-3 font-display text-lg leading-snug text-primary-foreground motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-left-1"
              >
                {balao}
              </p>
            </div>
          </div>

          <Conversation className="min-h-0">
            <ConversationContent className="gap-5">
              {mensagens.length === 0 && (
                <p className="text-sm text-muted-foreground">Toque em uma pergunta abaixo que eu respondo na hora.</p>
              )}
              {mensagens.map((m) => (
                <Message key={m.id} from={m.role}>
                  {m.role === "assistant" ? (
                    <div className="flex items-start gap-2">
                      <img src={ottoVovo} alt="" width={1024} height={1024} className="size-8 shrink-0 rounded-full object-cover" />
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
              <div className="flex flex-wrap items-center gap-2">
                {SUGESTOES.map((s) => (
                  <button
                    key={s}
                    type="button"
                    disabled={ocupado}
                    onClick={() => enviar(s)}
                    className="rounded-full border border-border px-3 py-1.5 text-left text-xs transition hover:bg-secondary disabled:opacity-50"
                  >
                    {s}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setEscrevendo(true)}
                  className="flex items-center gap-1.5 rounded-full px-2 py-1.5 text-xs text-muted-foreground underline decoration-dotted underline-offset-4 transition hover:text-foreground"
                >
                  <Pencil className="size-3.5" /> Prefiro escrever
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
