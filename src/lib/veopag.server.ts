// Cliente server-side da API Veopag (https://veopag.readme.io).
const API = "https://api.veopagbr.com";

let cache: { token: string; expira: number } | null = null;

export function veopagConfigurada() {
  return Boolean(process.env["VEOPAG_CLIENT_ID"] && process.env["VEOPAG_CLIENT_SECRET"]);
}

async function obterToken(forcar = false): Promise<string> {
  if (!forcar && cache && cache.expira > Date.now()) return cache.token;
  const client_id = process.env["VEOPAG_CLIENT_ID"];
  const client_secret = process.env["VEOPAG_CLIENT_SECRET"];
  if (!client_id || !client_secret) throw new Error("Credenciais da Veopag não configuradas.");
  const r = await fetch(`${API}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ client_id, client_secret }),
    signal: AbortSignal.timeout(5000),
  });
  const j = (await r.json().catch(() => ({}))) as { token?: string; message?: string; user?: { name?: string } };
  if (!r.ok || !j.token) {
    console.error("[veopag] login falhou", r.status);
    throw new Error(r.status === 401 || r.status === 403 ? "Credenciais Veopag recusadas." : "Veopag indisponível no momento.");
  }
  cache = { token: j.token, expira: Date.now() + 55 * 60 * 1000 };
  return j.token;
}

async function chamar(caminho: string, init: RequestInit = {}): Promise<Response> {
  const enviar = async (token: string) =>
    fetch(`${API}${caminho}`, {
      ...init,
      signal: init.signal ?? AbortSignal.timeout(5000),
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}`, ...(init.headers ?? {}) },
    });
  let r = await enviar(await obterToken());
  if (r.status === 401) r = await enviar(await obterToken(true));
  return r;
}

export async function testarCredenciaisVeopag(): Promise<{ ok: boolean; mensagem: string }> {
  try {
    await obterToken(true);
    return { ok: true, mensagem: "Credenciais Veopag aceitas. Nenhuma cobrança foi criada." };
  } catch {
    return { ok: false, mensagem: veopagConfigurada()
      ? "Não foi possível autenticar na Veopag. Confira o ID cliente e o secret ou tente novamente mais tarde. Nenhuma cobrança foi criada."
      : "Configuração pendente: adicione o ID cliente e o secret no formulário seguro. Nenhuma cobrança foi criada." };
  }
}

export type DepositoCriado = { transactionId: string; qrcode: string; status: string; amount: number };

export async function criarDepositoPix(input: {
  valor: number;
  externalId: string;
  callbackUrl: string;
  pagador: { nome: string; email: string; documento: string };
}): Promise<DepositoCriado> {
  const r = await chamar("/api/payments/deposit", {
    method: "POST",
    body: JSON.stringify({
      amount: Math.round(input.valor * 100) / 100,
      external_id: input.externalId,
      clientCallbackUrl: input.callbackUrl,
      payer: { name: input.pagador.nome, email: input.pagador.email, document: input.pagador.documento },
    }),
  });
  const j = (await r.json().catch(() => ({}))) as any;
  if (!r.ok) {
    console.error("[veopag] depósito falhou", r.status);
    throw new Error("Não foi possível gerar o Pix agora. Tente novamente.");
  }
  const q = j.qrCodeResponse ?? j;
  return {
    transactionId: String(q.transactionId ?? q.transaction_id ?? ""),
    qrcode: String(q.qrcode ?? ""),
    status: String(q.status ?? "PENDING"),
    amount: Number(q.amount ?? input.valor),
  };
}

export async function consultarDepositoPorExternalId(externalId: string) {
  const r = await chamar(`/api/transactions/deposit?external_id=${encodeURIComponent(externalId)}`);
  if (!r.ok) throw new Error("Não foi possível consultar o pagamento.");
  const j = (await r.json()) as { deposit: null | { status: string; amount: number; transaction_id: string; external_id: string } };
  return j.deposit;
}
