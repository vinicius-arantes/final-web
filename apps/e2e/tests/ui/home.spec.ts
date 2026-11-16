import { expect, test } from '@playwright/test';

test('home mostra a API conectada e os endpoints', async ({ page }) => {
  await page.goto('/');

  await expect(page).toHaveTitle('Gestão de TCCs');
  await expect(page.getByRole('banner')).toContainText('Gestão de TCCs');
  await expect(page.getByTestId('api-status')).toContainText('API conectada');
  await expect(page.getByTestId('api-endpoints').getByRole('listitem')).toHaveText([
    'unidades-academicas',
    'departamentos',
    'cursos',
    'alunos',
    'professores',
    'tccs',
  ]);
});

test('home mostra erro quando a API falha', async ({ page }) => {
  await page.route('**/api/', (route) => route.fulfill({ status: 502 }));
  await page.goto('/');
  await expect(page.getByTestId('api-status')).toContainText('API indisponível');
});
