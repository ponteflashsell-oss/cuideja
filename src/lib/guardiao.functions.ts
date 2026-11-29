import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

async function exigirAdmin(context: { supabase: any; userId: string }) {
  const { data } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
  if (!data) throw new Error("Acesso restrito à equipe administrativa.");
}

export const rodarVarreduraGuardiao = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await exigirAdmin(context);
    const { executarVarreduraGuardiao } = await import("./guardiao.server");
    return executarVarreduraGuardiao("manual");
  });

export const revisarIncidente = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid(), status: z.enum(["resolvido", "descartado"]) }).parse(d))
  .handler(async ({ data, context }) => {
    await exigirAdmin(context);
    const { error } = await context.supabase.from("bot_incidentes")
      .update({ status: data.status, resolvido_por: context.userId, resolvido_em: new Date().toISOString() }).eq("id", data.id);
    if (error) throw new Error("Não foi possível atualizar o incidente.");
    return { ok: true };
  });
