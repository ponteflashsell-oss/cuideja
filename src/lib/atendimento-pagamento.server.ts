import { consultarDepositoPorExternalId } from "./veopag.server";

export type Origem = "contrato" | "proposta";
export const externalIdDe = (origem: Origem, id: string) => `cuideja-${origem}-${id}`;

export function lerExternalId(ext: string): { origem: Origem; id: string } | null {
  const m = /^cuideja-(contrato|proposta)-([0-9a-f-]{36})$/.exec(ext);
  return m ? { origem: m[1] as Origem, id: m[2]! } : null;
}

/** Confirma o atendimento só depois de consultar a Veopag e conferir status e valor. */
export async function confirmarSePago(origem: Origem, id: string): Promise<"pago" | "pendente" | "falhou"> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const deposito = await consultarDepositoPorExternalId(externalIdDe(origem, id));
  if (!deposito) return "pendente";
  if (deposito.status === "FAILED") return "falhou";
  if (deposito.status !== "COMPLETED") return "pendente";

  const agora = new Date().toISOString();
  if (origem === "contrato") {
    const { data: c } = await supabaseAdmin.from("contratos").select("valor,status").eq("id", id).maybeSingle();
    if (!c) return "pendente";
    if (c.status === "ativo") return "pago";
    if (Number(deposito.amount) + 0.01 < Number(c.valor)) return "pendente";
    const { error } = await supabaseAdmin.from("contratos").update({
      status: "ativo", pagamento_status: "confirmado", pagamento_id: deposito.transaction_id, pago_em: agora,
    }).eq("id", id).eq("status", "aguardando_pagamento");
    if (error) throw error;
    return "pago";
  }
  const { data: p } = await supabaseAdmin.from("propostas").select("valor_proposto,status").eq("id", id).maybeSingle();
  if (!p) return "pendente";
  if (p.status === "aceita") return "pago";
  if (Number(deposito.amount) + 0.01 < Number(p.valor_proposto)) return "pendente";
  const { error } = await supabaseAdmin.from("propostas").update({ status: "aceita" }).eq("id", id).eq("status", "aguardando_pagamento");
  if (error) throw error;
  return "pago";
}
