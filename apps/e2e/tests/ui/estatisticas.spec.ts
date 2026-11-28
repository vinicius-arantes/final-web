import { APIRequestContext, expect, Locator, Page, test } from '@playwright/test';
import { getJson, novoTccPayload, STATUS } from '../api/helpers';

const TITULO = 'Estatísticas E2E';

const indicador = (page: Page, id: string) => page.getByTestId(`indicador-${id}`).getByTestId('valor');
const cartao = (page: Page, nome: string) => page.getByRole('region', { name: nome, exact: true });

/** Troca o cartão para a tabela e devolve `{ categoria: quantidade }` */
async function lerTabela(grafico: Locator): Promise<Record<string, number>> {
  await grafico.getByRole('radio', { name: 'Tabela' }).click();
  const linhas = grafico.getByTestId('tabela-grafico').locator('tbody tr');
  await expect(linhas.first()).toBeVisible();
  const resultado: Record<string, number> = {};
  for (const linha of await linhas.all()) {
    const rotulo = (await linha.locator('th').textContent())!.trim();
    const valor = (await linha.locator('td').first().textContent())!.trim();
    resultado[rotulo] = Number(valor.replace(/\./g, ''));
  }
  return resultado;
}

async function abrir(page: Page) {
  const resposta = page.waitForResponse((r) => r.url().endsWith('/api/tccs/estatisticas/'));
  await page.goto('/estatisticas');
  await resposta;
  await expect(indicador(page, 'total')).toBeVisible();
}

async function excluirTccsDeTeste(request: APIRequestContext) {
  const tccs = await getJson<any[]>(request, `/api/tccs/?search=${encodeURIComponent(TITULO)}`);
  for (const t of tccs) await request.delete(`/api/tccs/${t.id}/`);
}

