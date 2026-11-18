import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { Estatisticas, Id, Tcc, TccInput, TccStatus } from '../models';
import { ApiResource } from './api-resource';

@Injectable({ providedIn: 'root' })
export class TccsApi extends ApiResource<Tcc, TccInput> {
  protected readonly recurso = 'tccs';

  get urlEstatisticas(): string {
    return `${this.url}estatisticas/`;
  }

  /** PATCH só do status, em JSON (não precisa reenviar o PDF) */
  alterarStatus(id: Id, status: TccStatus): Observable<Tcc> {
    return this.http.patch<Tcc>(this.urlDe(id), { status });
  }

  estatisticas(): Observable<Estatisticas> {
    return this.http.get<Estatisticas>(this.urlEstatisticas);
  }

  /** Cadastro e edição vão em multipart por causa do PDF */
  protected override corpo(dados: TccInput): FormData {
    return tccParaFormData(dados);
  }
}

/**
 * Regras do multipart esperadas pelo DRF:
 * - números viram string;
 * - `null` vira string vazia (FK/choice opcional → null no backend);
 * - `arquivo` só é enviado quando há um File novo; omitido, o PDF atual é mantido.
 */
export function tccParaFormData(dados: TccInput): FormData {
  const fd = new FormData();
  for (const [campo, valor] of Object.entries(dados)) {
    if (campo === 'arquivo') continue;
    if (valor === undefined) continue;
    fd.append(campo, valor === null ? '' : String(valor));
  }
  if (dados.arquivo instanceof File) {
    fd.append('arquivo', dados.arquivo, dados.arquivo.name);
  }
  return fd;
}
