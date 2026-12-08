import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/** Exclui perfil e login da conta, liberando o CPF para novo cadastro. */
export const excluirContaCompleta = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ userId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: admin } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    if (!admin) throw new Error("Acesso restrito à equipe administrativa.");
    if (data.userId === context.userId) throw new Error("Você não pode excluir a própria conta de admin.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: perfil, error: erroPerfil } = await supabaseAdmin.from("profiles").select("id").eq("id", data.userId).maybeSingle();
    if (erroPerfil || !perfil) throw new Error("Cadastro não encontrado. Atualize os dados.");
    const { error: erroExclusao } = await supabaseAdmin.from("profiles").delete().eq("id", data.userId);
    if (erroExclusao) throw new Error("Não foi possível excluir o perfil. Confira atendimentos vinculados antes de tentar novamente.");
    const { error } = await supabaseAdmin.auth.admin.deleteUser(data.userId);
    if (error && !/not.?found/i.test(error.message)) throw new Error("Não foi possível excluir o login da conta.");
    const { error: erroAuditoria } = await supabaseAdmin.from("admin_auditoria").insert({
      admin_id: context.userId, user_id: data.userId, acao: "excluiu_conta",
      caminho: `perfil/${data.userId}`, detalhe: "Perfil e login excluídos definitivamente.",
    });
    if (erroAuditoria) throw new Error("A conta foi excluída, mas não foi possível registrar o histórico. Não repita a exclusão.");
    return { ok: true };
  });
