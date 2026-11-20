import { expect, test } from '@playwright/test';
import { getJson } from '../api/helpers';
import { tabela } from './helpers';

test.describe('Unidades Acadêmicas', () => {
  test('lista todas, busca sem acento e conta departamentos', async ({ page, request }) => {
    const unidades = await getJson<any[]>(request, '/api/unidades-academicas/');
    const departamentos = await getJson<any[]>(request, '/api/departamentos/');
    const icet = unidades.find((u) => u.sigla === 'ICET');
    const deptosIcet = departamentos.filter((d) => d.unidade_academica === icet.id).length;

    await page.goto('/unidades-academicas');
    const t = tabela(page);
    await t.esperarCarregar(unidades.length);

    await t.busca.fill('ciencias exatas'); // nome real: "Ciências Exatas"
    await expect(t.linhas).toHaveCount(1);
    await expect(t.linhas.first().locator('td')).toHaveText(['ICET', icet.nome, String(deptosIcet)]);
  });
});

test.describe('Departamentos', () => {
  test('mostra a unidade de cada departamento e conta professores', async ({ page, request }) => {
    const departamentos = await getJson<any[]>(request, '/api/departamentos/');
    const professores = await getJson<any[]>(request, '/api/professores/');
    const unidades = await getJson<any[]>(request, '/api/unidades-academicas/');

    await page.goto('/departamentos');
    const t = tabela(page);
    await t.esperarCarregar(departamentos.length);

    for (const d of departamentos) {
      const u = unidades.find((x) => x.id === d.unidade_academica);
      const qtd = professores.filter((p) => p.departamento === d.id).length;
      await expect(t.linha(d.sigla).locator('td')).toHaveText([d.sigla, d.nome, `${u.sigla} · ${u.nome}`, String(qtd)]);
    }
  });

  test('a busca também encontra pelo nome da unidade', async ({ page, request }) => {
    const departamentos = await getJson<any[]>(request, '/api/departamentos/');
    const icet = (await getJson<any[]>(request, '/api/unidades-academicas/')).find((u) => u.sigla === 'ICET');

    await page.goto('/departamentos');
    const t = tabela(page);
    await t.esperarCarregar(departamentos.length);
    await t.busca.fill('ICET');
    await t.esperarCarregar(departamentos.filter((d) => d.unidade_academica === icet.id).length);
  });
});

test.describe('Cursos', () => {
  test('conta alunos, ordena e mostra mensagem de busca vazia', async ({ page, request }) => {
    const cursos = await getJson<any[]>(request, '/api/cursos/');
    const alunos = await getJson<any[]>(request, '/api/alunos/');
    const qtd = (c: any) => alunos.filter((a) => a.curso === c.id).length;

    await page.goto('/cursos');
    const t = tabela(page);
    await t.esperarCarregar(cursos.length);

    await t.ordenarPor('Alunos');
    const crescente = [...cursos].map(qtd).sort((a, b) => a - b).map(String);
    await expect(t.coluna(3)).toHaveText(crescente);

    await t.ordenarPor('Nome');
    const nomes = cursos.map((c) => c.nome).sort((a, b) => a.localeCompare(b, 'pt-BR'));
    await expect(t.coluna(2)).toHaveText(nomes);

    await t.busca.fill('computacao');
    await expect(t.coluna(2)).toHaveText(['Ciência da Computação']);

    await t.busca.fill('medicina');
    await expect(t.linhas).toHaveCount(0);
    await expect(t.vazio).toHaveText('Nenhum registro encontrado para "medicina".');
  });

  test('erro na API mostra aviso e "Tentar novamente" recupera', async ({ page }) => {
    let falhar = true;
    await page.route('**/api/cursos/', (route) => (falhar ? route.fulfill({ status: 500 }) : route.continue()));

    await page.goto('/cursos');
    const t = tabela(page);
    await expect(t.erro).toContainText('Não foi possível carregar os dados.');

    falhar = false;
    await t.erro.getByRole('button', { name: 'Tentar novamente' }).click();
    await t.esperarCarregar(4);
  });
});
