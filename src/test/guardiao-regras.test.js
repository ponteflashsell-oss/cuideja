import { describe, expect, it } from "bun:test";
import { detectarEvasao } from "../lib/guardiao-regras";

describe("detectarEvasao", () => {
  it("pega telefone", () => expect(detectarEvasao("me chama 47 99106-4635")).toContain("telefone"));
  it("pega e-mail", () => expect(detectarEvasao("ana@gmail.com")).toContain("e-mail"));
  it("pega convite para fechar por fora", () => expect(detectarEvasao("vamos fechar direto no zap")).toContain("contato por fora"));
  it("ignora proposta normal", () => expect(detectarEvasao("Posso fazer 6 horas por R$ 200")).toEqual([]));
});
