# Admin mais seguro: menos erros para famílias e cuidadoras

## O que vi hoje no admin
- "Liberar acesso" muda o selo do perfil direto, sem passar pela verificação. Dá para liberar alguém sem documentos aprovados, e o painel da pessoa fica com estado contraditório.
- "Reprovar" não pede motivo. A pessoa só vê que foi reprovada e não sabe o que reenviar.
- Mensagens de erro aparecem cruas, muitas vezes em inglês técnico.
- Aprovar/reprovar/excluir acontecem com um clique, sem revisão do que vai mudar.

## Melhorias propostas (em ordem)
1. **Motivo obrigatório ao reprovar** — lista pronta (foto escura, documento cortado, rosto não confere, documento vencido) + campo opcional. O motivo aparece no painel da pessoa com instrução de reenvio.
2. **"Liberar acesso" só com verificação aprovada** — botão desativado (com explicação) quando não houver documentos aprovados; liberação manual exige justificativa registrada.
3. **Confirmação antes de ações sensíveis** — resumo "o que vai acontecer" antes de aprovar, reprovar, excluir ou bloquear.
4. **Mensagens de erro em português claro** — tradutor único de erros (sem permissão, conexão, já aprovado, arquivo ausente) com próxima ação.
5. **Checklist do cadastro no dossiê** — mostra o que falta (telefone, endereço, Pix, antecedentes) antes de aprovar, evitando liberar perfis incompletos.
6. **Histórico de ações do admin** — quem aprovou/reprovou/excluiu e quando, visível no dossiê.
7. **Alertas do Guardião ligados às abas** — cada incidente com botão "abrir cadastro" para resolver na hora.

## Detalhes técnicos
- Adicionar coluna `motivo` em `verificacoes` (migração) e exibir em `EnvioFinalDocumentos`.
- `decidirVerificacao` passa a exigir motivo quando `reprovado`; liberação manual vira server function com checagem e registro em auditoria.
- `src/lib/erros-admin.ts` com mapeamento de erros + teste.
- Diálogos de confirmação com o AlertDialog existente.

## Ideias opcionais
- Desfazer exclusão por 24 h (exclusão lógica).
- Aviso por WhatsApp/e-mail quando a verificação for decidida.
