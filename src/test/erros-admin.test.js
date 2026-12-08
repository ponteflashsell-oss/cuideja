import { test, expect } from "bun:test";
import { erroAdmin } from "../lib/erros-admin.ts";
test("não expõe detalhes desconhecidos do serviço", () => {
  expect(erroAdmin(new Error('internal secret table error'))).not.toContain('internal secret');
  expect(erroAdmin({ message: "permission denied" })).toContain("permissão");
});