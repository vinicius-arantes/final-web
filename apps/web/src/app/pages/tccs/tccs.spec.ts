import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatSnackBar } from '@angular/material/snack-bar';
import { provideRouter } from '@angular/router';
import { Tcc } from '../../core/models';
import { responderPendentes } from '../../testing/http';
import { Tccs } from './tccs';

const base: Omit<Tcc, 'id' | 'titulo' | 'status' | 'status_display'> = {
  resumo: 'R',
  palavras_chave: 'k',
  tipo: 'MONOGRAFIA',
  tipo_display: 'Monografia',
  idioma: 'PT',
  idioma_display: 'Português',
  semestre_letivo_defesa: '2025/2',
  aluno: 30,
  orientador: 40,
  coorientador: null,
  presidente: 40,
  primeiro_membro: 41,
  segundo_membro: 41,
  arquivo: null,
};

/** Texto visível de um elemento, ignorando os nomes de ícones (<mat-icon>) */
function textoSemIcones(el: Element | null | undefined): string {
  if (!el) return '';
  const copia = el.cloneNode(true) as Element;
  copia.querySelectorAll('mat-icon').forEach((i) => i.remove());
  return copia.textContent?.replace(/\s+/g, ' ').trim() ?? '';
}

const TCCS: Tcc[] = [
  { ...base, id: 1, titulo: 'Redes neurais', status: '0', status_display: 'Em Elaboração' },
  {
    ...base,
    id: 2,
    titulo: 'Blockchain',
    status: '2',
    status_display: 'Aprovado',
    arquivo: 'http://localhost:4200/media/tccs/blockchain.pdf',
    semestre_letivo_defesa: '',
  },
  { ...base, id: 3, titulo: 'Agricultura', status: '2', status_display: 'Aprovado', orientador: 41, semestre_letivo_defesa: null },
];

