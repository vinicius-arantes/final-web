/**
 * Tipos da API Django (apps/api/core/models.py + serializers.py).
 *
 * Este arquivo NÃO importa nada do Angular: os testes E2E também o usam
 * para conferir que os rótulos abaixo batem com os do backend.
 */

export type Id = number;

export interface UnidadeAcademica {
  id: Id;
  nome: string;
  sigla: string;
}

export interface Departamento {
  id: Id;
  nome: string;
  sigla: string;
  unidade_academica: Id;
}

export interface Curso {
  id: Id;
  nome: string;
  sigla: string;
  codigo: string;
}

export interface Aluno {
  id: Id;
  nome: string;
  matricula: string;
  curso: Id;
}

export interface Professor {
  id: Id;
  nome: string;
  departamento: Id;
}

// ---- Choices do model TCC -------------------------------------------------

export interface Opcao<T extends string> {
  valor: T;
  rotulo: string;
}

export const STATUS_OPCOES = [
  { valor: '0', rotulo: 'Em Elaboração' },
  { valor: '1', rotulo: 'Enviado' },
  { valor: '2', rotulo: 'Aprovado' },
  { valor: '3', rotulo: 'Reprovado' },
] as const satisfies readonly Opcao<string>[];

export const TIPO_OPCOES = [
  { valor: 'MONOGRAFIA', rotulo: 'Monografia' },
  { valor: 'RELATORIO_ESTAGIO', rotulo: 'Relatório de Estágio' },
  { valor: 'RELATORIO_TECNICO', rotulo: 'Relatório Técnico' },
  { valor: 'ARTIGO', rotulo: 'Artigo' },
] as const satisfies readonly Opcao<string>[];

export const IDIOMA_OPCOES = [
  { valor: 'PT', rotulo: 'Português' },
  { valor: 'EN', rotulo: 'Inglês' },
] as const satisfies readonly Opcao<string>[];

export const SEMESTRE_OPCOES = [
  '2020/1', '2020/2', '2021/1', '2021/2', '2022/1', '2022/2',
  '2023/1', '2023/2', '2024/1', '2024/2', '2025/1', '2025/2', '2026/1',
].map((s) => ({ valor: s, rotulo: s }));

export type TccStatus = (typeof STATUS_OPCOES)[number]['valor'];
export type TccTipo = (typeof TIPO_OPCOES)[number]['valor'];
export type TccIdioma = (typeof IDIOMA_OPCOES)[number]['valor'];

/** Valores nomeados para usar no código (`TCC_STATUS.APROVADO`) em vez de '2' solto */
export const TCC_STATUS = {
  EM_ELABORACAO: '0',
  ENVIADO: '1',
  APROVADO: '2',
  REPROVADO: '3',
} as const satisfies Record<string, TccStatus>;

export function rotuloDe<T extends string>(opcoes: readonly Opcao<T>[], valor: T | null | undefined): string {
  return opcoes.find((o) => o.valor === valor)?.rotulo ?? (valor ?? '');
}

// ---- TCC -------------------------------------------------------------------

export interface Tcc {
  id: Id;
  titulo: string;
  resumo: string;
  palavras_chave: string;
  tipo: TccTipo;
  tipo_display: string;
  idioma: TccIdioma;
  idioma_display: string;
  status: TccStatus;
  status_display: string;
  /**
   * Sem semestre pode vir como `null` (cadastro sem o campo) ou `''` (o DRF guarda
   * a string vazia enviada no multipart). Trate os dois como "não informado".
   */
  semestre_letivo_defesa: string | null;
  aluno: Id;
  orientador: Id;
  coorientador: Id | null;
  presidente: Id;
  primeiro_membro: Id;
  segundo_membro: Id;
  /** URL absoluta do PDF (já aponta para o host do front, via proxy) */
  arquivo: string | null;
}

/** Dados enviados no cadastro/edição. `arquivo` só é enviado se houver um novo PDF. */
export interface TccInput {
  titulo: string;
  resumo: string;
  palavras_chave: string;
  tipo: TccTipo;
  idioma: TccIdioma;
  semestre_letivo_defesa: string | null;
  aluno: Id;
  orientador: Id;
  coorientador: Id | null;
  presidente: Id;
  primeiro_membro: Id;
  segundo_membro: Id;
  status?: TccStatus;
  arquivo?: File | null;
}

// ---- Estatísticas ----------------------------------------------------------

export type Contagem = Record<string, number>;

export interface Estatisticas {
  total_geral: number;
  por_status: Contagem;
  por_tipo: Contagem;
  por_idioma: Contagem;
  por_semestre: Contagem;
  por_orientador: Contagem;
  por_coorientador: Contagem;
  por_curso: Contagem;
  por_departamento: Contagem;
  por_unidade_academica: Contagem;
}
