import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Estatisticas as EstatisticasApi } from '../../core/models';
import { Estatisticas } from './estatisticas';

const URL = '/api/tccs/estatisticas/';

const DADOS: EstatisticasApi = {
  total_geral: 10,
  por_status: { 'Em Elaboração': 3, Enviado: 2, Aprovado: 3, Reprovado: 2 },
  por_tipo: { Monografia: 10 },
  por_idioma: { Português: 7, Inglês: 3 },
  por_semestre: { '2025/2': 4, '2025/1': 4 },
  por_orientador: { 'Prof. A': 6, 'Prof. B': 4 },
  por_coorientador: {},
  por_curso: { SI: 10 },
  por_departamento: { DCC: 10 },
  por_unidade_academica: { ICET: 10 },
};

describe('Estatisticas', () => {
  // jsdom não tem canvas: o Chart.js só desiste de desenhar. O que testamos é a configuração e o DOM.
  beforeAll(() => vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null));
  afterAll(() => vi.restoreAllMocks());

  let fixture: ComponentFixture<Estatisticas>;
  let http: HttpTestingController;
  const el = () => fixture.nativeElement as HTMLElement;
  const q = (seletor: string) => el().querySelector(seletor);
  const valor = (id: string) => q(`[data-testid="indicador-${id}"] [data-testid="valor"]`)?.textContent?.trim();

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [Estatisticas],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    fixture = TestBed.createComponent(Estatisticas);
    http = TestBed.inject(HttpTestingController);
    TestBed.tick();
  });

  afterEach(() => http.verify());

  async function responder(corpo: EstatisticasApi | null, status = 200) {
    http.expectOne(URL).flush(corpo, { status, statusText: status === 200 ? 'OK' : 'Erro' });
    await fixture.whenStable();
  }

  it('mostra carregando até a resposta', async () => {
    fixture.detectChanges(); // sem whenStable: ele espera a requisição pendente
    expect(q('[data-testid="carregando"]')).not.toBeNull();
    await responder(DADOS);
    expect(q('[data-testid="carregando"]')).toBeNull();
  });

  it('calcula os indicadores a partir de /estatisticas/', async () => {
    await responder(DADOS);
    expect(valor('total')).toBe('10');
    expect(valor('andamento')).toBe('5');
    expect(valor('aprovados')).toBe('3');
    expect(valor('taxa')).toBe('60%');
    expect(q('[data-testid="indicador-taxa"]')?.textContent).toContain('3 de 5 avaliados');
  });

  it('monta um gráfico por agrupamento, com as séries ordenadas', async () => {
    await responder(DADOS);
    const graficos = Array.from(el().querySelectorAll('app-grafico-barras'), (g) => g.getAttribute('data-testid'));
    expect(graficos).toEqual([
      'grafico-status', 'grafico-tipo', 'grafico-semestre', 'grafico-idioma', 'grafico-curso',
      'grafico-unidade', 'grafico-departamento', 'grafico-orientador', 'grafico-coorientador',
    ]);
    const rotulo = (id: string) => q(`[data-testid="${id}"] canvas`)?.getAttribute('aria-label');
    expect(rotulo('grafico-status')).toBe('Por status. Em Elaboração: 3; Enviado: 2; Aprovado: 3; Reprovado: 2.');
    expect(rotulo('grafico-semestre')).toBe('Por semestre de defesa. 2025/1: 4; 2025/2: 4.');
    // Tipos ausentes aparecem com zero
    expect(rotulo('grafico-tipo')).toContain('Artigo: 0');
    // Sem coorientações: o card fica com a mensagem de vazio
    expect(q('[data-testid="grafico-coorientador"] [data-testid="grafico-vazio"]')).not.toBeNull();
  });

  it('avisa quantos TCCs ficaram sem semestre', async () => {
    await responder(DADOS);
    expect(q('[data-testid="grafico-semestre"]')?.textContent).toContain('2 TCC(s) sem semestre');
  });

  it('banco vazio mostra convite para cadastrar, sem gráficos', async () => {
    await responder({ ...DADOS, total_geral: 0, por_status: {}, por_tipo: {}, por_idioma: {}, por_semestre: {},
      por_orientador: {}, por_curso: {}, por_departamento: {}, por_unidade_academica: {} });
    expect(q('[data-testid="vazio"]')?.textContent).toContain('Nenhum TCC cadastrado');
    expect(q('[data-testid="vazio"] a')?.getAttribute('href')).toBe('/tccs/novo');
    expect(q('app-grafico-barras')).toBeNull();
  });

  it('em erro mostra aviso e "Tentar novamente" refaz a requisição', async () => {
    await responder(null, 500);
    expect(q('[data-testid="erro"]')?.textContent).toContain('Não foi possível carregar');

    (q('[data-testid="erro"] button') as HTMLButtonElement).click();
    TestBed.tick();
    await responder(DADOS);
    expect(q('[data-testid="erro"]')).toBeNull();
    expect(valor('total')).toBe('10');
  });

  it('"Atualizar" busca os números de novo', async () => {
    await responder(DADOS);
    (q('[data-testid="atualizar"]') as HTMLButtonElement).click();
    TestBed.tick();
    await responder({ ...DADOS, total_geral: 11 });
    expect(valor('total')).toBe('11');
  });
});
