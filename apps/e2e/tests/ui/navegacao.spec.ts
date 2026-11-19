import { expect, test } from '@playwright/test';
import { NAVEGACAO } from '../../../web/src/app/core/navegacao';

const menu = (page: import('@playwright/test').Page) => page.getByRole('navigation').getByRole('link');

test.describe('navegação (desktop)', () => {
  test('o menu lateral fica aberto e lista todas as telas', async ({ page }) => {
    await page.goto('/');
    await expect(menu(page)).toHaveText(NAVEGACAO.map((n) => new RegExp(n.rotulo)));
  });

  for (const item of NAVEGACAO.filter((n) => n.rota !== '/')) {
    test(`menu → ${item.rotulo}`, async ({ page }) => {
      await page.goto('/');
      await menu(page).filter({ hasText: item.rotulo }).click();

      await expect(page).toHaveURL(item.rota);
      await expect(page).toHaveTitle(`${item.rotulo} · Gestão de TCCs`);
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(item.rotulo);
      // Só o link da tela atual fica marcado
      await expect(page.locator('nav a[aria-current="page"]')).toHaveText(new RegExp(item.rotulo));
    });
  }

  test('acesso direto pela URL e rota desconhecida volta para o início', async ({ page }) => {
    await page.goto('/professores');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Professores');

    await page.goto('/nao-existe');
    await expect(page).toHaveURL('/');
    await expect(page.getByTestId('api-status')).toContainText('API conectada');
  });
});

test.describe('navegação (celular)', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('o menu vira gaveta: abre pelo botão e fecha ao navegar', async ({ page }) => {
    await page.goto('/');
    const abrir = page.getByRole('button', { name: 'Abrir menu' });
    const link = menu(page).filter({ hasText: 'Alunos' });

    await expect(abrir).toBeVisible();
    await expect(link).toBeHidden();

    await abrir.click();
    await link.click();

    await expect(page).toHaveURL('/alunos');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Alunos');
    await expect(link).toBeHidden();
  });
});
