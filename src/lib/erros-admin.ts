export function erroAdmin(erro: unknown): string {
  const mensagem = erro instanceof Error ? erro.message : typeof erro === "object" && erro && "message" in erro ? String(erro.message) : "";
  if (/unauthorized|jwt|session|sessão|authorization/i.test(mensagem)) return "Sua sessão expirou. Entre novamente e repita a ação.";
  if (/permission|forbidden|acesso restrito|row.level/i.test(mensagem)) return "Você não tem permissão para esta ação. Confira o acesso administrativo.";
  if (/fetch|network|conexão|timeout/i.test(mensagem)) return "A conexão falhou. Confira se a alteração foi salva antes de tentar novamente.";
  if (/já decidida|já aprovado|última|documentos aprovados|motivo|justificativa|cadastro não encontrado|arquivo|foto|documento|própria conta|Não foi possível|Nenhuma/i.test(mensagem) && !/[{}]/.test(mensagem)) return mensagem;
  return "Não foi possível concluir a ação. Atualize os dados e tente novamente; se continuar, fale com o Suporte.";
}