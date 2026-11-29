import { cadastroSchema } from "./cadastro-schema";

export function testarRegrasCadastro() {
  const base = { cpf: "529.982.247-25", nome: "Pessoa de Teste", senha: "Teste-local!8Q", dataNascimento: "1990-01-01" };
  return [
    { nome: "cadastro família", ok: cadastroSchema.safeParse({ ...base, tipo: "familia" }).success },
    { nome: "cadastro cuidadora", ok: cadastroSchema.safeParse({ ...base, tipo: "cuidadora" }).success },
    { nome: "CPF inválido recusado", ok: !cadastroSchema.safeParse({ ...base, tipo: "familia", cpf: "11111111111" }).success },
    { nome: "senha curta recusada", ok: !cadastroSchema.safeParse({ ...base, tipo: "cuidadora", senha: "123" }).success },
  ];
}

/** Não aceita URLs externas: selfies e documentos privados só são consultados no Storage do projeto. */
export function caminhoVerificacao(valor: string, origem: string): string | null {
  if (!valor.trim()) return null;
  let path = valor.replace(/^verificacoes\//, "");
  if (/^https?:/i.test(valor)) {
    try {
      const url = new URL(valor);
      if (url.origin !== new URL(origem).origin) return null;
      const match = /^\/storage\/v1\/object\/(?:public|sign|authenticated)\/verificacoes\/(.+)$/.exec(url.pathname);
      if (!match?.[1]) return null;
      path = decodeURIComponent(match[1]);
    } catch { return null; }
  }
  if (path.startsWith("/") || path.includes("\\") || path.split("/").includes("..") || /^[a-z]+:/i.test(path)) return null;
  return path;
}

export function pagamentoConfere(deposito: { status: string; amount: number; external_id: string } | null, externalId: string, valor: number) {
  return deposito !== null && deposito.status === "COMPLETED" && deposito.external_id === externalId
    && Number.isFinite(deposito.amount) && valor > 0 && Math.round(deposito.amount * 100) === Math.round(valor * 100);
}