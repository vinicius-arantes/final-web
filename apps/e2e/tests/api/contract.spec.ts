import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { getJson, novoTccPayload, STATUS } from './helpers';

/**
 * Contrato da API consumida pelo front. Todas as chamadas passam pelo proxy do Angular.
 * Banco recém-populado pelo load.py: contagens fixas, relacionamentos aleatórios.
 */

const id = expect.any(Number);
const str = expect.any(String);
const fk = id;

/** Campo que pode ser null; o resto da forma é validado com toEqual */
function expectNullOr(valor: unknown, tipo: 'number' | 'string', padrao?: RegExp) {
  if (valor === null) return;
  expect(typeof valor).toBe(tipo);
  if (padrao) expect(valor).toMatch(padrao);
}

const recursos = [
  { url: '/api/unidades-academicas/', total: 9, forma: { id, nome: str, sigla: str } },
  { url: '/api/departamentos/', total: 7, forma: { id, nome: str, sigla: str, unidade_academica: fk } },
  { url: '/api/cursos/', total: 4, forma: { id, nome: str, sigla: str, codigo: str } },
  { url: '/api/alunos/', total: 100, forma: { id, nome: str, matricula: str, curso: fk } },
  { url: '/api/professores/', total: 20, forma: { id, nome: str, departamento: fk } },
] as const;

test.describe('listagens', () => {
  for (const { url, total, forma } of recursos) {
    test(`${url} devolve array sem paginação com o formato esperado`, async ({ request }) => {
      const lista = await getJson<any[]>(request, url);
      expect(Array.isArray(lista)).toBe(true);
      expect(lista).toHaveLength(total);
      for (const item of lista) expect(item).toEqual(forma);
    });
  }

  test('/api/tccs/ devolve TCCs com IDs nas FKs e campos *_display', async ({ request }) => {
    const tccs = await getJson<any[]>(request, '/api/tccs/');
    expect(tccs).toHaveLength(100);
    for (const tcc of tccs) {
      const { semestre_letivo_defesa, coorientador, arquivo, ...resto } = tcc;
      expect(resto).toEqual({
        id,
        titulo: str,
        resumo: str,
        palavras_chave: str,
        tipo: expect.stringMatching(/^(MONOGRAFIA|RELATORIO_ESTAGIO|RELATORIO_TECNICO|ARTIGO)$/),
        tipo_display: str,
        idioma: expect.stringMatching(/^(PT|EN)$/),
        idioma_display: str,
        status: expect.stringMatching(/^[0-3]$/),
        status_display: str,
        aluno: fk,
        orientador: fk,
        presidente: fk,
        primeiro_membro: fk,
        segundo_membro: fk,
      });
      expectNullOr(semestre_letivo_defesa, 'string', /^(\d{4}\/[12])?$/);
      expectNullOr(coorientador, 'number');
      expectNullOr(arquivo, 'string');
    }
  });
});

test.describe('busca no servidor', () => {
  test('alunos por matrícula', async ({ request }) => {
    const [primeiro] = await getJson<any[]>(request, '/api/alunos/');
    const achados = await getJson<any[]>(request, `/api/alunos/?search=${primeiro.matricula}`);
    expect(achados.map((a) => a.id)).toContain(primeiro.id);
  });

  test('professores por nome', async ({ request }) => {
    const [primeiro] = await getJson<any[]>(request, '/api/professores/');
    const achados = await getJson<any[]>(request, `/api/professores/?search=${encodeURIComponent(primeiro.nome)}`);
    expect(achados.map((p) => p.id)).toContain(primeiro.id);
  });

  test('TCCs por título', async ({ request }) => {
    const [primeiro] = await getJson<any[]>(request, '/api/tccs/');
    const achados = await getJson<any[]>(request, `/api/tccs/?search=${encodeURIComponent(primeiro.titulo)}`);
    expect(achados.map((t) => t.id)).toContain(primeiro.id);
  });
});

