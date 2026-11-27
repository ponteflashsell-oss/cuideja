import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const entrada = z.object({ origem: z.enum(["contrato", "proposta"]), id: z.string().uuid() });

type PixResult = { qrcode: string; valor: number } | { error: string };

export const gerarPixAtendimento = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => entrada.parse(d))
  .handler(async ({ data, context }): Promise<PixResult> => {
    try {
      const { criarDepositoPix, veopagConfigurada } = await import("./veopag.server");
      const { externalIdDe } = await import("./atendimento-pagamento.server");
      if (!veopagConfigurada()) return { error: "Pagamento Pix ainda não está ativo. Fale com o suporte." };

      let a: { familia_id: string; status: string; valor: number };
      if (data.origem === "contrato") {
        const { data: c, error } = await context.supabase.from("contratos").select("familia_id,status,valor").eq("id", data.id).single();
        if (error) throw error;
        a = { ...c, valor: Number(c.valor) };
      } else {
        const { data: p, error } = await context.supabase.from("propostas").select("familia_id,status,valor_proposto").eq("id", data.id).single();
        if (error) throw error;
        a = { familia_id: p.familia_id, status: p.status, valor: Number(p.valor_proposto) };
      }
      if (a.familia_id !== context.userId) return { error: "Pagamento restrito à família." };
      if (a.status !== "aguardando_pagamento") return { error: "Este atendimento não aguarda pagamento." };
      if (!Number.isFinite(a.valor) || a.valor < 1) return { error: "Valor do atendimento inválido." };

      const { data: perfil } = await context.supabase.from("profiles").select("nome,cpf,email").eq("id", context.userId).maybeSingle();
      const email = (typeof context.claims["email"] === "string" && context.claims["email"]) || perfil?.email || "pagador@cuideja.com";
      const origin = new URL(getRequest().url).origin;
      const dep = await criarDepositoPix({
        valor: a.valor,
        externalId: externalIdDe(data.origem, data.id),
        callbackUrl: `${origin}/api/public/payments/veopag`,
        pagador: { nome: perfil?.nome || "Cliente CuideJá", email, documento: perfil?.cpf ?? "" },
      });
      if (!dep.qrcode) return { error: "A Veopag não retornou o código Pix." };
      return { qrcode: dep.qrcode, valor: dep.amount };
    } catch (e) {
      console.error("[veopag] gerarPix", e);
      return { error: e instanceof Error ? e.message : "Não foi possível gerar o Pix." };
    }
  });

export const verificarPixAtendimento = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => entrada.parse(d))
  .handler(async ({ data, context }) => {
    const tabela = data.origem === "contrato" ? "contratos" : "propostas";
    const { data: row } = await context.supabase.from(tabela).select("familia_id").eq("id", data.id).maybeSingle();
    if (!row || row.familia_id !== context.userId) return { status: "pendente" as const };
    try {
      const { confirmarSePago } = await import("./atendimento-pagamento.server");
      return { status: await confirmarSePago(data.origem, data.id) };
    } catch (e) {
      console.error("[veopag] verificar", e);
      return { status: "pendente" as const };
    }
  });
