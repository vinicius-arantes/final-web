import { primeiros, resumir, serieCronologica, serieDecrescente, serieNaOrdem, soma } from './estatisticas';
import { Estatisticas, STATUS_OPCOES } from './models';

const VAZIO: Estatisticas = {
  total_geral: 0,
  por_status: {},
  por_tipo: {},
  por_idioma: {},
  por_semestre: {},
  por_orientador: {},
  por_coorientador: {},
  por_curso: {},
  por_departamento: {},
  por_unidade_academica: {},
};

describe('estatisticas', () => {
  describe('serieNaOrdem', () => {
    it('segue a ordem das opções e completa com zero o que o backend omitiu', () => {
      expect(serieNaOrdem({ Reprovado: 2, 'Em Elaboração': 5 }, STATUS_OPCOES)).toEqual([
        { rotulo: 'Em Elaboração', valor: 5 },
        { rotulo: 'Enviado', valor: 0 },
        { rotulo: 'Aprovado', valor: 0 },
        { rotulo: 'Reprovado', valor: 2 },
      ]);
    });

    it('não descarta rótulos que o front não conhece (vão para o fim)', () => {
      const serie = serieNaOrdem({ Aprovado: 1, Arquivado: 3 }, STATUS_OPCOES);
      expect(serie.at(-1)).toEqual({ rotulo: 'Arquivado', valor: 3 });
      expect(soma(serie)).toBe(4);
    });
  });

  it('serieDecrescente ordena por valor e desempata em ordem alfabética (pt-BR)', () => {
    expect(serieDecrescente({ Zeca: 2, Ângela: 2, Bruno: 5 }).map((i) => i.rotulo)).toEqual(['Bruno', 'Ângela', 'Zeca']);
  });

  it('serieCronologica ordena os semestres no tempo', () => {
    expect(serieCronologica({ '2021/1': 1, '2020/2': 1, '2020/1': 1 }).map((i) => i.rotulo)).toEqual([
      '2020/1', '2020/2', '2021/1',
    ]);
  });

  it('primeiros corta a série e informa quantos ficaram de fora', () => {
    const serie = serieDecrescente({ a: 3, b: 2, c: 1 });
    expect(primeiros(serie, 2)).toEqual({ itens: serie.slice(0, 2), ocultos: 1 });
    expect(primeiros(serie, 10).ocultos).toBe(0);
  });

  describe('resumir', () => {
    it('calcula andamento e taxa de aprovação sobre os avaliados', () => {
      const r = resumir({
        ...VAZIO,
        total_geral: 10,
        por_status: { 'Em Elaboração': 3, Enviado: 2, Aprovado: 3, Reprovado: 2 },
      });
      expect(r).toEqual({ total: 10, emAndamento: 5, aprovados: 3, reprovados: 2, taxaAprovacao: 0.6 });
    });

    it('taxa é null quando ninguém foi avaliado (evita divisão por zero)', () => {
      expect(resumir({ ...VAZIO, total_geral: 1, por_status: { Enviado: 1 } }).taxaAprovacao).toBeNull();
      expect(resumir(VAZIO)).toEqual({ total: 0, emAndamento: 0, aprovados: 0, reprovados: 0, taxaAprovacao: null });
    });
  });
});
