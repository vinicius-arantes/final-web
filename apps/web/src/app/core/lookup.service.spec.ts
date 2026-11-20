import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ApplicationRef } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { DESCONHECIDO, LookupService } from './lookup.service';
import { Tcc } from './models';

const dados = {
  '/api/unidades-academicas/': [{ id: 1, nome: 'ICET', sigla: 'ICET' }],
  '/api/departamentos/': [{ id: 10, nome: 'Computação', sigla: 'DCC', unidade_academica: 1 }],
  '/api/cursos/': [{ id: 20, nome: 'Sistemas de Informação', sigla: 'SI', codigo: 'G1' }],
  '/api/alunos/': [{ id: 30, nome: 'Ana', matricula: '2023001', curso: 20 }],
  '/api/professores/': [
    { id: 40, nome: 'Prof. Ricardo', departamento: 10 },
    { id: 41, nome: 'Prof. Helena', departamento: 10 },
  ],
};

const tcc: Tcc = {
  id: 1,
  titulo: 'T',
  resumo: 'R',
  palavras_chave: 'k',
  tipo: 'ARTIGO',
  tipo_display: 'Artigo',
  idioma: 'PT',
  idioma_display: 'Português',
  status: '0',
  status_display: 'Em Elaboração',
  semestre_letivo_defesa: null,
  aluno: 30,
  orientador: 40,
  coorientador: null,
  presidente: 40,
  primeiro_membro: 41,
  segundo_membro: 999, // professor inexistente
  arquivo: null,
};

describe('LookupService', () => {
  let lookup: LookupService;
  let http: HttpTestingController;

  const responderTudo = async () => {
    TestBed.tick();
    for (const [url, corpo] of Object.entries(dados)) http.expectOne(url).flush(corpo);
    await TestBed.inject(ApplicationRef).whenStable();
  };

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    lookup = TestBed.inject(LookupService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('carrega as 5 tabelas de referência e fica pronto', async () => {
    TestBed.tick();
    expect(lookup.carregando()).toBe(true);
    expect(lookup.pronto()).toBe(false);

    for (const [url, corpo] of Object.entries(dados)) http.expectOne(url).flush(corpo);
    await TestBed.inject(ApplicationRef).whenStable();

    expect(lookup.carregando()).toBe(false);
    expect(lookup.pronto()).toBe(true);
    expect(lookup.professores()).toHaveLength(2);
  });

  it('resolve registros por ID', async () => {
    await responderTudo();
    expect(lookup.aluno(30)?.nome).toBe('Ana');
    expect(lookup.curso(20)?.sigla).toBe('SI');
    expect(lookup.departamento(10)?.unidade_academica).toBe(1);
    expect(lookup.unidade(1)?.nome).toBe('ICET');
    expect(lookup.professor(123)).toBeUndefined();
    expect(lookup.professor(null)).toBeUndefined();
  });

  it('detalha um TCC trocando IDs por nomes', async () => {
    await responderTudo();
    const d = lookup.detalhar(tcc);
    expect(d).toMatchObject({
      alunoNome: 'Ana',
      alunoMatricula: '2023001',
      cursoNome: 'Sistemas de Informação',
      orientadorNome: 'Prof. Ricardo',
      coorientadorNome: null,
      presidenteNome: 'Prof. Ricardo',
      primeiroMembroNome: 'Prof. Helena',
      segundoMembroNome: DESCONHECIDO,
    });
    expect(d.titulo).toBe('T'); // mantém os campos originais
  });

  it('expõe o erro quando alguma tabela falha', async () => {
    TestBed.tick();
    for (const [url, corpo] of Object.entries(dados)) {
      const req = http.expectOne(url);
      if (url === '/api/cursos/') req.flush(null, { status: 500, statusText: 'Erro' });
      else req.flush(corpo);
    }
    await TestBed.inject(ApplicationRef).whenStable();
    expect(lookup.erro()).toBeTruthy();
    expect(lookup.pronto()).toBe(false);
    // Ler os dados em estado de erro não pode lançar exceção (quebraria a tela)
    expect(lookup.cursos()).toEqual([]);
    expect(lookup.curso(20)).toBeUndefined();
    expect(lookup.alunos()).toHaveLength(1);
  });

  it('recarregar() busca tudo de novo', async () => {
    await responderTudo();
    lookup.recarregar();
    await responderTudo();
    expect(lookup.pronto()).toBe(true);
  });
});
