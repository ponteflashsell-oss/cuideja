/** Regras puras do Guardião e de seus agentes (testáveis, sem acesso ao banco). */
const PADROES: { motivo: string; re: RegExp }[] = [
  { motivo: "telefone", re: /(\+?55[\s.-]?)?\(?\d{2}\)?[\s.-]?9?\d{4}[\s.-]?\d{4}/ },
  { motivo: "e-mail", re: /[\w.+-]+@[\w-]+\.[\w.]+/i },
  { motivo: "link", re: /(https?:\/\/|www\.|wa\.me|bit\.ly|instagram\.com)/i },
  { motivo: "contato por fora", re: /\b(whats|zap|zapzap|wpp|telegram|insta|me liga|meu (n[uú]mero|contato|cel)|fechar direto|por fora|sem a plataforma|pix direto|chave pix)\b/i },
];

export function detectarEvasao(texto: string | null | undefined): string[] {
  if (!texto) return [];
  return PADROES.filter((p) => p.re.test(texto)).map((p) => p.motivo);
}

export type AgenteId = "chefe" | "familia" | "cuidadora" | "financeiro" | "juridico" | "ti";

export const AGENTES: { id: AgenteId; nome: string; funcao: string }[] = [
  { id: "familia", nome: "Agente Família", funcao: "Propostas e evasão de clientes" },
  { id: "cuidadora", nome: "Agente Cuidadora", funcao: "Verificações e evasão de profissionais" },
  { id: "financeiro", nome: "Agente Financeiro", funcao: "Pagamentos e pendências de cobrança" },
  { id: "juridico", nome: "Agente Jurídico", funcao: "Emissão e revisão dos contratos" },
  { id: "ti", nome: "Agente TI", funcao: "Acesso, cadastro, arquivos e Veopag" },
];

type ContratoRevisao = {
  status: string; termo_texto: string | null; endereco: string | null; valor: number;
  familia_cpf: string | null; cuidadora_cpf: string | null; familia_nome: string | null; cuidadora_nome: string | null;
  hora_inicio: string | null; hora_fim: string | null; data_inicio: string | null; data_fim: string | null;
};

/** Revisão do Agente Jurídico: lista os problemas do termo de um negócio fechado. */
export function revisarContrato(c: ContratoRevisao): string[] {
  const p: string[] = [];
  const fechado = ["ativo", "aguardando_pagamento", "concluido"].includes(c.status);
  if (fechado && !c.termo_texto?.trim()) p.push("termo não gerado");
  if (!c.endereco?.trim() || !/\d/.test(c.endereco)) p.push("endereço sem número");
  if (!(c.valor > 0)) p.push("valor zerado");
  if (!c.familia_cpf?.trim()) p.push("CPF da família ausente");
  if (!c.cuidadora_cpf?.trim()) p.push("CPF da cuidadora ausente");
  if (!c.familia_nome?.trim() || !c.cuidadora_nome?.trim()) p.push("nome de uma das partes ausente");
  if (c.data_fim && c.data_inicio && c.data_fim < c.data_inicio) p.push("término antes do início");
  if (c.termo_texto?.trim() && c.valor > 0) {
    const v = c.valor.toLocaleString("pt-BR", { minimumFractionDigits: 2 });
    if (!c.termo_texto.includes(v)) p.push("valor do termo diverge do contrato");
  }
  return p;
}
