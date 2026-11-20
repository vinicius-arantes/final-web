import { expect, Locator, Page } from '@playwright/test';

/** Atalhos para o componente <app-tabela> */
export function tabela(page: Page) {
  const raiz = page.locator('app-tabela');
  const linhas = raiz.locator('tbody tr.mat-mdc-row:not(:has([data-testid="vazio"]))');
  return {
    raiz,
    linhas,
    busca: raiz.getByTestId('busca'),
    contagem: raiz.getByTestId('contagem'),
    vazio: raiz.getByTestId('vazio'),
    erro: raiz.getByTestId('erro'),
    /** Linha que contém o texto */
    linha: (texto: string | RegExp): Locator => linhas.filter({ hasText: texto }),
    /** Textos de uma coluna (índice 0-based) nas linhas visíveis */
    coluna: (i: number) => linhas.locator(`td:nth-child(${i + 1})`),
    ordenarPor: (titulo: string) => raiz.getByRole('columnheader', { name: titulo }).click(),
    async esperarCarregar(total: number) {
      await expect(raiz.getByTestId('contagem')).toHaveText(`${total} ${total === 1 ? 'registro' : 'registros'}`);
    },
  };
}
