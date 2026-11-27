import { supabase } from "@/integrations/supabase/client";

/** OAuth can deliver its session after the callback has already mounted. */
export function aguardarUsuarioAutenticado(timeoutMs = 15000) {
  return new Promise<NonNullable<Awaited<ReturnType<typeof supabase.auth.getUser>>["data"]["user"]>>((resolve, reject) => {
    let encerrado = false;
    let consultando = false;
    const { data: listener } = supabase.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_IN" || event === "INITIAL_SESSION") {
        // Never await an Auth request inside its own state-change callback.
        setTimeout(() => void confirmar(), 0);
      }
    });
    const timeout = setTimeout(() => {
      encerrado = true;
      listener.subscription.unsubscribe();
      reject(new Error("O Google não confirmou seu acesso a tempo. Volte e tente novamente."));
    }, timeoutMs);
    async function confirmar() {
      if (encerrado || consultando) return;
      consultando = true;
      try {
        const { data, error } = await supabase.auth.getUser();
        if (encerrado || error || !data.user) return;
        encerrado = true;
        clearTimeout(timeout);
        listener.subscription.unsubscribe();
        resolve(data.user);
      } catch {
        // Missing/transient session: wait for the OAuth identity transition.
      } finally {
        consultando = false;
      }
    }
    void confirmar();
  });
}

/** Initialize only missing profiles; existing account types are never changed. */
export async function prepararPerfilAcesso(tipoPadrao: "familia" | "cuidadora") {
  const user = await aguardarUsuarioAutenticado();
  const { data: perfil, error } = await supabase.from("profiles").select("tipo").eq("id", user.id).maybeSingle();
  if (error) throw error;
  if (perfil) {
    window.sessionStorage.removeItem("cuideja:google:tipo");
    return perfil.tipo === "familia" ? "familia" : "cuidadora";
  }

  const escolhido = window.sessionStorage.getItem("cuideja:google:tipo");
  const tipo = escolhido === "familia" || escolhido === "cuidadora" ? escolhido : tipoPadrao;
  const nome = user.user_metadata?.['full_name'] ?? user.user_metadata?.['name'];
  const { error: insertError } = await supabase.from("profiles").upsert({
    id: user.id,
    tipo,
    nome: typeof nome === "string" ? nome : "",
    email: user.email ?? null,
    verificado: false,
    status_verificacao: "pendente",
  }, { onConflict: "id", ignoreDuplicates: true });
  if (insertError) throw insertError;
  const { data: salvo, error: readError } = await supabase.from("profiles").select("tipo").eq("id", user.id).single();
  if (readError) throw readError;
  window.sessionStorage.removeItem("cuideja:google:tipo");
  return salvo.tipo === "familia" ? "familia" : "cuidadora";
}