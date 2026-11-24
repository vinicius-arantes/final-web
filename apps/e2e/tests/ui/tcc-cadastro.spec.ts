import { expect, Page, test } from '@playwright/test';
import { fileURLToPath } from 'node:url';
import { getJson } from '../api/helpers';
import { tabela } from './helpers';

const PDF = fileURLToPath(new URL('../../fixtures/tcc-exemplo.pdf', import.meta.url));

/**
 * Abre um mat-select pelo rótulo e escolhe a opção que começa com o texto.
 *
 * Clica no mat-form-field (como uma pessoa faz), não no centro do combobox:
 * com o campo vazio, rótulos longos ("Semestre de defesa") ficam sobre o centro
 * e interceptam o clique. Espera o painel abrir e fechar antes de seguir.
 */
async function escolher(page: Page, campo: string, opcao: string) {
  const painel = page.getByRole('listbox');
  const combobox = page.getByRole('combobox', { name: campo, exact: true });
  await page.locator('mat-form-field', { has: combobox }).click();
  await expect(painel).toBeVisible();
  await painel.getByRole('option', { name: new RegExp(`^${opcao}`) }).click();
  await expect(painel).toHaveCount(0);
  await expect(page.locator('.cdk-overlay-backdrop')).toHaveCount(0);
}

const erros = (page: Page) => page.locator('mat-error');

test.describe('cadastro de TCC', () => {
  const titulo = `Cadastro E2E ${Date.now()}`;

  test.afterAll(async ({ request }) => {
    for (const t of await getJson<any[]>(request, `/api/tccs/?search=${encodeURIComponent('Cadastro E2E')}`)) {
      await request.delete(`/api/tccs/${t.id}/`);
    }
  });

  test('fluxo completo pela interface, com upload do PDF', async ({ page, request }) => {
    const alunos = await getJson<any[]>(request, '/api/alunos/');
    const profs = (await getJson<any[]>(request, '/api/professores/')).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
    const aluno = alunos[7];
    const [orientador, coorientador, membro1, membro2] = profs;

    await page.goto('/tccs');
    await page.getByRole('link', { name: 'Novo TCC' }).click();
    await expect(page).toHaveURL('/tccs/novo');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Novo TCC');

    await page.getByLabel('Título').fill(titulo);
    await page.getByLabel('Resumo').fill('Resumo escrito pelo teste E2E.');
    await page.getByLabel('Palavras-chave').fill('e2e, angular, django');
    await escolher(page, 'Tipo', 'Relatório Técnico');
    await escolher(page, 'Idioma', 'Inglês');
    await escolher(page, 'Semestre de defesa', '2025/2');

    // Autocomplete: busca pela matrícula e escolhe na lista
    await page.getByRole('combobox', { name: 'Aluno' }).fill(aluno.matricula);
    await page.getByRole('option', { name: new RegExp(aluno.nome) }).click();
    await expect(page.getByRole('combobox', { name: 'Aluno' })).toHaveValue(`${aluno.nome} (${aluno.matricula})`);
    await expect(page.getByRole('listbox')).toHaveCount(0);

    await escolher(page, 'Orientador', orientador.nome);
    // O presidente é preenchido com o orientador automaticamente
    await expect(page.getByRole('combobox', { name: 'Presidente' })).toContainText(orientador.nome);
    await escolher(page, 'Coorientador (opcional)', coorientador.nome);
    await escolher(page, '1º membro', membro1.nome);
    await escolher(page, '2º membro', membro2.nome);

    await page.getByTestId('input-pdf').setInputFiles(PDF);
    await expect(page.getByTestId('pdf-selecionado')).toContainText('tcc-exemplo.pdf');

    const resposta = page.waitForResponse((r) => r.url().endsWith('/api/tccs/') && r.request().method() === 'POST');
    await page.getByRole('button', { name: 'Cadastrar TCC' }).click();
    expect((await resposta).status()).toBe(201);

    // Volta para a listagem com aviso de sucesso
    await expect(page).toHaveURL('/tccs');
    await expect(page.locator('mat-snack-bar-container')).toContainText(`TCC "${titulo}" cadastrado.`);

    // O novo TCC aparece na lista, com link para o PDF
    const t = tabela(page);
    await t.busca.fill(titulo);
    await t.esperarCarregar(1);
    const linha = t.linha(titulo);
    await expect(linha).toContainText(aluno.nome);
    await expect(linha).toContainText('Em Elaboração');
    await expect(linha).toContainText('2025/2');
    const href = await linha.getByRole('link', { name: `Abrir PDF de ${titulo}` }).getAttribute('href');
    const pdf = await page.request.get(href!);
    expect(pdf.headers()['content-type']).toContain('application/pdf');

    // E foi salvo exatamente como preenchido
    const [salvo] = await getJson<any[]>(request, `/api/tccs/?search=${encodeURIComponent(titulo)}`);
    expect(salvo).toMatchObject({
      titulo,
      tipo: 'RELATORIO_TECNICO',
      idioma: 'EN',
      semestre_letivo_defesa: '2025/2',
      status: '0',
      aluno: aluno.id,
      orientador: orientador.id,
      coorientador: coorientador.id,
      presidente: orientador.id,
      primeiro_membro: membro1.id,
      segundo_membro: membro2.id,
    });
  });

  test('validações: obrigatórios, arquivo que não é PDF e banca repetida', async ({ page, request }) => {
    const [p1, p2] = (await getJson<any[]>(request, '/api/professores/')).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
    let posts = 0;
    page.on('request', (r) => r.method() === 'POST' && posts++);

    await page.goto('/tccs/novo');
    await page.getByRole('button', { name: 'Cadastrar TCC' }).click();
    await expect(erros(page).filter({ hasText: 'Campo obrigatório.' })).toHaveCount(9);

    await page.getByTestId('input-pdf').setInputFiles({
      name: 'trabalho.docx',
      mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      buffer: Buffer.from('não é pdf'),
    });
    await expect(page.getByTestId('erro-pdf')).toHaveText('O arquivo precisa ser um PDF.');

    await escolher(page, 'Orientador', p1.nome);
    await escolher(page, '1º membro', p1.nome); // igual ao presidente (preenchido com o orientador)
    await expect(erros(page).filter({ hasText: 'Os membros da banca devem ser diferentes.' }).first()).toBeVisible();

    await escolher(page, 'Coorientador (opcional)', p1.nome);
    await expect(erros(page).filter({ hasText: 'O coorientador deve ser diferente do orientador.' })).toBeVisible();

    await escolher(page, 'Coorientador (opcional)', p2.nome);
    await expect(erros(page).filter({ hasText: 'O coorientador deve ser diferente do orientador.' })).toHaveCount(0);

    expect(posts).toBe(0);
  });

  test('cancelar volta para a listagem sem salvar', async ({ page, request }) => {
    const antes = (await getJson<any[]>(request, '/api/tccs/')).length;

    await page.goto('/tccs/novo');
    await page.getByLabel('Título').fill('Rascunho que não será salvo');
    await page.getByRole('link', { name: 'Cancelar' }).click();

    await expect(page).toHaveURL('/tccs');
    await tabela(page).esperarCarregar(antes);
    expect((await getJson<any[]>(request, '/api/tccs/')).length).toBe(antes);
  });
});
