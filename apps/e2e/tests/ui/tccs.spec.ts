import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { STATUS_OPCOES } from '../../../web/src/app/core/models';
import { getJson, novoTccPayload } from '../api/helpers';
import { tabela } from './helpers';

const chip = (page: import('@playwright/test').Page, valor: string) => page.getByTestId(`filtro-${valor || 'todos'}`);

test.describe('listagem de TCCs', () => {
  test('lista todos, com nomes resolvidos e contagem por status nos chips', async ({ page, request }) => {
    const tccs = await getJson<any[]>(request, '/api/tccs/');
    const alunos = await getJson<any[]>(request, '/api/alunos/');
    const professores = await getJson<any[]>(request, '/api/professores/');

    await page.goto('/tccs');
    const t = tabela(page);
    await t.esperarCarregar(tccs.length);

    await expect(chip(page, '')).toHaveText(`Todos (${tccs.length})`);
    for (const o of STATUS_OPCOES) {
      const qtd = tccs.filter((x) => x.status === o.valor).length;
      await expect(chip(page, o.valor)).toHaveText(`${o.rotulo} (${qtd})`);
    }

    // Primeira linha confere com a API
    const primeiro = tccs[0];
    const aluno = alunos.find((a) => a.id === primeiro.aluno);
    const orientador = professores.find((p) => p.id === primeiro.orientador);
    const linha = t.linha(primeiro.titulo).first();
    await expect(linha).toContainText(aluno.nome);
    await expect(linha).toContainText(aluno.matricula);
    await expect(linha).toContainText(orientador.nome);
    await expect(linha).toContainText(primeiro.status_display);
    await expect(linha.getByTestId('sem-pdf')).toBeVisible(); // load.py não gera PDFs
  });

  test('filtro por status é feito no front, sem nova requisição', async ({ page, request }) => {
    const tccs = await getJson<any[]>(request, '/api/tccs/');
    const aprovados = tccs.filter((x) => x.status === '2').length;

    await page.goto('/tccs');
    const t = tabela(page);
    await t.esperarCarregar(tccs.length);

    let requisicoes = 0;
    page.on('request', (r) => r.url().includes('/api/tccs/') && requisicoes++);

    await chip(page, '2').click();
    await t.esperarCarregar(aprovados);
    await t.coluna(4).first().waitFor();
    for (const status of await t.coluna(4).allTextContents()) expect(status).toContain('Aprovado');
    expect(requisicoes).toBe(0);

    await chip(page, '').click();
    await t.esperarCarregar(tccs.length);
  });

  test('busca no servidor e combina com o filtro de status', async ({ page, request }) => {
    const termo = 'sistema';
    const achados = await getJson<any[]>(request, `/api/tccs/?search=${termo}`);
    expect(achados.length).toBeGreaterThan(1);

    await page.goto('/tccs');
    const t = tabela(page);
    await t.esperarCarregar(100);

    const resposta = page.waitForResponse((r) => new URL(r.url()).searchParams.get('search') === termo);
    await t.busca.fill(termo);
    await resposta;
    await t.esperarCarregar(achados.length);
    await expect(chip(page, '')).toHaveText(`Todos (${achados.length})`);

    const status = achados[0].status;
    await chip(page, status).click();
    await t.esperarCarregar(achados.filter((x) => x.status === status).length);
  });
});

test.describe('TCC com PDF', () => {
  const titulo = `TCC com PDF ${Date.now()}`;
  let tcc: any;

  test.beforeAll(async ({ request }) => {
    const resp = await request.post('/api/tccs/', {
      multipart: {
        ...(await novoTccPayload(request, titulo)),
        arquivo: {
          name: 'monografia.pdf',
          mimeType: 'application/pdf',
          buffer: readFileSync(new URL('../../fixtures/tcc-exemplo.pdf', import.meta.url)),
        },
      },
    });
    expect(resp.status()).toBe(201);
    tcc = await resp.json();
  });

  test.afterAll(async ({ request }) => {
    if (tcc) await request.delete(`/api/tccs/${tcc.id}/`);
  });

  test('a listagem mostra o link e o PDF abre', async ({ page, context }) => {
    await page.goto('/tccs');
    const t = tabela(page);
    await t.busca.fill(titulo);
    await t.esperarCarregar(1);

    const link = t.linha(titulo).getByRole('link', { name: `Abrir PDF de ${titulo}` });
    await expect(link).toHaveAttribute('href', tcc.arquivo);
    await expect(link).toHaveAttribute('target', '_blank');

    // O arquivo é servido pelo proxy do front
    const pdf = await page.request.get(tcc.arquivo);
    expect(pdf.status()).toBe(200);
    expect(pdf.headers()['content-type']).toContain('application/pdf');

    // Clicar abre uma nova aba que pede o PDF. (O Chromium headless baixa o PDF em vez
    // de exibi-lo, então conferimos a requisição da nova aba, não a URL final.)
    const [aba, pedido] = await Promise.all([
      context.waitForEvent('page'),
      context.waitForEvent('request', (r) => r.url() === tcc.arquivo),
      link.click(),
    ]);
    expect(pedido.frame().page()).toBe(aba);
    await aba.close();
  });
});