test.describe('estatísticas', () => {
  test.afterAll(async ({ request }) => excluirTccsDeTeste(request));

  test('indicadores batem com a API e com a contagem real de TCCs', async ({ page, request }) => {
    await abrir(page);
    const est = await getJson(request, '/api/tccs/estatisticas/');
    const tccs = await getJson<any[]>(request, '/api/tccs/');

    expect(est.total_geral).toBe(tccs.length);
    await expect(indicador(page, 'total')).toHaveText(String(tccs.length));

    const qtd = (s: string) => tccs.filter((t) => t.status === s).length;
    await expect(indicador(page, 'andamento')).toHaveText(String(qtd(STATUS.EM_ELABORACAO) + qtd(STATUS.ENVIADO)));
    await expect(indicador(page, 'aprovados')).toHaveText(String(qtd(STATUS.APROVADO)));
    const avaliados = qtd(STATUS.APROVADO) + qtd(STATUS.REPROVADO);
    await expect(indicador(page, 'taxa')).toHaveText(`${Math.round((qtd(STATUS.APROVADO) / avaliados) * 100)}%`);
  });

  test('tabelas dos gráficos mostram exatamente os agrupamentos da API', async ({ page, request }) => {
    await abrir(page);
    const est = await getJson(request, '/api/tccs/estatisticas/');

    const casos: [string, Record<string, number>][] = [
      ['Por status', est.por_status],
      ['Por tipo', est.por_tipo],
      ['Por idioma', est.por_idioma],
      ['Por semestre de defesa', est.por_semestre],
      ['Por curso do aluno', est.por_curso],
      ['Por unidade acadêmica', est.por_unidade_academica],
      ['Por departamento', est.por_departamento],
      ['Orientadores', est.por_orientador],
      ['Coorientadores', est.por_coorientador],
    ];
    for (const [nome, esperado] of casos) {
      const naTela = await lerTabela(cartao(page, nome));
      // A tela completa categorias fechadas com zero; fora isso, tem que ser igual à API
      const semZeros = Object.fromEntries(Object.entries(naTela).filter(([, v]) => v > 0));
      expect(semZeros, nome).toEqual(esperado);
    }
  });

  test('gráficos são desenhados no canvas, com descrição acessível', async ({ page }) => {
    await abrir(page);
    const canvas = cartao(page, 'Por status').getByRole('img');
    await expect(canvas).toHaveAccessibleName(/^Por status\. Em Elaboração: \d+; Enviado: \d+; Aprovado: \d+; Reprovado: \d+\.$/);
    const caixa = await canvas.boundingBox();
    expect(caixa!.width).toBeGreaterThan(200);
    expect(caixa!.height).toBeGreaterThan(80);

    // Orientadores: só os 10 primeiros no gráfico, todos na tabela
    await expect(cartao(page, 'Orientadores').getByTestId('nota-ocultos')).toContainText('Mostrando os 10 primeiros de');
  });

  test('cadastrar um TCC e clicar em "Atualizar" incrementa os números', async ({ page, request }) => {
    await abrir(page);
    const antes = await getJson(request, '/api/tccs/estatisticas/');
    await expect(indicador(page, 'total')).toHaveText(String(antes.total_geral));

    const criado = await request.post('/api/tccs/', { multipart: await novoTccPayload(request, TITULO) });
    expect(criado.status()).toBe(201);

    const resposta = page.waitForResponse((r) => r.url().endsWith('/api/tccs/estatisticas/'));
    await page.getByTestId('atualizar').click();
    await resposta;

    await expect(indicador(page, 'total')).toHaveText(String(antes.total_geral + 1));
    await expect(indicador(page, 'andamento')).toHaveText(
      String(antes.por_status['Em Elaboração'] + antes.por_status['Enviado'] + 1),
    );
    const status = await lerTabela(cartao(page, 'Por status'));
    expect(status['Em Elaboração']).toBe(antes.por_status['Em Elaboração'] + 1);
    const tipo = await lerTabela(cartao(page, 'Por tipo'));
    expect(tipo['Artigo']).toBe(antes.por_tipo['Artigo'] + 1);
  });

  test('alterar o status de um TCC reflete nas estatísticas', async ({ page, request }) => {
    const criado = await (await request.post('/api/tccs/', { multipart: await novoTccPayload(request, TITULO) })).json();
    await abrir(page);
    const antes = await lerTabela(cartao(page, 'Por status'));

    await request.patch(`/api/tccs/${criado.id}/`, { data: { status: STATUS.APROVADO } });
    await page.getByTestId('atualizar').click();

    const tabela = cartao(page, 'Por status').getByTestId('tabela-grafico');
    await expect(tabela.getByRole('row', { name: /^Aprovado/ })).toContainText(String(antes['Aprovado'] + 1));
    await expect(tabela.getByRole('row', { name: /^Em Elaboração/ })).toContainText(String(antes['Em Elaboração'] - 1));
  });

  test('falha da API mostra erro e "Tentar novamente" recupera', async ({ page }) => {
    let falhar = true;
    await page.route('**/api/tccs/estatisticas/', (rota) =>
      falhar ? rota.fulfill({ status: 500, body: 'erro' }) : rota.fallback(),
    );
    await page.goto('/estatisticas');
    await expect(page.getByTestId('erro')).toContainText('Não foi possível carregar as estatísticas');

    falhar = false;
    await page.getByRole('button', { name: 'Tentar novamente' }).click();
    await expect(page.getByTestId('erro')).toBeHidden();
    await expect(indicador(page, 'total')).toHaveText(/^\d+$/);
  });

  test('menu lateral leva à página', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('navigation').getByRole('link', { name: 'Estatísticas' }).click();
    await expect(page).toHaveURL(/\/estatisticas$/);
    await expect(page).toHaveTitle('Estatísticas · Gestão de TCCs');
    await expect(page.getByRole('heading', { level: 1, name: 'Estatísticas' })).toBeVisible();
  });
});
