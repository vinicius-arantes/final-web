import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { AlunosApi, CursosApi, DepartamentosApi, ProfessoresApi, UnidadesAcademicasApi } from './resources';

describe('ApiResource (via AlunosApi)', () => {
  let api: AlunosApi;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    api = TestBed.inject(AlunosApi);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('lista sem parâmetro de busca', () => {
    api.listar().subscribe();
    const req = http.expectOne('/api/alunos/');
    expect(req.request.method).toBe('GET');
    expect(req.request.params.keys()).toEqual([]);
    req.flush([]);
  });

  it('envia ?search= sem espaços extras e ignora busca vazia', () => {
    api.listar('  ana  ').subscribe();
    http.expectOne('/api/alunos/?search=ana').flush([]);

    api.listar('   ').subscribe();
    http.expectOne('/api/alunos/').flush([]);
  });

  it('obtém, cria (JSON), atualiza (PUT) e exclui pelas URLs do DRF', () => {
    const dados = { nome: 'Ana', matricula: '123', curso: 1 };

    api.obter(7).subscribe();
    expect(http.expectOne('/api/alunos/7/').request.method).toBe('GET');

    api.criar(dados).subscribe();
    const post = http.expectOne('/api/alunos/');
    expect(post.request.method).toBe('POST');
    expect(post.request.body).toEqual(dados);

    api.atualizar(7, dados).subscribe();
    expect(http.expectOne('/api/alunos/7/').request.method).toBe('PUT');

    api.excluir(7).subscribe();
    expect(http.expectOne('/api/alunos/7/').request.method).toBe('DELETE');
  });

  it('cada recurso aponta para o seu endpoint', () => {
    expect(TestBed.inject(UnidadesAcademicasApi).url).toBe('/api/unidades-academicas/');
    expect(TestBed.inject(DepartamentosApi).url).toBe('/api/departamentos/');
    expect(TestBed.inject(CursosApi).url).toBe('/api/cursos/');
    expect(TestBed.inject(ProfessoresApi).url).toBe('/api/professores/');
  });
});
