import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Type } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { LOOKUP_FAKE, responderPendentes } from '../testing/http';
import { Alunos } from './alunos/alunos';
import { Professores } from './professores/professores';

const esperar = (ms: number) => new Promise((r) => setTimeout(r, ms));

function montar(componente: Type<unknown>) {
  TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
  const fixture: ComponentFixture<unknown> = TestBed.createComponent(componente);
  const http = TestBed.inject(HttpTestingController);
  const el = fixture.nativeElement as HTMLElement;

  return {
    fixture,
    http,
    /** Dispara as requisições pendentes, responde e espera renderizar */
    async responder(respostas: Record<string, unknown> = {}) {
      TestBed.tick();
      const urls = responderPendentes(http, respostas);
      await fixture.whenStable();
      return urls;
    },
    async digitar(texto: string) {
      const input = el.querySelector<HTMLInputElement>('[data-testid="busca"]')!;
      input.value = texto;
      input.dispatchEvent(new Event('input'));
      await esperar(350); // debounce da tabela
    },
    linhas: () =>
      Array.from(el.querySelectorAll('tr.mat-mdc-row:not(:has([data-testid="vazio"]))'), (tr) =>
        Array.from(tr.querySelectorAll('td'), (td) => td.textContent?.trim()),
      ),
    erro: () => el.querySelector('[data-testid="erro"]'),
  };
}

describe('Alunos', () => {
  it('lista os alunos com o curso resolvido', async () => {
    const t = montar(Alunos);
    const urls = await t.responder();

    // a tela e o LookupService pedem /api/alunos/ (sem busca)
    expect(urls.filter((u) => u === '/api/alunos/')).toHaveLength(2);
    expect(t.linhas()).toEqual([
      ['20231000', 'Ana Souza', 'BSI · Sistemas de Informação'],
      ['20231001', 'Bruno Lima', '—'],
    ]);
    t.http.verify();
  });

  it('busca no servidor com ?search= e mostra só o que a API devolveu', async () => {
    const t = montar(Alunos);
    await t.responder();

    await t.digitar('  2023100  ');
    const urls = await t.responder({ '/api/alunos/?search=2023100': [LOOKUP_FAKE['/api/alunos/'][1]] });

    expect(urls).toEqual(['/api/alunos/?search=2023100']); // termo sem espaços, uma única requisição
    expect(t.linhas().map((l) => l[1])).toEqual(['Bruno Lima']);

    await t.digitar('');
    expect(await t.responder()).toEqual(['/api/alunos/']); // limpar a busca lista tudo de novo
    t.http.verify();
  });

  it('erro na listagem mostra aviso e "Tentar novamente" refaz o GET', async () => {
    const t = montar(Alunos);
    await t.responder({ '/api/alunos/': new Error('falhou') });
    expect(t.erro()?.textContent).toContain('Não foi possível carregar');

    t.erro()!.querySelector('button')!.click();
    const urls = await t.responder();
    expect(urls).toContain('/api/alunos/');
    expect(t.erro()).toBeNull();
    expect(t.linhas()).toHaveLength(2);
  });
});

describe('Professores', () => {
  it('lista com departamento e unidade resolvidos', async () => {
    const t = montar(Professores);
    await t.responder();
    expect(t.linhas()).toEqual([
      ['Prof. Ricardo', 'DCC · Ciência da Computação', 'ICET'],
      ['Prof. Helena', '—', '—'],
    ]);
  });

  it('busca por nome no servidor', async () => {
    const t = montar(Professores);
    await t.responder();
    await t.digitar('helena');
    const urls = await t.responder({ '/api/professores/?search=helena': [LOOKUP_FAKE['/api/professores/'][1]] });
    expect(urls).toEqual(['/api/professores/?search=helena']);
    expect(t.linhas().map((l) => l[0])).toEqual(['Prof. Helena']);
  });
});
