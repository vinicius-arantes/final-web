import { APIRequestContext, expect } from '@playwright/test';

export const STATUS = { EM_ELABORACAO: '0', ENVIADO: '1', APROVADO: '2', REPROVADO: '3' } as const;

export async function getJson<T = any>(request: APIRequestContext, url: string): Promise<T> {
  const resp = await request.get(url);
  expect(resp.status(), `GET ${url}`).toBe(200);
  return resp.json();
}

/** Monta um payload válido de TCC usando IDs que existem no banco populado pelo load.py */
export async function novoTccPayload(request: APIRequestContext, titulo: string) {
  const [aluno] = await getJson(request, '/api/alunos/');
  const profs = await getJson<any[]>(request, '/api/professores/');
  return {
    titulo,
    resumo: 'Resumo gerado pelo teste E2E.',
    palavras_chave: 'e2e, playwright',
    tipo: 'ARTIGO',
    idioma: 'PT',
    aluno: String(aluno.id),
    orientador: String(profs[0].id),
    coorientador: '',
    presidente: String(profs[0].id),
    primeiro_membro: String(profs[1].id),
    segundo_membro: String(profs[2].id),
    semestre_letivo_defesa: '2026/1',
  };
}
