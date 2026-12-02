import { createFileRoute } from "@tanstack/react-router";
import { ottoConversaSchema } from "@/lib/otto";

// Otto responde dúvidas públicas sobre o funcionamento. Não lê nem devolve dados privados.
export const Route = createFileRoute("/api/public/otto")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const corpo = await request.json().catch(() => null);
        const conversa = ottoConversaSchema.safeParse(corpo);
        if (!conversa.success) return Response.json({ error: "Mensagem inválida." }, { status: 400 });

        const { streamResponse, GatewayError } = await import("@lovable.dev/ai-gateway");
        const { entradaOtto, OTTO_PROTOCOLO } = await import("@/lib/otto");
        let stream;
        try {
          stream = await streamResponse({
            model: "openai/gpt-6-astra",
            instructions: OTTO_PROTOCOLO,
            input: entradaOtto(conversa.data.mensagens),
            reasoning: { effort: "low" },
          });
        } catch (e) {
          if (e instanceof GatewayError) console.error("[otto] gateway", e.code, e.httpStatus, e.ids);
          else console.error("[otto]", e);
          return Response.json({ error: "O Otto está indisponível agora. Use o botão Suporte." }, { status: 503 });
        }

        const codificador = new TextEncoder();
        const corpoTexto = new ReadableStream<Uint8Array>({
          async start(controller) {
            try {
              for await (const evento of stream) {
                if (evento.type === "response.output_text.delta") controller.enqueue(codificador.encode(evento.delta));
              }
              controller.close();
            } catch (e) {
              if (e instanceof GatewayError) console.error("[otto] stream", e.code, e.ids);
              else console.error("[otto] stream", e);
              controller.error(e);
            }
          },
        });
        return new Response(corpoTexto, {
          headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" },
        });
      },
    },
  },
});