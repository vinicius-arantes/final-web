import { expect, test } from '@playwright/test';
import { getJson } from '../api/helpers';
import { tabela } from './helpers';

/** Espera o GET de busca que a tela faz à API (prova que a busca é no servidor) */
const buscaNoServidor = (page: import('@playwright/test').Page, recurso: string, termo: string) =>
  page.waitForResponse((r) => {
    const url = new URL(r.url());
    return url.pathname === `/api/${recurso}/` && url.searchParams.get('search') === termo && r.ok();
  });

test.describe('Alunos', () => {
  test('lista os 100 alunos com o curso de cada um', async ({ page, request }) => {
    const alunos = await getJson<any[]>(request, '/api/alunos/');
    const cursos = await getJson<any[]>(request, '/api/cursos/');

    await page.goto('/alunos');
    const t = tabela(page);
    await t.esperarCarregar(alunos.length);
    await expect(t.linhas).toHaveCount(10); // paginado

    for (const a of alunos.slice(0, 10)) {
      const c = cursos.find((x) => x.id === a.curso);
      await expect(t.linha(a.matricula).locator('td')).toHaveText([a.matricula, a.nome, `${c.sigla} · ${c.nome}`]);
    }
  });

  test('busca por matrícula no servidor', async ({ page, request }) => {
    const alunos = await getJson<any[]>(request, '/api/alunos/');
    const alvo = alunos[42];

    await page.goto('/alunos');
    const t = tabela(page);
    await t.esperarCarregar(alunos.length);

    const resposta = buscaNoServidor(page, 'alunos', alvo.matricula);
    await t.busca.fill(alvo.matricula);
    await resposta;

    await t.esperarCarregar(1);
    await expect(t.coluna(1)).toHaveText([alvo.nome]);
  });

  test('busca por parte do nome devolve o mesmo que a API', async ({ page, request }) => {
    const termo = 'silva';
    const esperado = await getJson<any[]>(request, `/api/alunos/?search=${termo}`);
    expect(esperado.length).toBeGreaterThan(0);

    await page.goto('/alunos');
    const t = tabela(page);
    await t.esperarCarregar(100);

    await t.busca.fill(termo);
    await t.esperarCarregar(esperado.length);
  });

  test('busca sem resultado e limpar a busca volta à lista completa', async ({ page }) => {
    await page.goto('/alunos');
    const t = tabela(page);
    await t.esperarCarregar(100);

    await t.busca.fill('xyz-inexistente');
    await expect(t.vazio).toHaveText('Nenhum registro encontrado para "xyz-inexistente".');

    await page.getByRole('button', { name: 'Limpar busca' }).click();
    await t.esperarCarregar(100);
  });

  test('digitar rápido gera uma única busca (debounce)', async ({ page }) => {
    await page.goto('/alunos');
    const t = tabela(page);
    await t.esperarCarregar(100);

    const buscas: string[] = [];
    page.on('request', (r) => {
      const termo = new URL(r.url()).searchParams.get('search');
      if (termo !== null) buscas.push(termo);
    });

    const resposta = buscaNoServidor(page, 'alunos', '2023');
    await t.busca.pressSequentially('2023', { delay: 50 });
    await resposta;
    await page.waitForTimeout(400);
    expect(buscas).toEqual(['2023']);
  });
});

test.describe('Professores', () => {
  test('lista com departamento e unidade, e busca por nome no servidor', async ({ page, request }) => {
    const professores = await getJson<any[]>(request, '/api/professores/');
    const departamentos = await getJson<any[]>(request, '/api/departamentos/');
    const unidades = await getJson<any[]>(request, '/api/unidades-academicas/');

    await page.goto('/professores');
    const t = tabela(page);
    await t.esperarCarregar(professores.length);

    const alvo = professores[3];
    const d = departamentos.find((x) => x.id === alvo.departamento);
    const u = unidades.find((x) => x.id === d.unidade_academica);

    const sobrenome = alvo.nome.split(' ').at(-1);
    const esperado = await getJson<any[]>(request, `/api/professores/?search=${encodeURIComponent(sobrenome)}`);

    const resposta = buscaNoServidor(page, 'professores', sobrenome);
    await t.busca.fill(sobrenome);
    await resposta;

    await t.esperarCarregar(esperado.length);
    await expect(t.linha(alvo.nome).locator('td')).toHaveText([alvo.nome, `${d.sigla} · ${d.nome}`, u.sigla]);
  });
});
