import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { testarRegrasCadastro, caminhoVerificacao, pagamentoConfere } from "./guardiao-ti-regras";
import { consultarDepositoPorExternalId, testarCredenciaisVeopag, veopagConfigurada } from "./veopag.server";

type Resultado = { chave: string; titulo: string; detalhe: string; nivel: "ok" | "alerta" | "erro"; ms: number };

/** Diagnósticos somente leitura. Nunca cadastra usuários, envia documentos ou gera Pix. */
export async function diagnosticarTI(db: SupabaseClient<Database>): Promise<Resultado[]> {
  const resultados: Resultado[] = [];
  const checar = async (chave: string, titulo: string, fn: () => Promise<{ detalhe: string; nivel: Resultado["nivel"] }>) => {
    const inicio = Date.now();
    try { resultados.push({ chave, titulo, ...await fn(), ms: Date.now() - inicio }); }
    catch { resultados.push({ chave, titulo, detalhe: "Checagem falhou. Revisar a conexão e as permissões; nenhum dado foi alterado.", nivel: "erro", ms: Date.now() - inicio }); }
  };

  await Promise.all([
    checar("regras-cadastro", "Validação de cadastro", async () => {
      const testes = testarRegrasCadastro();
      const falhas = testes.filter((t) => !t.ok);
      return { nivel: falhas.length ? "erro" : "ok", detalhe: `${testes.length - falhas.length}/${testes.length} verificações da validação real passaram (família, cuidadora, CPF e senha). Não cria contas nem testa entrega de sessão.` };
    }),
    checar("auth", "Serviço de acesso", async () => {
      const origem = process.env["SUPABASE_URL"];
      const chave = process.env["SUPABASE_PUBLISHABLE_KEY"];
      if (!origem || !chave) throw new Error("Configuração ausente");
      const response = await fetch(`${origem}/auth/v1/health`, { headers: { apikey: chave }, signal: AbortSignal.timeout(5000) });
      if (!response.ok) throw new Error("Serviço indisponível");
      return { nivel: "ok", detalhe: "Serviço de autenticação respondeu. Login com senha e consentimento Google não foram simulados." };
    }),
    checar("schema", "Dados de cadastro e negociação", async () => {
      const respostas = await Promise.all([
        db.from("profiles").select("id,cpf,nome,tipo,data_nascimento").limit(1),
        db.from("verificacoes").select("id,user_id,selfie_path,documento_path,status").limit(1),
        db.from("propostas").select("id,familia_id,cuidadora_id,hora_inicio,hora_fim,valor_proposto,status").limit(1),
        db.from("contratos").select("id,valor,status,pagamento_status").limit(1),
      ]);
      if (respostas.some((r) => r.error)) throw new Error("Consulta falhou");
      return { nivel: "ok", detalhe: "Campos de perfis, verificações, propostas e contratos acessíveis ao monitor. Permissões do usuário final não foram simuladas." };
    }),
    checar("storage", "Selfies e documentos", async () => {
      const origem = process.env["SUPABASE_URL"];
      if (!origem) throw new Error("Configuração ausente");
      const bucket = await db.storage.getBucket("verificacoes");
      if (bucket.error) return { nivel: "erro", detalhe: bucket.error.message.toLowerCase().includes("not found")
        ? "O armazenamento de verificações não existe. O envio de selfies e documentos não pode funcionar até ele ser configurado. Nenhum arquivo foi criado."
        : "Não foi possível acessar o armazenamento de verificações. Revisar disponibilidade e permissões. Nenhum arquivo foi criado." };
      const { data, error } = await db.from("verificacoes").select("id,selfie_path,documento_path").order("created_at", { ascending: false }).limit(3);
      if (error) throw error;
      const paths = [...new Set((data ?? []).flatMap((v) => [v.selfie_path, v.documento_path]).filter(Boolean))];
      if (!paths.length) return { nivel: "alerta", detalhe: "Armazenamento disponível, mas não há arquivos de verificação nesta amostra para conferir. Câmera e upload não foram simulados." };
      let acessiveis = 0, falhas = 0;
      await Promise.all(paths.map(async (valor) => {
        const path = caminhoVerificacao(valor, origem);
        if (!path) { falhas++; return; }
        const signed = await db.storage.from("verificacoes").createSignedUrl(path, 60);
        if (signed.error || !signed.data?.signedUrl) { falhas++; return; }
        const response = await fetch(signed.data.signedUrl, { method: "HEAD", signal: AbortSignal.timeout(4000) });
        if (response.ok) acessiveis++; else falhas++;
      }));
      return { nivel: falhas ? "erro" : "ok", detalhe: `${acessiveis}/${paths.length} arquivos da amostra acessíveis por link temporário privado. ${falhas} falhas. Nenhuma foto foi enviada ou exposta.` };
    }),
    checar("veopag", "Veopag e confirmação de pagamentos", async () => {
      if (!veopagConfigurada()) return { nivel: "alerta", detalhe: "Credenciais não configuradas; teste de conexão pendente. Nenhuma cobrança criada." };
      const conexao = await testarCredenciaisVeopag();
      if (!conexao.ok) return { nivel: "erro", detalhe: conexao.mensagem };
      const { data, error } = await db.from("contratos").select("id,valor,status,pagamento_status")
        .eq("pagamento_status", "confirmado").order("created_at", { ascending: false }).limit(3);
      if (error) throw error;
      if (!data?.length) return { nivel: "alerta", detalhe: "Credenciais aceitas; sem pagamentos confirmados na amostra para confrontar com a Veopag. Pix e webhook completos não foram simulados. Nenhuma cobrança criada." };
      const conferencias = await Promise.all(data.map(async (c) => {
        const externalId = `cuideja-contrato-${c.id}`;
        return pagamentoConfere(await consultarDepositoPorExternalId(externalId), externalId, c.valor);
      }));
      const falhas = conferencias.filter((ok) => !ok).length;
      return { nivel: falhas ? "erro" : "ok", detalhe: `${conferencias.length - falhas}/${conferencias.length} pagamentos confirmados conferem com valor, referência e situação na Veopag. Nenhuma cobrança ou alteração de contrato realizada.` };
    }),
  ]);
  resultados.push({ chave: "ponta-a-ponta", titulo: "Teste completo de jornada", nivel: "alerta", ms: 0,
    detalhe: "Não executado: cadastro → login → câmera/documentos → aprovação → negociação → pagamento. Requer ambiente de testes isolado e gateway de testes para não criar contas ou movimentar dinheiro real." });
  return resultados;
}