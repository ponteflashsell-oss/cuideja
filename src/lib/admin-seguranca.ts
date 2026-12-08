import { z } from "zod";

export const decisaoAdminSchema = z.object({
  verificacaoId: z.string().uuid(), userId: z.string().uuid(),
  decisao: z.enum(["aprovado", "reprovado", "em_analise"]),
  motivo: z.string().trim().max(400).default(""),
  observacoes: z.string().trim().max(400).optional(),
}).refine((d) => d.decisao !== "reprovado" || d.motivo.length > 0, { message: "Informe o motivo da reprovação.", path: ["motivo"] });

export const acessoAdminSchema = z.object({ userId: z.string().uuid(), verificado: z.boolean(), justificativa: z.string().trim().min(3, "Informe uma justificativa.").max(400) });

export function podeLiberarAcesso(status: string | null | undefined) { return status === "aprovado"; }

export function checklistCadastro(p: { nome?: string; telefone?: string | null; cpf?: string | null; data_nascimento?: string | null; cidade?: string; tipo?: string }, documentos: { tipo: string }[], v?: { selfie_path?: string; documento_path?: string; antecedentes_status?: string } | null) {
  return [
    { nome: "Nome completo", ok: Boolean(p.nome?.trim()) },
    { nome: "CPF", ok: Boolean(p.cpf) },
    { nome: "Data de nascimento", ok: Boolean(p.data_nascimento) },
    { nome: "Telefone / WhatsApp", ok: Boolean(p.telefone?.trim()) },
    { nome: "Cidade", ok: Boolean(p.cidade?.trim()) },
    { nome: "Documento oficial", ok: Boolean(v?.documento_path || documentos.some((d) => d.tipo === "documento_oficial")) },
    { nome: "Foto de conferência", ok: Boolean(v?.selfie_path) },
    ...(p.tipo === "cuidadora" ? [{ nome: "Antecedentes", ok: v?.antecedentes_status === "aprovado" || documentos.some((d) => /antecedente/i.test(d.tipo)) }] : []),
  ];
}