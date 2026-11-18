import { IDIOMA_OPCOES, rotuloDe, SEMESTRE_OPCOES, STATUS_OPCOES, TIPO_OPCOES } from './models';

describe('models', () => {
  it('rotuloDe encontra o rótulo ou devolve o próprio valor', () => {
    expect(rotuloDe(STATUS_OPCOES, '2')).toBe('Aprovado');
    expect(rotuloDe(TIPO_OPCOES, 'RELATORIO_ESTAGIO')).toBe('Relatório de Estágio');
    expect(rotuloDe(IDIOMA_OPCOES, 'EN')).toBe('Inglês');
    expect(rotuloDe(STATUS_OPCOES, '9' as never)).toBe('9');
    expect(rotuloDe(STATUS_OPCOES, null)).toBe('');
  });

  it('semestres de 2020/1 a 2026/1', () => {
    expect(SEMESTRE_OPCOES).toHaveLength(13);
    expect(SEMESTRE_OPCOES.at(0)?.valor).toBe('2020/1');
    expect(SEMESTRE_OPCOES.at(-1)?.valor).toBe('2026/1');
  });
});
