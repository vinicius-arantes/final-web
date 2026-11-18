import { HttpClient, HttpParams } from '@angular/common/http';
import { inject } from '@angular/core';
import { Observable } from 'rxjs';
import { Id } from '../models';

/** Prefixo relativo: em dev o proxy do Angular repassa para o Django */
export const API_BASE = '/api';

/**
 * CRUD genérico de um ViewSet do DRF (sem paginação: as listagens devolvem arrays).
 *
 * @typeParam T     o recurso como a API devolve
 * @typeParam Input o que o front envia no create/update
 */
export abstract class ApiResource<T extends { id: Id }, Input = Omit<T, 'id'>> {
  protected readonly http = inject(HttpClient);

  /** Segmento do router do DRF, ex.: `'alunos'` */
  protected abstract readonly recurso: string;

  /** URL da coleção, com a barra final que o DRF exige */
  get url(): string {
    return `${API_BASE}/${this.recurso}/`;
  }

  urlDe(id: Id): string {
    return `${this.url}${id}/`;
  }

  /** `search` só tem efeito em alunos, professores e TCCs (SearchFilter do backend) */
  listar(search?: string): Observable<T[]> {
    const termo = search?.trim();
    const params = termo ? new HttpParams().set('search', termo) : undefined;
    return this.http.get<T[]>(this.url, { params });
  }

  obter(id: Id): Observable<T> {
    return this.http.get<T>(this.urlDe(id));
  }

  criar(dados: Input): Observable<T> {
    return this.http.post<T>(this.url, this.corpo(dados));
  }

  atualizar(id: Id, dados: Input): Observable<T> {
    return this.http.put<T>(this.urlDe(id), this.corpo(dados));
  }

  excluir(id: Id): Observable<void> {
    return this.http.delete<void>(this.urlDe(id));
  }

  /** Converte o input no corpo da requisição. JSON por padrão; o TCC usa FormData. */
  protected corpo(dados: Input): unknown {
    return dados;
  }
}
