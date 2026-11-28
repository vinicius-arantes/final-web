import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Serie } from '../../core/estatisticas';
import { abreviar, COR_SERIE, GraficoBarras } from './grafico-barras';

const SERIE: Serie = [
  { rotulo: 'Ana', valor: 6 },
  { rotulo: 'Bruno', valor: 3 },
  { rotulo: 'Carla', valor: 1 },
];

describe('GraficoBarras', () => {
  // jsdom não tem canvas: o Chart.js só desiste de desenhar. O que testamos é a configuração e o DOM.
  beforeAll(() => vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null));
  afterAll(() => vi.restoreAllMocks());

  let fixture: ComponentFixture<GraficoBarras>;
  const el = () => fixture.nativeElement as HTMLElement;
  const q = (testid: string) => el().querySelector(`[data-testid="${testid}"]`);

  async function criar(entradas: Record<string, unknown>) {
    fixture = TestBed.createComponent(GraficoBarras);
    fixture.componentRef.setInput('titulo', 'Orientadores');
    for (const [nome, valor] of Object.entries(entradas)) fixture.componentRef.setInput(nome, valor);
    await fixture.whenStable();
  }

  async function verTabela() {
    (q('modo-tabela')?.querySelector('button') as HTMLButtonElement).click();
    await fixture.whenStable();
  }

  const linhas = () =>
    Array.from(el().querySelectorAll('[data-testid="tabela-grafico"] tbody tr'), (tr) =>
      Array.from(tr.children, (c) => c.textContent?.trim()),
    );

  it('começa no gráfico, com um resumo textual para leitores de tela', async () => {
    await criar({ serie: SERIE });
    const canvas = el().querySelector('canvas');
    expect(canvas?.getAttribute('role')).toBe('img');
    expect(canvas?.getAttribute('aria-label')).toBe('Orientadores. Ana: 6; Bruno: 3; Carla: 1.');
    expect(q('tabela-grafico')).toBeNull();
  });

  it('monta os dados do Chart.js: rótulos, valores e cor única por padrão', async () => {
    await criar({ serie: SERIE });
    const dados = fixture.componentInstance.dados();
    expect(dados.labels).toEqual(['Ana', 'Bruno', 'Carla']);
    expect(dados.datasets[0].data).toEqual([6, 3, 1]);
    expect(dados.datasets[0].backgroundColor).toBe(COR_SERIE);
  });

  it('usa uma cor por barra quando informadas', async () => {
    await criar({ serie: SERIE, cores: ['#111', '#222', '#333'] });
    expect(fixture.componentInstance.dados().datasets[0].backgroundColor).toEqual(['#111', '#222', '#333']);
  });

  it('orientação define o eixo das categorias', async () => {
    await criar({ serie: SERIE });
    expect(fixture.componentInstance.opcoes()?.indexAxis).toBe('y');
    fixture.componentRef.setInput('orientacao', 'vertical');
    expect(fixture.componentInstance.opcoes()?.indexAxis).toBe('x');
  });

  it('com limite, o gráfico mostra só os primeiros e avisa; a tabela mostra todos', async () => {
    await criar({ serie: SERIE, limite: 2, rotuloCategoria: 'Professor' });
    expect(fixture.componentInstance.dados().labels).toEqual(['Ana', 'Bruno']);
    expect(q('nota-ocultos')?.textContent).toContain('Mostrando os 2 primeiros de 3');

    await verTabela();
    expect(el().querySelector('[data-testid="tabela-grafico"] thead th')?.textContent?.trim()).toBe('Professor');
    expect(linhas()).toEqual([
      ['Ana', '6', '60%'],
      ['Bruno', '3', '30%'],
      ['Carla', '1', '10%'],
    ]);
    expect(el().querySelector('tfoot')?.textContent).toContain('10');
    expect(el().querySelector('canvas')).toBeNull();
  });

  it('série vazia mostra mensagem e esconde a troca de visualização', async () => {
    await criar({ serie: [] });
    expect(q('grafico-vazio')?.textContent).toContain('Nenhum dado');
    expect(q('modo-tabela')).toBeNull();
    expect(el().querySelector('canvas')).toBeNull();
  });

  it('abreviar corta com reticências só o que passa do limite', () => {
    expect(abreviar('Biologia', 10)).toBe('Biologia');
    expect(abreviar('Instituto de Ciências Exatas', 10)).toBe('Instituto…');
  });
});
