/** Regras puras do Guardião (testáveis, sem acesso ao banco). */
const PADROES: { motivo: string; re: RegExp }[] = [
  { motivo: "telefone", re: /(\+?55[\s.-]?)?\(?\d{2}\)?[\s.-]?9?\d{4}[\s.-]?\d{4}/ },
  { motivo: "e-mail", re: /[\w.+-]+@[\w-]+\.[\w.]+/i },
  { motivo: "link", re: /(https?:\/\/|www\.|wa\.me|bit\.ly|instagram\.com)/i },
  { motivo: "contato por fora", re: /\b(whats|zap|zapzap|wpp|telegram|insta|me liga|meu (n[uú]mero|contato|cel)|fechar direto|por fora|sem a plataforma|pix direto|chave pix)\b/i },
];

export function detectarEvasao(texto: string | null | undefined): string[] {
  if (!texto) return [];
  return PADROES.filter((p) => p.re.test(texto)).map((p) => p.motivo);
}
