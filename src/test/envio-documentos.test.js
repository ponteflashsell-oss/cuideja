import { describe, it, expect } from 'vitest';
import { estadoDocumentos, podeEnviarTudo } from '../lib/envio-documentos';

describe('envio final de documentos', () => {
  it('exige documento e foto de conferência antes de enviar tudo', () => {
    expect(podeEnviarTudo(true, false, 'rascunho')).toBe(false);
    expect(podeEnviarTudo(false, true, 'rascunho')).toBe(false);
    expect(podeEnviarTudo(true, true, 'rascunho')).toBe(true);
  });
  it('bloqueia alterações depois da aprovação, mesmo com status antigo reprovado', () => {
    expect(estadoDocumentos(true, 'reprovado')).toBe('aprovado');
    expect(podeEnviarTudo(true, true, estadoDocumentos(false, 'aprovado'))).toBe(false);
  });
  it('aguarda revisão e só permite reenvio após reprovação', () => {
    expect(podeEnviarTudo(true, true, estadoDocumentos(false, 'em_analise'))).toBe(false);
    expect(podeEnviarTudo(true, true, estadoDocumentos(false, 'reprovado'))).toBe(true);
  });
});