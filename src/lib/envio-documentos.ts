export function estadoDocumentos(verificado: boolean, status: string | null) {
  if (verificado || status === "aprovado") return "aprovado";
  if (status && status !== "reprovado") return "enviado";
  return "rascunho";
}

export function podeEnviarTudo(documento: boolean, selfie: boolean, estado: string) {
  return documento && selfie && estado === "rascunho";
}