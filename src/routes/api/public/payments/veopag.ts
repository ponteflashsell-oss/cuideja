import { createFileRoute } from "@tanstack/react-router";

// Webhook da Veopag. O corpo não é confiável: só usamos o external_id
// e confirmamos o pagamento consultando a própria API da Veopag.
export const Route = createFileRoute("/api/public/payments/veopag")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        try {
          const body = (await request.json().catch(() => null)) as { external_id?: unknown } | null;
          const ext = typeof body?.external_id === "string" ? body.external_id : "";
          const { lerExternalId, confirmarSePago } = await import("@/lib/atendimento-pagamento.server");
          const alvo = lerExternalId(ext);
          if (alvo) await confirmarSePago(alvo.origem, alvo.id);
          return Response.json({ received: true });
        } catch (e) {
          console.error("[veopag] webhook", e);
          return Response.json({ received: false }, { status: 500 });
        }
      },
    },
  },
});
