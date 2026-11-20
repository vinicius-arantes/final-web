import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Type } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Cursos } from './cursos/cursos';
import { Departamentos } from './departamentos/departamentos';
import { UnidadesAcademicas } from './unidades-academicas/unidades-academicas';

const dados: Record<string, unknown[]> = {
  '/api/unidades-academicas/': [
    { id: 1, nome: 'Instituto de Ciências Exatas', sigla: 'ICET' },
    { id: 2, nome: 'Instituto de Ciências Naturais', sigla: 'ICN' },
  ],
  '/api/departamentos/': [
    { id: 10, nome: 'Ciência da Computação', sigla: 'DCC', unidade_academica: 1 },
    { id: 11, nome: 'Estatística', sigla: 'DES', unidade_academica: 1 },
    { id: 12, nome: 'Órfão', sigla: 'DXX', unidade_academica: 99 },
  ],
  '/api/cursos/': [
    { id: 20, nome: 'Sistemas de Informação', sigla: 'BSI', codigo: 'G014' },
    { id: 21, nome: 'Física', sigla: 'FIS', codigo: 'G018' },
  ],
  '/api/alunos/': [
    { id: 30, nome: 'Ana', matricula: '1', curso: 20 },
    { id: 31, nome: 'Bia', matricula: '2', curso: 20 },
    { id: 32, nome: 'Caio', matricula: '3', curso: 21 },
  ],
  '/api/professores/': [
    { id: 40, nome: 'Prof. A', departamento: 10 },
    { id: 41, nome: 'Prof. B', departamento: 10 },
    { id: 42, nome: 'Prof. C', departamento: 11 },
  ],
};

async function renderizar(componente: Type<unknown>) {
  TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
  const fixture = TestBed.createComponent(componente);
  const http = TestBed.inject(HttpTestingController);
  // tick() dispara as requisições; whenStable() aqui travaria, pois espera elas terminarem
  TestBed.tick();
  for (const [url, corpo] of Object.entries(dados)) http.expectOne(url).flush(corpo);
  await fixture.whenStable();
  http.verify();

  const el = fixture.nativeElement as HTMLElement;
  return {
    titulo: el.querySelector('h1')?.textContent?.trim(),
    cabecalhos: Array.from(el.querySelectorAll('th'), (th) => th.textContent?.trim()),
    linhas: Array.from(el.querySelectorAll('tr.mat-mdc-row'), (tr) =>
      Array.from(tr.querySelectorAll('td'), (td) => td.textContent?.trim()),
    ),
  };
}

describe('telas da estrutura acadêmica', () => {
  it('Unidades Acadêmicas: conta os departamentos de cada unidade', async () => {
    const t = await renderizar(UnidadesAcademicas);
    expect(t.titulo).toBe('Unidades Acadêmicas');
    expect(t.cabecalhos).toEqual(['Sigla', 'Nome', 'Departamentos']);
    expect(t.linhas).toEqual([
      ['ICET', 'Instituto de Ciências Exatas', '2'],
      ['ICN', 'Instituto de Ciências Naturais', '0'],
    ]);
  });

  it('Departamentos: mostra a unidade e conta os professores', async () => {
    const t = await renderizar(Departamentos);
    expect(t.cabecalhos).toEqual(['Sigla', 'Nome', 'Unidade Acadêmica', 'Professores']);
    expect(t.linhas).toEqual([
      ['DCC', 'Ciência da Computação', 'ICET · Instituto de Ciências Exatas', '2'],
      ['DES', 'Estatística', 'ICET · Instituto de Ciências Exatas', '1'],
      ['DXX', 'Órfão', '—', '0'], // unidade inexistente
    ]);
  });

  it('Cursos: conta os alunos de cada curso', async () => {
    const t = await renderizar(Cursos);
    expect(t.cabecalhos).toEqual(['Código', 'Sigla', 'Nome', 'Alunos']);
    expect(t.linhas).toEqual([
      ['G014', 'BSI', 'Sistemas de Informação', '2'],
      ['G018', 'FIS', 'Física', '1'],
    ]);
  });
});
