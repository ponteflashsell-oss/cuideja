import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { detectarEvasao, revisarContrato, type AgenteId } from "./guardiao-regras";
import { diagnosticarTI } from "./guardiao-ti.server";

type Incidente = {
  agente: AgenteId; chave: string; categoria: string; severidade: "baixa" | "media" | "alta";
  titulo: string; detalhe: string; usuario_id?: string | null | undefined; referencia?: string | null | undefined;
};
type Linha = { hora: string; texto: string; nivel: "ok" | "alerta" | "erro"; agente?: AgenteId };

const horasAtras = (h: number) => new Date(Date.now() - h * 3600_000).toISOString();

export async function executarVarreduraGuardiao(origem: "manual" | "automatica") {
  const db = supabaseAdmin;
  const log: Linha[] = [];
  const NOMES: Record<AgenteId, string> = { chefe: "O Chefe", familia: "Agente Família", cuidadora: "Agente Cuidadora", financeiro: "Agente Financeiro", juridico: "Agente Jurídico", ti: "Agente TI" };
  let atual: AgenteId = "chefe";
  const add = (texto: string, nivel: Linha["nivel"] = "ok") => log.push({ hora: new Date().toISOString(), texto: `[${NOMES[atual]}] ${texto}`, nivel, agente: atual } as Linha);
  const incidentes: Incidente[] = [];
  let itens = 0;

  const { data: varredura, error: erroInicio } = await db.from("bot_varreduras").insert({ origem }).select("id").single();
  if (erroInicio || !varredura) throw new Error("Não foi possível registrar a varredura.");

  try {
    // 1. Evasão da plataforma
    const desde = horasAtras(48);
    const [m1, m2, pr] = await Promise.all([
      db.from("mensagens").select("id, mensagem, remetente_id").gte("created_at", desde).limit(1000),
      db.from("mensagens_conversa").select("id, mensagem, remetente_id").gte("created_at", desde).limit(1000),
      db.from("propostas").select("id, observacao, familia_id").gte("created_at", desde).limit(1000),
    ]);
    if (m1.error || m2.error || pr.error) throw new Error("Falha ao consultar as negociações.");
    const textos = [
      ...(m1.data ?? []).map((m) => ({ ref: `mensagens:${m.id}`, t: m.mensagem, u: m.remetente_id })),
      ...(m2.data ?? []).map((m) => ({ ref: `mensagens_conversa:${m.id}`, t: m.mensagem, u: m.remetente_id })),
      ...(pr.data ?? []).map((p) => ({ ref: `propostas:${p.id}`, t: p.observacao, u: p.familia_id })),
    ];
    itens += textos.length;
    const autores = [...new Set(textos.map((x) => x.u).filter(Boolean))] as string[];
    const { data: tipos, error: erroTipos } = autores.length ? await db.from("profiles").select("id, tipo").in("id", autores) : { data: [], error: null };
    if (erroTipos) throw new Error("Falha ao identificar os autores.");
    const tipoDe = new Map((tipos ?? []).map((p) => [p.id, p.tipo]));
    const evasoes = { familia: 0, cuidadora: 0 };
    for (const x of textos) {
      const motivos = detectarEvasao(x.t);
      if (!motivos.length) continue;
      const ag = tipoDe.get(x.u as string) === "cuidadora" ? "cuidadora" : "familia";
      evasoes[ag]++;
      incidentes.push({
        agente: ag, chave: `evasao:${x.ref}`, categoria: "evasao", severidade: "alta",
        titulo: `Tentativa de contato por fora (${motivos.join(", ")})`,
        detalhe: String(x.t).slice(0, 300), usuario_id: x.u, referencia: x.ref,
      });
    }
    atual = "familia";
    add(`Auditei as conversas das famílias — ${evasoes.familia} tentativas de contato por fora`, evasoes.familia ? "alerta" : "ok");
    const { data: paradas, error: erroPropostas } = await db.from("propostas").select("id, familia_id, status, updated_at")
      .eq("status", "pendente_familia").lt("updated_at", horasAtras(12)).limit(500);
    if (erroPropostas) throw new Error("Falha ao revisar propostas.");
    for (const p of paradas ?? []) incidentes.push({ agente: "familia", chave: `proposta-parada:${p.id}`, categoria: "operacao", severidade: "baixa",
      titulo: "Família sem responder contraproposta há mais de 12h", detalhe: "Negócio pode esfriar.", usuario_id: p.familia_id, referencia: `propostas:${p.id}` });
    add(`Propostas sem retorno da família — ${paradas?.length ?? 0}`, paradas?.length ? "alerta" : "ok");
    atual = "cuidadora";
    add(`Auditei as conversas das cuidadoras — ${evasoes.cuidadora} tentativas de contato por fora`, evasoes.cuidadora ? "alerta" : "ok");

    // 2. Pagamentos
    atual = "financeiro";
    const { data: contratos, error: erroContratos } = await db.from("contratos")
      .select("id, status, pagamento_status, created_at, familia_id").limit(1000);
    if (erroContratos) throw new Error("Falha ao revisar pagamentos.");
    itens += contratos?.length ?? 0;
    let pagProblemas = 0;
    for (const c of contratos ?? []) {
      if (c.status === "aguardando_pagamento" && c.created_at < horasAtras(24)) {
        pagProblemas++;
        incidentes.push({ agente: "financeiro", chave: `pag-atrasado:${c.id}`, categoria: "pagamento", severidade: "media",
          titulo: "Contrato aceito sem pagamento há mais de 24h",
          detalhe: "Possível acerto fora da plataforma.", usuario_id: c.familia_id, referencia: `contratos:${c.id}` });
      }
      if (c.status === "ativo" && c.pagamento_status !== "confirmado") {
        pagProblemas++;
        incidentes.push({ agente: "financeiro", chave: `pag-inconsistente:${c.id}`, categoria: "pagamento", severidade: "alta",
          titulo: "Contrato ativo sem pagamento confirmado",
          detalhe: `Status do pagamento: ${c.pagamento_status ?? "vazio"}.`, usuario_id: c.familia_id, referencia: `contratos:${c.id}` });
      }
    }
    add(`Conferidos ${contratos?.length ?? 0} contratos — ${pagProblemas} com pendência`, pagProblemas ? "alerta" : "ok");

    // 3. Contas órfãs e duplicidades
    atual = "ti";
    const { data: perfis, error: erroPerfis } = await db.from("profiles").select("id, cpf, selfie_url, nome").order("id").limit(1000);
    if (erroPerfis) throw new Error("Falha ao consultar cadastros.");
    const ids = new Set((perfis ?? []).map((p) => p.id));
    const { data: auth, error: erroAuth } = await db.auth.admin.listUsers({ perPage: 1000 });
    if (erroAuth) throw new Error("Falha ao consultar contas de acesso.");
    // Confere fora da amostra também: nunca acusa um login de órfão por truncamento.
    const faltantes = (auth?.users ?? []).filter((u) => !ids.has(u.id));
    if (faltantes.length) {
      const { data: existentes, error } = await db.from("profiles").select("id").in("id", faltantes.map((u) => u.id)).limit(1000);
      if (error) throw new Error("Falha ao conferir contas fora da amostra.");
      for (const p of existentes ?? []) ids.add(p.id);
    }
    const orfas = (auth?.users ?? []).filter((u) => !ids.has(u.id) && u.created_at < horasAtras(1));
    itens += (perfis?.length ?? 0) + (auth?.users.length ?? 0);
    for (const u of orfas) {
      incidentes.push({ agente: "ti", chave: `orfa:${u.id}`, categoria: "erro", severidade: "baixa",
        titulo: "Login sem perfil cadastrado", detalhe: "Cadastro interrompido; pode bloquear novo cadastro com o mesmo CPF.", usuario_id: u.id });
    }
    add(`Amostra de ${perfis?.length ?? 0} cadastros e ${auth?.users.length ?? 0} logins — ${orfas.length} sem perfil. Não é um teste completo de cadastro.`, orfas.length ? "alerta" : "ok");

    const agrupar = (campo: "cpf" | "selfie_url") => {
      const mapa = new Map<string, string[]>();
      for (const p of perfis ?? []) { const v = p[campo]; if (v) mapa.set(v, [...(mapa.get(v) ?? []), p.id]); }
      return [...mapa.entries()].filter(([, l]) => l.length > 1);
    };
    const dupCpf = agrupar("cpf"), dupFoto = agrupar("selfie_url");
    for (const [v, l] of dupCpf) incidentes.push({ agente: "ti", chave: `dup-cpf:${v}`, categoria: "fraude", severidade: "alta",
      titulo: "Mesmo CPF em mais de uma conta", detalhe: `${l.length} contas usam este CPF.`, usuario_id: l[0] });
    for (const [, l] of dupFoto) incidentes.push({ agente: "ti", chave: `dup-foto:${l.sort().join(",")}`, categoria: "fraude", severidade: "alta",
      titulo: "Mesma foto de identidade em contas diferentes", detalhe: `${l.length} contas com a mesma foto.`, usuario_id: l[0] });
    add(`Identidades comparadas — ${dupCpf.length + dupFoto.length} duplicidades`, dupCpf.length + dupFoto.length ? "alerta" : "ok");

    // 4. Verificações paradas
    atual = "cuidadora";
    const { data: verifs, error: erroVerificacoes } = await db.from("verificacoes").select("id, user_id, created_at")
      .in("status", ["em_analise", "pendente"]).lt("created_at", horasAtras(48)).limit(500);
    if (erroVerificacoes) throw new Error("Falha ao revisar verificações.");
    for (const v of verifs ?? []) incidentes.push({ agente: "cuidadora", chave: `verif-parada:${v.id}`, categoria: "operacao", severidade: "baixa",
      titulo: "Verificação aguardando análise há mais de 48h", detalhe: "Cadastro travado esperando decisão do admin.", usuario_id: v.user_id });
    add(`Fila de verificações — ${verifs?.length ?? 0} paradas há mais de 48h`, verifs?.length ? "alerta" : "ok");

    // 5. Revisão dos contratos
    atual = "juridico";
    const { data: termos, error: erroTermos } = await db.from("contratos").select("id, status, termo_texto, endereco, valor, familia_cpf, cuidadora_cpf, familia_nome, cuidadora_nome, hora_inicio, hora_fim, data_inicio, data_fim, familia_id")
      .in("status", ["ativo", "aguardando_pagamento", "concluido", "aguardando_aceite"]).limit(1000);
    if (erroTermos) throw new Error("Falha ao revisar contratos.");
    let comProblema = 0;
    for (const c of termos ?? []) {
      const probs = revisarContrato(c);
      if (!probs.length) continue;
      comProblema++;
      incidentes.push({ agente: "juridico", chave: `contrato:${c.id}:${probs.join("|")}`, categoria: "contrato",
        severidade: probs.some((x) => x.startsWith("termo") || x.startsWith("valor")) ? "alta" : "media",
        titulo: "Contrato com pendência na revisão", detalhe: probs.join("; ") + ".", usuario_id: c.familia_id, referencia: `contratos:${c.id}` });
    }
    add(`Revisei ${termos?.length ?? 0} contratos — ${comProblema} com pendência`, comProblema ? "alerta" : "ok");

    atual = "ti";
    const diagnosticos = await diagnosticarTI(db);
    for (const d of diagnosticos) {
      itens++;
      add(`${d.titulo} (${d.ms} ms): ${d.detalhe}`, d.nivel);
      // Escopo não executado não é incidente nem prova de falha.
      if (d.nivel === "erro") incidentes.push({ agente: "ti", chave: `ti:${d.chave}`, categoria: "sistema", severidade: "alta",
        titulo: `TI: ${d.titulo}`, detalhe: d.detalhe });
    }

    atual = "chefe";
    let novos = 0;
    if (incidentes.length) {
      const { data: ins, error } = await db.from("bot_incidentes")
        .upsert(incidentes.map((i) => ({ ...i, usuario_id: i.usuario_id ?? null, referencia: i.referencia ?? null })), { onConflict: "chave", ignoreDuplicates: true }).select("id");
      if (error) throw new Error("Falha ao registrar incidentes.");
      novos = ins?.length ?? 0;
    }
    add(`Relatórios recebidos. ${novos} incidentes novos para o administrador`, novos ? "alerta" : "ok");
    const { error: erroConclusao } = await db.from("bot_varreduras").update({
      status: "concluida", concluido_em: new Date().toISOString(), itens_verificados: itens, incidentes_novos: novos, log,
    }).eq("id", varredura.id);
    if (erroConclusao) throw new Error("Falha ao salvar resultado da varredura.");
    return { ok: true, novos };
  } catch (e) {
    console.error("guardiao", e);
    add("Varredura interrompida por um erro interno", "erro");
    if (varredura) await db.from("bot_varreduras").update({ status: "erro", concluido_em: new Date().toISOString(), log }).eq("id", varredura.id);
    return { ok: false, novos: 0 };
  }
}
