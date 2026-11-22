import { HttpTestingController } from '@angular/common/http/testing';

/** Dados mínimos para o LookupService, compartilhados pelos testes das telas */
export const LOOKUP_FAKE: Record<string, unknown[]> = {
  '/api/unidades-academicas/': [{ id: 1, nome: 'Instituto de Ciências Exatas', sigla: 'ICET' }],
  '/api/departamentos/': [{ id: 10, nome: 'Ciência da Computação', sigla: 'DCC', unidade_academica: 1 }],
  '/api/cursos/': [{ id: 20, nome: 'Sistemas de Informação', sigla: 'BSI', codigo: 'G014' }],
  '/api/alunos/': [
    { id: 30, nome: 'Ana Souza', matricula: '20231000', curso: 20 },
    { id: 31, nome: 'Bruno Lima', matricula: '20231001', curso: 99 },
  ],
  '/api/professores/': [
    { id: 40, nome: 'Prof. Ricardo', departamento: 10 },
    { id: 41, nome: 'Prof. Helena', departamento: 99 },
  ],
};

/**
 * Responde todas as requisições pendentes. `respostas` é indexado pela URL
 * COMPLETA (com query string); o que não estiver lá cai no LOOKUP_FAKE.
 * Devolve as URLs atendidas, para o teste conferir o que foi pedido.
 */
export function responderPendentes(
  http: HttpTestingController,
  respostas: Record<string, unknown> = {},
): string[] {
  const atendidas: string[] = [];
  for (const req of http.match(() => true)) {
    const url = req.request.urlWithParams;
    atendidas.push(url);
    const corpo = url in respostas ? respostas[url] : LOOKUP_FAKE[url];
    if (corpo instanceof Error) req.flush(null, { status: 500, statusText: corpo.message });
    else if (corpo === undefined) throw new Error(`Requisição inesperada: ${url}`);
    else req.flush(corpo);
  }
  return atendidas;
}
