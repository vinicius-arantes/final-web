import { expect, Page, test } from '@playwright/test';
import { getJson } from '../api/helpers';
import { tabela } from './helpers';

/** Um TCC com título único e status Em Elaboração, para isolar a linha pela busca */
async function tccDeTeste(request: import('@playwright/test').APIRequestContext, indice: number) {
  const tccs = await getJson<any[]>(request, '/api/tccs/');
  const unicos = tccs.filter((t) => t.status === '0' && tccs.filter((x) => x.titulo === t.titulo).length === 1);
  return unicos[indice];
}

async function abrirLinha(page: Page, titulo: string) {
  await page.goto('/tccs');
  const t = tabela(page);
  await expect(t.linhas.first()).toBeVisible(); // lista inicial carregada
  const resposta = page.waitForResponse((r) => new URL(r.url()).searchParams.get('search') === titulo);
  await t.busca.fill(titulo);
  await resposta;
  const linha = t.linha(titulo);
  await expect(linha).toHaveCount(1);
  return linha;
}

const badge = (linha: import('@playwright/test').Locator) => linha.getByTestId('botao-status').locator('app-status-badge');
const snackBar = (page: Page) => page.locator('mat-snack-bar-container');
const patchDe = (page: Page, id: number) =>
  page.waitForResponse((r) => r.url().endsWith(`/api/tccs/${id}/`) && r.request().method() === 'PATCH');

test.describe('alteração de status', () => {
  let original: { id: number; status: string } | undefined;

  test.afterEach(async ({ request }) => {
    // Restaura o TCC usado, para não afetar outros testes
    if (original) await request.patch(`/api/tccs/${original.id}/`, { data: { status: original.status } });
    original = undefined;
  });

  test('pelo menu: muda na tela, salva na API e persiste após recarregar', async ({ page, request }) => {
    const tcc = await tccDeTeste(request, 0);
    original = tcc;
    const linha = await abrirLinha(page, tcc.titulo);
    await expect(badge(linha)).toHaveText(/Em Elaboração/);

    await linha.getByRole('button', { name: `Alterar status de ${tcc.titulo} (atual: Em Elaboração)` }).click();
    const menu = page.getByRole('menu');
    await expect(menu.getByRole('menuitemradio', { name: /Em Elaboração/ })).toBeDisabled();

    const patch = patchDe(page, tcc.id);
    await menu.getByRole('menuitemradio', { name: /Aprovado/ }).click();
    await expect(badge(linha)).toHaveText(/Aprovado/);
    expect((await patch).request().postDataJSON()).toEqual({ status: '2' });

    await expect(snackBar(page)).toContainText(`Status de "${tcc.titulo}" alterado para Aprovado.`);
    expect((await getJson(request, `/api/tccs/${tcc.id}/`)).status).toBe('2');

    const recarregada = await abrirLinha(page, tcc.titulo);
    await expect(badge(recarregada)).toHaveText(/Aprovado/);
  });

  test('"Desfazer" volta o status anterior na tela e na API', async ({ page, request }) => {
    const tcc = await tccDeTeste(request, 1);
    original = tcc;
    const linha = await abrirLinha(page, tcc.titulo);

    await linha.getByTestId('botao-status').click();
    const patch = patchDe(page, tcc.id);
    await page.getByRole('menuitemradio', { name: /Reprovado/ }).click();
    await patch;

    const desfazer = patchDe(page, tcc.id);
    await snackBar(page).getByRole('button', { name: 'Desfazer' }).click();
    expect((await desfazer).request().postDataJSON()).toEqual({ status: '0' });

    await expect(badge(linha)).toHaveText(/Em Elaboração/);
    expect((await getJson(request, `/api/tccs/${tcc.id}/`)).status).toBe('0');
  });

  test('se a API falhar, a tela volta ao status anterior e avisa', async ({ page, request }) => {
    const tcc = await tccDeTeste(request, 2);
    const linha = await abrirLinha(page, tcc.titulo);
    await page.route(`**/api/tccs/${tcc.id}/`, (route) =>
      route.request().method() === 'PATCH' ? route.fulfill({ status: 500 }) : route.continue(),
    );

    await linha.getByTestId('botao-status').click();
    await page.getByRole('menuitemradio', { name: /Enviado/ }).click();

    await expect(snackBar(page)).toContainText(`Não foi possível alterar o status de "${tcc.titulo}". Nada foi modificado.`);
    await expect(badge(linha)).toHaveText(/Em Elaboração/);
    expect((await getJson(request, `/api/tccs/${tcc.id}/`)).status).toBe('0');
  });

  test('funciona só com o teclado', async ({ page, request }) => {
    const tcc = await tccDeTeste(request, 3);
    original = tcc;
    const linha = await abrirLinha(page, tcc.titulo);

    await linha.getByTestId('botao-status').focus();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('menu')).toBeVisible();
    // Itens: [Em Elaboração (desabilitado), Enviado, Aprovado, Reprovado]
    await expect(page.getByRole('menuitemradio', { name: /Enviado/ })).toBeFocused();
    const patch = patchDe(page, tcc.id);
    await page.keyboard.press('Enter');

    expect((await patch).request().postDataJSON()).toEqual({ status: '1' });
    await expect(badge(linha)).toHaveText(/Enviado/);
  });
});
