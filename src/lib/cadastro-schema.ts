import { z } from "zod";
import { cpfValido, somenteDigitos } from "./cpf";

export const cpfSchema = z.object({
  cpf: z.string().transform(somenteDigitos).refine(cpfValido, { message: "CPF inválido" }),
});

/** A mesma validação é usada pelo cadastro real e pelo diagnóstico TI. */
export const cadastroSchema = cpfSchema.extend({
  nome: z.string().trim().min(3, { message: "Informe nome e sobrenome" }).max(80),
  senha: z.string().min(8, { message: "A senha precisa de ao menos 8 caracteres" }).max(72),
  dataNascimento: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, { message: "Data de nascimento inválida" }),
  tipo: z.enum(["cuidadora", "familia"]),
});