/**
 * Transforma a resposta de `/api/tccs/estatisticas/` em séries prontas para gráficos.
 *
 * O backend devolve cada agrupamento como `{ rótulo: quantidade }`, sem ordem garantida
 * e omitindo categorias com zero. As funções abaixo resolvem isso de forma testável.
 * Sem imports do Angular.
 */
import { Contagem, Estatisticas, Opcao, STATUS_OPCOES, TCC_STATUS } from './models';

export interface ItemSerie {
  rotulo: string;
  valor: number;
}

export type Serie = readonly ItemSerie[];

const collator = new Intl.Collator('pt-BR', { sensitivity: 'base', numeric: true });

/**
 * Categorias de domínio fechado (status, tipo, idioma): segue a ordem das opções
 * e inclui as que têm zero. Rótulos desconhecidos vêm no fim, para nada sumir em silêncio.
 */
export function serieNaOrdem(contagem: Contagem, opcoes: readonly Opcao<string>[]): Serie {
  const conhecidos = new Set(opcoes.map((o) => o.rotulo));
  return [
    ...opcoes.map((o) => ({ rotulo: o.rotulo, valor: contagem[o.rotulo] ?? 0 })),
    ...serieDecrescente(Object.fromEntries(Object.entries(contagem).filter(([r]) => !conhecidos.has(r)))),
  ];
}

/** Categorias abertas (cursos, orientadores...): maior primeiro; empate em ordem alfabética */
export function serieDecrescente(contagem: Contagem): Serie {
  return Object.entries(contagem)
    .map(([rotulo, valor]) => ({ rotulo, valor }))
    .sort((a, b) => b.valor - a.valor || collator.compare(a.rotulo, b.rotulo));
}

/** Semestres no eixo do tempo: '2020/1' < '2020/2' < '2021/1' */
export function serieCronologica(contagem: Contagem): Serie {
  return Object.entries(contagem)
    .map(([rotulo, valor]) => ({ rotulo, valor }))
    .sort((a, b) => collator.compare(a.rotulo, b.rotulo));
}

/** Os `n` primeiros e quantos ficaram de fora (para "Mostrando 10 de 20") */
export function primeiros(serie: Serie, n: number): { itens: Serie; ocultos: number } {
  return { itens: serie.slice(0, n), ocultos: Math.max(0, serie.length - n) };
}

export function soma(serie: Serie): number {
  return serie.reduce((total, item) => total + item.valor, 0);
}

export interface Resumo {
  total: number;
  emAndamento: number;
  aprovados: number;
  reprovados: number;
  /** Aprovados ÷ avaliados (aprovados + reprovados); `null` se ninguém foi avaliado ainda */
  taxaAprovacao: number | null;
}

export function resumir(est: Estatisticas): Resumo {
  const qtd = (valor: string) => est.por_status[STATUS_OPCOES.find((o) => o.valor === valor)!.rotulo] ?? 0;
  const aprovados = qtd(TCC_STATUS.APROVADO);
  const reprovados = qtd(TCC_STATUS.REPROVADO);
  const avaliados = aprovados + reprovados;
  return {
    total: est.total_geral,
    emAndamento: qtd(TCC_STATUS.EM_ELABORACAO) + qtd(TCC_STATUS.ENVIADO),
    aprovados,
    reprovados,
    taxaAprovacao: avaliados ? aprovados / avaliados : null,
  };
}