describe('Tccs', () => {
  let fixture: ComponentFixture<Tccs>;
  let http: HttpTestingController;
  const el = () => fixture.nativeElement as HTMLElement;
  const linhas = () => Array.from(el().querySelectorAll('tr.mat-mdc-row:not(:has([data-testid="vazio"]))'));
  const coluna = (i: number) => linhas().map((tr) => tr.querySelectorAll('td')[i]?.textContent?.trim());
  const titulos = () => Array.from(el().querySelectorAll('td .titulo'), (d) => d.textContent?.trim());
  const statusVisiveis = () =>
    linhas().map((tr) => textoSemIcones(tr.querySelector('app-status-badge')));
  const chip = (id: string) => el().querySelector<HTMLElement>(`[data-testid="filtro-${id}"]`)!;
  const responder = async (respostas: Record<string, unknown> = {}) => {
    TestBed.tick();
    const urls = responderPendentes(http, { '/api/tccs/': TCCS, ...respostas });
    await fixture.whenStable();
    return urls;
  };

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])] });
    fixture = TestBed.createComponent(Tccs);
    http = TestBed.inject(HttpTestingController);
  });

  it('lista os TCCs com nomes resolvidos, semestre e status', async () => {
    await responder();
    expect(titulos()).toEqual(['Redes neurais', 'Blockchain', 'Agricultura']);
    expect(linhas()[0].querySelector('td .detalhe')?.textContent?.trim()).toBe('Monografia · Português');
    expect(coluna(1)?.[0]).toBe('Ana Souza20231000 · Sistemas de Informação'); // nome e matrícula em linhas separadas
    expect(coluna(2)).toEqual(['Prof. Ricardo', 'Prof. Ricardo', 'Prof. Helena']);
    expect(coluna(3)).toEqual(['2025/2', '—', '—']); // '' e null viram "—"
    expect(statusVisiveis()).toEqual(['Em Elaboração', 'Aprovado', 'Aprovado']);
  });

  it('mostra link para o PDF só quando há arquivo', async () => {
    await responder();
    const links = el().querySelectorAll<HTMLAnchorElement>('[data-testid="link-pdf"]');
    expect(links).toHaveLength(1);
    expect(links[0].href).toBe('http://localhost:4200/media/tccs/blockchain.pdf');
    expect(links[0].target).toBe('_blank');
    expect(links[0].rel).toBe('noopener');
    expect(links[0].getAttribute('aria-label')).toBe('Abrir PDF de Blockchain');
    expect(el().querySelectorAll('[data-testid="sem-pdf"]')).toHaveLength(2);
  });

  it('chips mostram a contagem por status e filtram no front', async () => {
    await responder();
    expect(chip('todos').textContent?.trim()).toBe('Todos (3)');
    expect(chip('0').textContent?.trim()).toBe('Em Elaboração (1)');
    expect(chip('2').textContent?.trim()).toBe('Aprovado (2)');
    expect(chip('3').textContent?.trim()).toBe('Reprovado (0)');

    chip('2').querySelector<HTMLElement>('button')!.click();
    await fixture.whenStable();
    expect(titulos()).toEqual(['Blockchain', 'Agricultura']);
    expect(responderPendentes(http)).toEqual([]); // filtrar não faz requisição

    chip('2').querySelector<HTMLElement>('button')!.click(); // desmarcar → Todos
    await fixture.whenStable();
    expect(linhas()).toHaveLength(3);
  });

  it('tem botão para cadastrar um novo TCC', async () => {
    await responder();
    const novo = el().querySelector<HTMLAnchorElement>('a[href="/tccs/novo"]');
    expect(novo?.textContent).toContain('Novo TCC');
  });

  it('busca no servidor por título/resumo', async () => {
    await responder();
    const input = el().querySelector<HTMLInputElement>('[data-testid="busca"]')!;
    input.value = 'block';
    input.dispatchEvent(new Event('input'));
    await new Promise((r) => setTimeout(r, 350));

    const urls = await responder({ '/api/tccs/?search=block': [TCCS[1]] });
    expect(urls).toEqual(['/api/tccs/?search=block']);
    expect(linhas()).toHaveLength(1);
    expect(chip('todos').textContent?.trim()).toBe('Todos (1)'); // contagens seguem a busca
  });

  describe('alteração de status', () => {
    const botaoStatus = (i: number) => linhas()[i].querySelector<HTMLButtonElement>('[data-testid="botao-status"]')!;
    const itensMenu = () => Array.from(document.querySelectorAll<HTMLButtonElement>('[role="menuitemradio"]'));
    const snackBar = () => document.querySelector('mat-snack-bar-container');

    const escolherStatus = async (linha: number, rotulo: string) => {
      botaoStatus(linha).click();
      await fixture.whenStable();
      itensMenu().find((b) => b.textContent?.includes(rotulo))!.click();
      await fixture.whenStable();
    };

    afterEach(() => document.querySelectorAll('.cdk-overlay-container').forEach((c) => (c.innerHTML = '')));

    it('o menu lista os 4 status e marca o atual (desabilitado)', async () => {
      await responder();
      botaoStatus(0).click();
      await fixture.whenStable();

      expect(itensMenu().map((b) => textoSemIcones(b))).toEqual([
        'Em Elaboração(atual)', 'Enviado', 'Aprovado', 'Reprovado', // "(atual)" é separado por CSS
      ]);
      expect(itensMenu()[0].disabled).toBe(true);
      expect(itensMenu()[0].getAttribute('aria-checked')).toBe('true');
      expect(botaoStatus(0).getAttribute('aria-label')).toBe('Alterar status de Redes neurais (atual: Em Elaboração)');
    });

    it('atualiza a tela na hora (otimista), envia PATCH e confirma', async () => {
      await responder();
      await escolherStatus(0, 'Enviado');

      // Antes da resposta do servidor a tela já mostra o novo status, com o botão travado
      expect(statusVisiveis()[0]).toBe('Enviado');
      expect(botaoStatus(0).disabled).toBe(true);
      expect(chip('1').textContent?.trim()).toBe('Enviado (1)');

      const req = http.expectOne('/api/tccs/1/');
      expect(req.request.method).toBe('PATCH');
      expect(req.request.body).toEqual({ status: '1' });
      req.flush({ ...TCCS[0], status: '1', status_display: 'Enviado' });
      await fixture.whenStable();

      expect(botaoStatus(0).disabled).toBe(false);
      expect(snackBar()?.textContent).toContain('Status de "Redes neurais" alterado para Enviado.');
      expect(responderPendentes(http)).toEqual([]); // não recarregou a lista
    });

    it('se o PATCH falhar, volta o status anterior e avisa', async () => {
      await responder();
      await escolherStatus(1, 'Reprovado');
      expect(statusVisiveis()[1]).toBe('Reprovado');

      http.expectOne('/api/tccs/2/').flush(null, { status: 500, statusText: 'Erro' });
      await fixture.whenStable();

      expect(statusVisiveis()[1]).toBe('Aprovado');
      expect(chip('2').textContent?.trim()).toBe('Aprovado (2)');
      expect(snackBar()?.textContent).toContain('Não foi possível alterar o status de "Blockchain". Nada foi modificado.');
    });

    it('"Desfazer" no snackbar volta ao status anterior', async () => {
      await responder();
      await escolherStatus(0, 'Aprovado');
      http.expectOne('/api/tccs/1/').flush({ ...TCCS[0], status: '2', status_display: 'Aprovado' });
      await fixture.whenStable();

      snackBar()!.querySelector<HTMLButtonElement>('button')!.click();
      await fixture.whenStable();
      expect(statusVisiveis()[0]).toBe('Em Elaboração');

      const req = http.expectOne('/api/tccs/1/');
      expect(req.request.body).toEqual({ status: '0' });
      // O Material só abre o próximo snackbar depois da animação de saída do atual,
      // então conferimos a chamada em vez do DOM
      const abrir = vi.spyOn(TestBed.inject(MatSnackBar), 'open');
      req.flush({ ...TCCS[0] });
      await fixture.whenStable();
      expect(abrir).toHaveBeenCalledWith('Status de "Redes neurais" alterado para Em Elaboração.', 'OK', { duration: 4000 });
      // (desfazer não oferece outro "Desfazer")
    });
  });
});