test.describe('ciclo de vida de um TCC', () => {
  test.describe.configure({ mode: 'serial' });

  let tccId: number;
  let arquivoUrl: string;

  test('cria com upload de PDF (multipart)', async ({ request }) => {
    const payload = await novoTccPayload(request, 'TCC criado pelo contrato E2E');
    const resp = await request.post('/api/tccs/', {
      multipart: {
        ...payload,
        arquivo: {
          name: 'tcc-exemplo.pdf',
          mimeType: 'application/pdf',
          buffer: readFileSync(new URL('../../fixtures/tcc-exemplo.pdf', import.meta.url)),
        },
      },
    });
    expect(resp.status(), await resp.text()).toBe(201);

    const tcc = await resp.json();
    expect(tcc.status).toBe(STATUS.EM_ELABORACAO);
    expect(tcc.coorientador).toBeNull();
    expect(tcc.arquivo).toMatch(/\/media\/tccs\/tcc-exemplo.*\.pdf$/);
    tccId = tcc.id;
    arquivoUrl = tcc.arquivo;
  });

  test('o PDF enviado é baixável pelo proxy do front', async ({ request, baseURL }) => {
    // O DRF gera a URL com o host da requisição, então ela já aponta para o front
    expect(arquivoUrl.startsWith(baseURL!)).toBe(true);
    const resp = await request.get(arquivoUrl);
    expect(resp.status()).toBe(200);
    expect(resp.headers()['content-type']).toContain('application/pdf');
    expect((await resp.body()).subarray(0, 5).toString()).toBe('%PDF-');
  });

  test('altera o status via PATCH JSON', async ({ request }) => {
    const resp = await request.patch(`/api/tccs/${tccId}/`, { data: { status: STATUS.APROVADO } });
    expect(resp.status()).toBe(200);
    expect((await resp.json()).status_display).toBe('Aprovado');
    expect((await getJson(request, `/api/tccs/${tccId}/`)).status).toBe(STATUS.APROVADO);
  });

  test('multipart: string vazia vira null na FK, mas continua vazia no choice', async ({ request }) => {
    // Comportamento do DRF que o front (tccParaFormData) precisa respeitar
    const resp = await request.patch(`/api/tccs/${tccId}/`, {
      multipart: { coorientador: '', semestre_letivo_defesa: '' },
    });
    expect(resp.status(), await resp.text()).toBe(200);
    const tcc = await resp.json();
    expect(tcc.coorientador).toBeNull();
    expect(tcc.semestre_letivo_defesa).toBe('');
    expect(tcc.arquivo, 'PATCH sem arquivo mantém o PDF').toBe(arquivoUrl);
  });

  test('rejeita status inválido', async ({ request }) => {
    const resp = await request.patch(`/api/tccs/${tccId}/`, { data: { status: '9' } });
    expect(resp.status()).toBe(400);
    expect(await resp.json()).toHaveProperty('status');
  });

  test('exclui', async ({ request }) => {
    expect((await request.delete(`/api/tccs/${tccId}/`)).status()).toBe(204);
    expect((await request.get(`/api/tccs/${tccId}/`)).status()).toBe(404);
  });
});

test.describe('estatísticas', () => {
  test('formato e consistência com a listagem', async ({ request }) => {
    const stats = await getJson(request, '/api/tccs/estatisticas/');
    const tccs = await getJson<any[]>(request, '/api/tccs/');

    expect(Object.keys(stats).sort()).toEqual(
      [
        'total_geral', 'por_status', 'por_tipo', 'por_idioma', 'por_semestre', 'por_orientador',
        'por_coorientador', 'por_curso', 'por_departamento', 'por_unidade_academica',
      ].sort(),
    );
    expect(stats.total_geral).toBe(tccs.length);

    const soma = (o: Record<string, number>) => Object.values(o).reduce((a, b) => a + b, 0);
    for (const chave of ['por_status', 'por_tipo', 'por_idioma', 'por_orientador', 'por_curso']) {
      expect(soma(stats[chave]), chave).toBe(tccs.length);
    }

    const aprovados = tccs.filter((t) => t.status === STATUS.APROVADO).length;
    expect(stats.por_status['Aprovado'] ?? 0).toBe(aprovados);
  });
});
