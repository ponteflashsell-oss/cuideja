import { describe, expect, it } from "bun:test";
import { cadastroSchema } from "../lib/cadastro-schema";
import { caminhoVerificacao, pagamentoConfere, testarRegrasCadastro } from "../lib/guardiao-ti-regras";

describe("TI: cadastro real sem gravações", () => {
  const base = { cpf: "52998224725", nome: "Pessoa Teste", senha: "Teste-local!8Q", dataNascimento: "1990-01-01" };
  it("aceita cadastro família", () => expect(cadastroSchema.safeParse({ ...base, tipo: "familia" }).success).toBe(true));
  it("aceita cadastro cuidadora", () => expect(cadastroSchema.safeParse({ ...base, tipo: "cuidadora" }).success).toBe(true));
  it("recusa CPF inválido", () => expect(cadastroSchema.safeParse({ ...base, tipo: "familia", cpf: "11111111111" }).success).toBe(false));
  it("recusa senha curta", () => expect(cadastroSchema.safeParse({ ...base, tipo: "cuidadora", senha: "123" }).success).toBe(false));
  it("executa quatro checagens da mesma validação", () => expect(testarRegrasCadastro().filter((t) => t.ok)).toHaveLength(4));
});

describe("TI: documentos privados", () => {
  const origem = "https://storage.example.test";
  it("resolve caminho interno", () => expect(caminhoVerificacao("verificacoes/user/selfie.jpg", origem)).toBe("user/selfie.jpg"));
  it("resolve apenas Storage do projeto", () => expect(caminhoVerificacao(`${origem}/storage/v1/object/public/verificacoes/user/doc.pdf`, origem)).toBe("user/doc.pdf"));
  it("não consulta URL externa", () => expect(caminhoVerificacao("https://outro.example.test/doc.pdf", origem)).toBeNull());
  it("recusa caminho de traversal", () => expect(caminhoVerificacao("../secreto", origem)).toBeNull());
});

describe("TI: auditoria de pagamento, nunca ativação", () => {
  const deposito = { status: "COMPLETED", amount: 200, external_id: "cuideja-contrato-1" };
  it("confere pagamento de R$ 200", () => expect(pagamentoConfere(deposito, deposito.external_id, 200)).toBe(true));
  it("recusa valor divergente", () => expect(pagamentoConfere(deposito, deposito.external_id, 201)).toBe(false));
  it("não aceita pendência como pagamento", () => expect(pagamentoConfere({ ...deposito, status: "PENDING" }, deposito.external_id, 200)).toBe(false));
  it("recusa outra referência", () => expect(pagamentoConfere(deposito, "cuideja-contrato-2", 200)).toBe(false));
  it("sem depósito não confirma", () => expect(pagamentoConfere(null, deposito.external_id, 200)).toBe(false));
});