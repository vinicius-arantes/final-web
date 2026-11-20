import { httpResource, HttpResourceRef } from '@angular/common/http';
import { computed, Injectable } from '@angular/core';
import { API_BASE } from './api/api-resource';
import { Aluno, Curso, Departamento, Id, Professor, Tcc, UnidadeAcademica } from './models';

/** Um TCC com os IDs das FKs resolvidos para nomes, pronto para exibir */
export interface TccDetalhado extends Tcc {
  alunoNome: string;
  alunoMatricula: string;
  cursoNome: string;
  orientadorNome: string;
  coorientadorNome: string | null;
  presidenteNome: string;
  primeiroMembroNome: string;
  segundoMembroNome: string;
}

/** Texto exibido quando um ID não existe (ex.: registro excluído) */
export const DESCONHECIDO = '—';

function porId<T extends { id: Id }>(itens: readonly T[]): ReadonlyMap<Id, T> {
  return new Map(itens.map((i) => [i.id, i]));
}

/**
 * A API devolve as FKs só como ID. Este serviço carrega uma vez as tabelas de
 * referência (são pequenas e não há paginação) e resolve ID → registro/nome.
 */
@Injectable({ providedIn: 'root' })
export class LookupService {
  private readonly unidadesRes = httpResource<UnidadeAcademica[]>(() => `${API_BASE}/unidades-academicas/`, { defaultValue: [] });
  private readonly departamentosRes = httpResource<Departamento[]>(() => `${API_BASE}/departamentos/`, { defaultValue: [] });
  private readonly cursosRes = httpResource<Curso[]>(() => `${API_BASE}/cursos/`, { defaultValue: [] });
  private readonly alunosRes = httpResource<Aluno[]>(() => `${API_BASE}/alunos/`, { defaultValue: [] });
  private readonly professoresRes = httpResource<Professor[]>(() => `${API_BASE}/professores/`, { defaultValue: [] });

  private readonly todos: readonly HttpResourceRef<unknown>[] = [this.unidadesRes, this.departamentosRes, this.cursosRes, this.alunosRes, this.professoresRes];

  // value() LANÇA exceção quando o resource está em erro; por isso o hasValue() antes
  readonly unidades = computed(() => (this.unidadesRes.hasValue() ? this.unidadesRes.value() : []));
  readonly departamentos = computed(() => (this.departamentosRes.hasValue() ? this.departamentosRes.value() : []));
  readonly cursos = computed(() => (this.cursosRes.hasValue() ? this.cursosRes.value() : []));
  readonly alunos = computed(() => (this.alunosRes.hasValue() ? this.alunosRes.value() : []));
  readonly professores = computed(() => (this.professoresRes.hasValue() ? this.professoresRes.value() : []));

  readonly carregando = computed(() => this.todos.some((r) => r.isLoading()));
  readonly erro = computed(() => this.todos.map((r) => r.error()).find((e) => !!e));
  readonly pronto = computed(() => this.todos.every((r) => r.status() === 'resolved' || r.status() === 'local'));

  private readonly unidadesPorId = computed(() => porId(this.unidades()));
  private readonly departamentosPorId = computed(() => porId(this.departamentos()));
  private readonly cursosPorId = computed(() => porId(this.cursos()));
  private readonly alunosPorId = computed(() => porId(this.alunos()));
  private readonly professoresPorId = computed(() => porId(this.professores()));

  unidade(id: Id | null | undefined) {
    return id == null ? undefined : this.unidadesPorId().get(id);
  }
  departamento(id: Id | null | undefined) {
    return id == null ? undefined : this.departamentosPorId().get(id);
  }
  curso(id: Id | null | undefined) {
    return id == null ? undefined : this.cursosPorId().get(id);
  }
  aluno(id: Id | null | undefined) {
    return id == null ? undefined : this.alunosPorId().get(id);
  }
  professor(id: Id | null | undefined) {
    return id == null ? undefined : this.professoresPorId().get(id);
  }

  nomeProfessor(id: Id): string;
  nomeProfessor(id: Id | null | undefined): string | null;
  nomeProfessor(id: Id | null | undefined): string | null {
    if (id == null) return null;
    return this.professor(id)?.nome ?? DESCONHECIDO;
  }

  detalhar(tcc: Tcc): TccDetalhado {
    const aluno = this.aluno(tcc.aluno);
    return {
      ...tcc,
      alunoNome: aluno?.nome ?? DESCONHECIDO,
      alunoMatricula: aluno?.matricula ?? DESCONHECIDO,
      cursoNome: this.curso(aluno?.curso)?.nome ?? DESCONHECIDO,
      orientadorNome: this.nomeProfessor(tcc.orientador),
      coorientadorNome: this.nomeProfessor(tcc.coorientador),
      presidenteNome: this.nomeProfessor(tcc.presidente),
      primeiroMembroNome: this.nomeProfessor(tcc.primeiro_membro),
      segundoMembroNome: this.nomeProfessor(tcc.segundo_membro),
    };
  }

  /** Recarrega tudo (ex.: depois de cadastrar/excluir um aluno ou professor) */
  recarregar(): void {
    this.todos.forEach((r) => r.reload());
  }
}
