import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CelulaDef, Coluna, normalizar, Tabela } from './tabela';

interface Pessoa {
  id: number;
  nome: string;
  idade: number;
}

const gerar = (n: number): Pessoa[] =>
  Array.from({ length: n }, (_, i) => ({ id: i + 1, nome: `Pessoa ${i + 1}`, idade: 20 + i }));

@Component({
  imports: [Tabela, CelulaDef],
  template: `
    <app-tabela
      [colunas]="colunas"
      [dados]="dados()"
      [carregando]="carregando()"
      [erro]="erro()"
      [buscaLocal]="buscaLocal()"
      (busca)="buscas.push($event)"
      (tentarNovamente)="tentativas = tentativas + 1"
    >
      <ng-template appCelula="acoes" let-p>
        <button class="acao">Ver {{ p.nome }}</button>
      </ng-template>
    </app-tabela>
  `,
})
class Host {
  colunas: Coluna<Pessoa>[] = [
    { chave: 'nome', titulo: 'Nome' },
    { chave: 'idade', titulo: 'Idade' },
    { chave: 'dobro', titulo: 'Dobro', valor: (p) => p.idade * 2 },
    { chave: 'acoes', titulo: 'Ações', ordenavel: false, valor: () => '' },
  ];
  dados = signal<Pessoa[]>([
    { id: 1, nome: 'João', idade: 30 },
    { id: 2, nome: 'Ana', idade: 25 },
    { id: 3, nome: 'Élida', idade: 41 },
  ]);
  carregando = signal(false);
  erro = signal<unknown>(null);
  buscaLocal = signal(true);
  buscas: string[] = [];
  tentativas = 0;
}

describe('normalizar', () => {
  it('remove acentos, caixa e espaços', () => {
    expect(normalizar('  Em Elaboração ')).toBe('em elaboracao');
    expect(normalizar(null)).toBe('');
    expect(normalizar(42)).toBe('42');
  });
});

describe('Tabela', () => {
  let fixture: ComponentFixture<Host>;
  let host: Host;
  const el = () => fixture.nativeElement as HTMLElement;
  const linhas = () => Array.from(el().querySelectorAll('tr.mat-mdc-row:not(:has([data-testid="vazio"]))'));
  const coluna = (i: number) => linhas().map((tr) => tr.querySelectorAll('td')[i]?.textContent?.trim());
  const digitar = async (texto: string) => {
    const input = el().querySelector<HTMLInputElement>('[data-testid="busca"]')!;
    input.value = texto;
    input.dispatchEvent(new Event('input'));
    await fixture.whenStable();
  };
  const ordenarPor = async (titulo: string) => {
    const th = Array.from(el().querySelectorAll<HTMLElement>('th')).find((t) => t.textContent?.includes(titulo))!;
    th.querySelector<HTMLElement>('.mat-sort-header-container')!.click();
    await fixture.whenStable();
  };

  beforeEach(async () => {
    fixture = TestBed.createComponent(Host);
    host = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('renderiza cabeçalhos, valores, colunas calculadas e templates customizados', () => {
    expect(Array.from(el().querySelectorAll('th'), (th) => th.textContent?.trim())).toEqual([
      'Nome', 'Idade', 'Dobro', 'Ações',
    ]);
    expect(coluna(0)).toEqual(['João', 'Ana', 'Élida']);
    expect(coluna(2)).toEqual(['60', '50', '82']);
    expect(coluna(3)).toEqual(['Ver João', 'Ver Ana', 'Ver Élida']);
    expect(el().querySelector('[data-testid="contagem"]')?.textContent).toContain('3 registros');
  });

  it('busca local ignora acentos e maiúsculas', async () => {
    await digitar('ELIDA');
    expect(coluna(0)).toEqual(['Élida']);
    expect(el().querySelector('[data-testid="contagem"]')?.textContent).toContain('1 registro');

    await digitar('60'); // também busca em colunas calculadas
    expect(coluna(0)).toEqual(['João']);
  });

  it('mostra mensagem quando a busca não encontra nada', async () => {
    await digitar('zzz');
    expect(linhas()).toHaveLength(0);
    expect(el().querySelector('[data-testid="vazio"]')?.textContent).toContain('Nenhum registro encontrado para "zzz"');
  });

  it('mostra mensagem quando não há dados', async () => {
    host.dados.set([]);
    await fixture.whenStable();
    expect(el().querySelector('[data-testid="vazio"]')?.textContent).toContain('Nenhum registro cadastrado');
  });

  it('ordena texto (pt-BR, sem acento) e número, asc e desc', async () => {
    await ordenarPor('Nome');
    expect(coluna(0)).toEqual(['Ana', 'Élida', 'João']);
    await ordenarPor('Nome');
    expect(coluna(0)).toEqual(['João', 'Élida', 'Ana']);

    await ordenarPor('Idade');
    expect(coluna(1)).toEqual(['25', '30', '41']);
  });

  it('pagina de 10 em 10 e volta à primeira página ao buscar', async () => {
    host.dados.set(gerar(23));
    await fixture.whenStable();
    expect(linhas()).toHaveLength(10);
    expect(el().querySelector('.mat-mdc-paginator-range-label')?.textContent?.trim()).toBe('1 – 10 de 23');

    el().querySelector<HTMLButtonElement>('button.mat-mdc-paginator-navigation-last')!.click();
    await fixture.whenStable();
    expect(coluna(0)).toEqual(['Pessoa 21', 'Pessoa 22', 'Pessoa 23']);

    await digitar('Pessoa 1');
    expect(el().querySelector('.mat-mdc-paginator-range-label')?.textContent?.trim()).toBe('1 – 10 de 11');
  });

  it('mostra erro com botão de tentar novamente', async () => {
    host.erro.set(new Error('falhou'));
    await fixture.whenStable();
    expect(el().querySelector('table')).toBeNull();
    expect(el().querySelector('[data-testid="erro"]')?.textContent).toContain('Não foi possível carregar');

    el().querySelector<HTMLButtonElement>('[data-testid="erro"] button')!.click();
    expect(host.tentativas).toBe(1);
  });

  it('mostra barra de progresso enquanto carrega', async () => {
    host.carregando.set(true);
    await fixture.whenStable();
    expect(el().querySelector('mat-progress-bar')).not.toBeNull();
  });

  describe('busca no servidor', () => {
    it('não filtra localmente e emite o termo com debounce de 300 ms', async () => {
      host.buscaLocal.set(false);
      await digitar('a');
      await digitar('an');
      await digitar('ana');

      expect(coluna(0)).toEqual(['João', 'Ana', 'Élida']); // nada filtrado localmente
      expect(host.buscas).toEqual([]);

      await new Promise((r) => setTimeout(r, 350));
      expect(host.buscas).toEqual(['ana']); // só o último termo, uma vez
    });
  });
});
