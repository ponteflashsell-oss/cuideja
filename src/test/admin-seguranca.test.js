import { test, expect } from "bun:test";
import { decisaoAdminSchema, acessoAdminSchema, podeLiberarAcesso, checklistCadastro } from "../lib/admin-seguranca.ts";
const id = "11111111-1111-4111-8111-111111111111";
test("reprovação exige motivo não vazio", () => {
  const base = { verificacaoId: id, userId: id, decisao: "reprovado" };
  expect(decisaoAdminSchema.safeParse(base).success).toBe(false);
  expect(decisaoAdminSchema.safeParse({ ...base, motivo: "  " }).success).toBe(false);
  expect(decisaoAdminSchema.safeParse({ ...base, motivo: "Foto escura" }).success).toBe(true);
});
test("liberação exige última verificação aprovada", () => {
  expect(podeLiberarAcesso("aprovado")).toBe(true);
  for (const status of ["pendente", "em_analise", "reprovado", null]) expect(podeLiberarAcesso(status)).toBe(false);
});
test("alteração de acesso exige justificativa", () => {
  expect(acessoAdminSchema.safeParse({ userId: id, verificado: true, justificativa: " " }).success).toBe(false);
  expect(acessoAdminSchema.safeParse({ userId: id, verificado: true, justificativa: "Revisão concluída" }).success).toBe(true);
});
test("antecedentes não são exigidos da família", () => {
  expect(checklistCadastro({ tipo: "familia" }, []).some((c) => c.nome === "Antecedentes")).toBe(false);
  expect(checklistCadastro({ tipo: "cuidadora" }, []).find((c) => c.nome === "Antecedentes")?.ok).toBe(false);
});