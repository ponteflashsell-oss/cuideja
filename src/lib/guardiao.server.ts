import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { detectarEvasao } from "./guardiao-regras";
import { testarCredenciaisVeopag, veopagConfigurada } from "./veopag.server";

type Incidente = {
  chave: string; categoria: string; severidade: "baixa" | "media" | "alta";
  titulo: string; detalhe: string; usuario_id?: string | null | undefined; referencia?: string | null | undefined;
};
type Linha = { hora: string; texto: string; nivel: "ok" | "alerta" | "erro" };

const horasAtras = (h: number) => new Date(Date.now() - h * 3600_000).toISOString();

export async function executarVarreduraGuardiao(origem: "manual" | "automatica") {
  const db = supabaseAdmin;
  const log: Linha[] = [];
  const add = (texto: string, nivel: Linha["nivel"] = "ok") => log.push({ hora: new Date().toISOString(), texto, nivel });
  const incidentes: Incidente[] = [];
  let itens = 0;

  const { data: varredura } = await db.from("bot_varreduras").insert({ origem }).select("id").single();

  try {
    // 1. Evasão da plataforma
    const desde = horasAtras(48);
    const [m1, m2, pr] = await Promise.all([
      db.from("mensagens").select("id, mensagem, remetente_id").gte("created_at", desde).limit(1000),
      db.from("mensagens_conversa").select("id, mensagem, remetente_id").gte("created_at", desde).limit(1000),
      db.from("propostas").select("id, observacao, familia_id").gte("created_at", desde).limit(1000),
    ]);
    const textos = [
      ...(m1.data ?? []).map((m) => ({ ref: `mensagens:${m.id}`, t: m.mensagem, u: m.remetente_id })),
      ...(m2.data ?? []).map((m) => ({ ref: `mensagens_conversa:${m.id}`, t: m.mensagem, u: m.remetente_id })),
      ...(pr.data ?? []).map((p) => ({ ref: `propostas:${p.id}`, t: p.observacao, u: p.familia_id })),
    ];
    itens += textos.length;
    let evasoes = 0;
    for (const x of textos) {
      const motivos = detectarEvasao(x.t);
      if (!motivos.length) continue;
      evasoes++;
      incidentes.push({
        chave: `evasao:${x.ref}`, categoria: "evasao", severidade: "alta",
        titulo: `Tentativa de contato por fora (${motivos.join(", ")})`,
        detalhe: String(x.t).slice(0, 300), usuario_id: x.u, referencia: x.ref,
      });
    }
    add(`Auditadas ${textos.length} mensagens e propostas — ${evasoes} com contato por fora`, evasoes ? "alerta" : "ok");

    // 2. Pagamentos
    const { data: contratos } = await db.from("contratos")
      .select("id, status, pagamento_status, created_at, familia_id").limit(1000);
    itens += contratos?.length ?? 0;
    let pagProblemas = 0;
    for (const c of contratos ?? []) {
      if (c.status === "aguardando_pagamento" && c.created_at < horasAtras(24)) {
        pagProblemas++;
        incidentes.push({ chave: `pag-atrasado:${c.id}`, categoria: "pagamento", severidade: "media",
          titulo: "Contrato aceito sem pagamento há mais de 24h",
          detalhe: "Possível acerto fora da plataforma.", usuario_id: c.familia_id, referencia: `contratos:${c.id}` });
      }
      if (c.status === "ativo" && c.pagamento_status !== "confirmado") {
        pagProblemas++;
        incidentes.push({ chave: `pag-inconsistente:${c.id}`, categoria: "pagamento", severidade: "alta",
          titulo: "Contrato ativo sem pagamento confirmado",
          detalhe: `Status do pagamento: ${c.pagamento_status ?? "vazio"}.`, usuario_id: c.familia_id, referencia: `contratos:${c.id}` });
      }
    }
    add(`Conferidos ${contratos?.length ?? 0} contratos — ${pagProblemas} com pendência`, pagProblemas ? "alerta" : "ok");

    if (veopagConfigurada()) {
      const t = await testarCredenciaisVeopag().catch(() => ({ ok: false, mensagem: "sem resposta" }));
      if (!t.ok) {
        incidentes.push({ chave: `veopag:${new Date().toISOString().slice(0, 13)}`, categoria: "sistema", severidade: "alta",
          titulo: "Veopag não respondeu à checagem", detalhe: t.mensagem });
      }
      add(t.ok ? "Conexão com a Veopag — OK" : "Conexão com a Veopag falhou", t.ok ? "ok" : "erro");
    } else add("Veopag sem credenciais configuradas", "alerta");

    // 3. Contas órfãs e duplicidades
    const { data: perfis } = await db.from("profiles").select("id, cpf, selfie_url, nome").limit(5000);
    const ids = new Set((perfis ?? []).map((p) => p.id));
    const { data: auth } = await db.auth.admin.listUsers({ perPage: 1000 });
    const orfas = (auth?.users ?? []).filter((u) => !ids.has(u.id) && u.created_at < horasAtras(1));
    itens += (perfis?.length ?? 0) + (auth?.users.length ?? 0);
    for (const u of orfas) {
      incidentes.push({ chave: `orfa:${u.id}`, categoria: "erro", severidade: "baixa",
        titulo: "Login sem perfil cadastrado", detalhe: "Cadastro interrompido; pode bloquear novo cadastro com o mesmo CPF.", usuario_id: u.id });
    }
    add(`Varridos ${perfis?.length ?? 0} cadastros — ${orfas.length} logins sem perfil`, orfas.length ? "alerta" : "ok");

    const agrupar = (campo: "cpf" | "selfie_url") => {
      const mapa = new Map<string, string[]>();
      for (const p of perfis ?? []) { const v = p[campo]; if (v) mapa.set(v, [...(mapa.get(v) ?? []), p.id]); }
      return [...mapa.entries()].filter(([, l]) => l.length > 1);
    };
    const dupCpf = agrupar("cpf"), dupFoto = agrupar("selfie_url");
    for (const [v, l] of dupCpf) incidentes.push({ chave: `dup-cpf:${v}`, categoria: "fraude", severidade: "alta",
      titulo: "Mesmo CPF em mais de uma conta", detalhe: `${l.length} contas usam este CPF.`, usuario_id: l[0] });
    for (const [, l] of dupFoto) incidentes.push({ chave: `dup-foto:${l.sort().join(",")}`, categoria: "fraude", severidade: "alta",
      titulo: "Mesma foto de identidade em contas diferentes", detalhe: `${l.length} contas com a mesma foto.`, usuario_id: l[0] });
    add(`Identidades comparadas — ${dupCpf.length + dupFoto.length} duplicidades`, dupCpf.length + dupFoto.length ? "alerta" : "ok");

    // 4. Verificações paradas
    const { data: verifs } = await db.from("verificacoes").select("id, user_id, created_at")
      .in("status", ["em_analise", "pendente"]).lt("created_at", horasAtras(48)).limit(500);
    for (const v of verifs ?? []) incidentes.push({ chave: `verif-parada:${v.id}`, categoria: "operacao", severidade: "baixa",
      titulo: "Verificação aguardando análise há mais de 48h", detalhe: "Cadastro travado esperando decisão do admin.", usuario_id: v.user_id });
    add(`Fila de verificações — ${verifs?.length ?? 0} paradas há mais de 48h`, verifs?.length ? "alerta" : "ok");

    let novos = 0;
    if (incidentes.length) {
      const { data: ins } = await db.from("bot_incidentes")
        .upsert(incidentes.map((i) => ({ ...i, usuario_id: i.usuario_id ?? null, referencia: i.referencia ?? null })), { onConflict: "chave", ignoreDuplicates: true }).select("id");
      novos = ins?.length ?? 0;
    }
    add(`Varredura concluída — ${novos} incidentes novos`, novos ? "alerta" : "ok");
    if (varredura) await db.from("bot_varreduras").update({
      status: "concluida", concluido_em: new Date().toISOString(), itens_verificados: itens, incidentes_novos: novos, log,
    }).eq("id", varredura.id);
    return { ok: true, novos };
  } catch (e) {
    console.error("guardiao", e);
    add("Varredura interrompida por um erro interno", "erro");
    if (varredura) await db.from("bot_varreduras").update({ status: "erro", concluido_em: new Date().toISOString(), log }).eq("id", varredura.id);
    return { ok: false, novos: 0 };
  }
}
