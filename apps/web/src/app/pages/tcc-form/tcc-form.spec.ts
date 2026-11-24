import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { Aluno } from '../../core/models';
import { LOOKUP_FAKE, responderPendentes } from '../../testing/http';
import { TccForm } from './tcc-form';

const ANA = LOOKUP_FAKE['/api/alunos/'][0] as Aluno;
const pdf = new File(['%PDF-1.4 teste'], 'tcc.pdf', { type: 'application/pdf' });

describe('TccForm', () => {
  let fixture: ComponentFixture<TccForm>;
  let form: TccForm['form'];
  let http: HttpTestingController;
  let navegar: ReturnType<typeof vi.spyOn>;
  const el = () => fixture.nativeElement as HTMLElement;
  const enviar = async () => {
    el().querySelector<HTMLButtonElement>('button[type="submit"]')!.click();
    await fixture.whenStable();
  };
  const erros = () => Array.from(el().querySelectorAll('mat-error'), (e) => e.textContent?.trim()).filter(Boolean);

  const preencher = () =>
    form.patchValue({
      titulo: 'Detecção de pragas com visão computacional',
      resumo: 'Um resumo.',
      palavras_chave: 'visão, pragas',
      tipo: 'MONOGRAFIA',
      idioma: 'PT',
      aluno: ANA,
      orientador: 40,
      presidente: 40,
      primeiro_membro: 41,
      segundo_membro: 42,
      arquivo: pdf,
    });

  beforeEach(async () => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    fixture = TestBed.createComponent(TccForm);
    form = fixture.componentInstance.form;
    http = TestBed.inject(HttpTestingController);
    navegar = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    TestBed.tick();
    responderPendentes(http, {
      '/api/professores/': [
        ...LOOKUP_FAKE['/api/professores/'],
        { id: 42, nome: 'Prof. Bruna', departamento: 10 },
      ],
    });
    await fixture.whenStable();
  });

  it('enviar vazio não faz requisição e mostra os obrigatórios', async () => {
    await enviar();
    expect(responderPendentes(http)).toEqual([]);
    expect(form.touched).toBe(true);
    expect(erros().filter((e) => e === 'Campo obrigatório.').length).toBeGreaterThanOrEqual(9);
  });

  it('envia o cadastro em multipart com as conversões certas e volta para a lista', async () => {
    preencher();
    await enviar();

    const req = http.expectOne('/api/tccs/');
    expect(req.request.method).toBe('POST');
    const corpo = req.request.body as FormData;
    expect(corpo.get('titulo')).toBe('Detecção de pragas com visão computacional');
    expect(corpo.get('aluno')).toBe(String(ANA.id)); // objeto do autocomplete → ID
    expect(corpo.get('orientador')).toBe('40');
    expect(corpo.get('coorientador')).toBe(''); // opcional vazio
    expect(corpo.get('semestre_letivo_defesa')).toBe('');
    expect((corpo.get('arquivo') as File).name).toBe('tcc.pdf');
    expect(corpo.has('status')).toBe(false); // backend usa o padrão "Em Elaboração"

    expect(form.disabled).toBe(true); // trava enquanto envia
    expect(el().querySelector('button[type="submit"]')?.textContent).toContain('Salvando...');

    req.flush({ id: 101, titulo: 'Detecção de pragas com visão computacional' });
    await fixture.whenStable();
    expect(navegar).toHaveBeenCalledWith(['/tccs']);
  });

  it('erros 400 do DRF vão para os campos; os sem campo vão para o aviso geral', async () => {
    preencher();
    await enviar();
    http
      .expectOne('/api/tccs/')
      .flush(
        { titulo: ['Certifique-se de que este campo não tenha mais de 255 caracteres.'], non_field_errors: ['Regra X.'] },
        { status: 400, statusText: 'Bad Request' },
      );
    await fixture.whenStable();

    expect(form.enabled).toBe(true);
    expect(form.controls.titulo.errors).toEqual({ servidor: 'Certifique-se de que este campo não tenha mais de 255 caracteres.' });
    expect(erros()).toContain('Certifique-se de que este campo não tenha mais de 255 caracteres.');
    expect(el().querySelector('[data-testid="erro-geral"]')?.textContent).toContain('Regra X.');
    expect(navegar).not.toHaveBeenCalled();
  });

  it('falha de rede mostra aviso geral e permite tentar de novo', async () => {
    preencher();
    await enviar();
    http.expectOne('/api/tccs/').error(new ProgressEvent('error'), { status: 0 });
    await fixture.whenStable();

    expect(el().querySelector('[data-testid="erro-geral"]')?.textContent).toContain('Verifique se o backend está no ar');
    expect(el().querySelector<HTMLButtonElement>('button[type="submit"]')!.disabled).toBe(false);
  });

  it('escolher o orientador preenche o presidente (se ainda vazio)', () => {
    form.controls.orientador.setValue(41);
    expect(form.controls.presidente.value).toBe(41);

    form.controls.orientador.setValue(40);
    expect(form.controls.presidente.value).toBe(41); // não sobrescreve
  });

  it('banca repetida e coorientador = orientador bloqueiam o envio com mensagens', async () => {
    preencher();
    form.patchValue({ primeiro_membro: 40, coorientador: 40 });
    await enviar();

    expect(responderPendentes(http)).toEqual([]);
    expect(erros()).toContain('Os membros da banca devem ser diferentes.');
    expect(erros()).toContain('O coorientador deve ser diferente do orientador.');
  });

  it('aluno digitado sem escolher da lista é inválido', async () => {
    preencher();
    form.controls.aluno.setValue('Ana');
    await enviar();
    expect(erros()).toContain('Selecione uma opção da lista.');
  });

  it('arquivo que não é PDF é recusado', async () => {
    preencher();
    form.controls.arquivo.setValue(new File(['x'], 'tcc.docx', { type: 'application/msword' }));
    await enviar();
    expect(responderPendentes(http)).toEqual([]);
    expect(el().querySelector('[data-testid="erro-pdf"]')?.textContent).toContain('O arquivo precisa ser um PDF.');
  });

  it('autocomplete filtra alunos por nome sem acento ou matrícula', async () => {
    const comp = fixture.componentInstance as unknown as { alunosFiltrados: () => Aluno[] };
    form.controls.aluno.setValue('ANA');
    expect(comp.alunosFiltrados().map((a) => a.nome)).toEqual(['Ana Souza']);
    form.controls.aluno.setValue('20231001');
    expect(comp.alunosFiltrados().map((a) => a.nome)).toEqual(['Bruno Lima']);
  });
});
