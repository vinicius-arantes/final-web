import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { TCC_STATUS, TccInput } from '../models';
import { TccsApi, tccParaFormData } from './tccs-api';

const input = (extra: Partial<TccInput> = {}): TccInput => ({
  titulo: 'Título',
  resumo: 'Resumo',
  palavras_chave: 'a, b',
  tipo: 'ARTIGO',
  idioma: 'PT',
  semestre_letivo_defesa: '2026/1',
  aluno: 1,
  orientador: 2,
  coorientador: null,
  presidente: 2,
  primeiro_membro: 3,
  segundo_membro: 4,
  ...extra,
});

const pdf = () => new File(['%PDF-1.4'], 'tcc.pdf', { type: 'application/pdf' });

describe('tccParaFormData', () => {
  it('converte números em string e null em string vazia', () => {
    const fd = tccParaFormData(input({ semestre_letivo_defesa: null }));
    expect(fd.get('aluno')).toBe('1');
    expect(fd.get('segundo_membro')).toBe('4');
    expect(fd.get('coorientador')).toBe('');
    expect(fd.get('semestre_letivo_defesa')).toBe('');
  });

  it('inclui o PDF quando há arquivo novo', () => {
    const fd = tccParaFormData(input({ arquivo: pdf() }));
    const arquivo = fd.get('arquivo') as File;
    expect(arquivo).toBeInstanceOf(File);
    expect(arquivo.name).toBe('tcc.pdf');
  });

  it('omite arquivo e campos undefined (mantém o PDF atual na edição)', () => {
    const fd = tccParaFormData(input({ arquivo: null, status: undefined }));
    expect(fd.has('arquivo')).toBe(false);
    expect(fd.has('status')).toBe(false);
  });
});

describe('TccsApi', () => {
  let api: TccsApi;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    api = TestBed.inject(TccsApi);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('cria em multipart (FormData)', () => {
    api.criar(input({ arquivo: pdf() })).subscribe();
    const req = http.expectOne('/api/tccs/');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toBeInstanceOf(FormData);
    expect((req.request.body as FormData).get('titulo')).toBe('Título');
  });

  it('atualiza em multipart com PUT', () => {
    api.atualizar(5, input()).subscribe();
    const req = http.expectOne('/api/tccs/5/');
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toBeInstanceOf(FormData);
  });

  it('altera o status com PATCH em JSON', () => {
    api.alterarStatus(5, TCC_STATUS.APROVADO).subscribe();
    const req = http.expectOne('/api/tccs/5/');
    expect(req.request.method).toBe('PATCH');
    expect(req.request.body).toEqual({ status: '2' });
  });

  it('busca as estatísticas', () => {
    let total = 0;
    api.estatisticas().subscribe((e) => (total = e.total_geral));
    http.expectOne('/api/tccs/estatisticas/').flush({ total_geral: 42 });
    expect(total).toBe(42);
  });
});
