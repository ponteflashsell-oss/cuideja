import { describe, expect, it } from "bun:test";
import { detectarEvasao } from "../lib/guardiao-regras";

describe("detectarEvasao", () => {
  it("pega telefone", () => expect(detectarEvasao("me chama 47 99106-4635")).toContain("telefone"));
  it("pega e-mail", () => expect(detectarEvasao("ana@gmail.com")).toContain("e-mail"));
  it("pega convite para fechar por fora", () => expect(detectarEvasao("vamos fechar direto no zap")).toContain("contato por fora"));
  it("ignora proposta normal", () => expect(detectarEvasao("Posso fazer 6 horas por R$ 200")).toEqual([]));
});

import { revisarContrato } from "../lib/guardiao-regras";
const base = { status: "ativo", termo_texto: "Valor: R$ 200,00", endereco: "Rua A, 10", valor: 200, familia_cpf: "1", cuidadora_cpf: "2",
  familia_nome: "F", cuidadora_nome: "C", hora_inicio: "08:00", hora_fim: "14:00", data_inicio: "2026-12-01", data_fim: "2026-12-01" };
describe("revisarContrato", () => {
  it("aprova contrato completo", () => expect(revisarContrato(base)).toEqual([]));
  it("acusa termo não gerado em negócio fechado", () => expect(revisarContrato({ ...base, termo_texto: "" })).toContain("termo não gerado"));
  it("acusa valor divergente", () => expect(revisarContrato({ ...base, valor: 250 })).toContain("valor do termo diverge do contrato"));
  it("acusa endereço sem número", () => expect(revisarContrato({ ...base, endereco: "Rua A" })).toContain("endereço sem número"));
});
