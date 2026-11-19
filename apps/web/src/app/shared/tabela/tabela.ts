import {
  Component, computed, contentChildren, Directive, inject, input, linkedSignal, output, signal, TemplateRef,
} from '@angular/core';
import { outputFromObservable, toObservable } from '@angular/core/rxjs-interop';
import { NgTemplateOutlet } from '@angular/common';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatPaginatorIntl, MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSortModule, Sort } from '@angular/material/sort';
import { MatTableModule } from '@angular/material/table';
import { debounceTime, distinctUntilChanged, skip } from 'rxjs';
import { PaginadorPtBr } from '../../core/paginador-pt-br';

export type ValorCelula = string | number | null | undefined;

export interface Coluna<T> {
  /** Identificador da coluna (e do template `appCelula`, se houver) */
  chave: string;
  titulo: string;
  /** Valor usado para exibir, buscar e ordenar. Padrão: `linha[chave]` */
  valor?: (linha: T) => ValorCelula;
  /** Padrão: true */
  ordenavel?: boolean;
}

/**
 * Template customizado para uma coluna:
 * `<ng-template appCelula="status" let-tcc>...</ng-template>`
 */
@Directive({ selector: 'ng-template[appCelula]' })
export class CelulaDef<T = unknown> {
  readonly coluna = input.required<string>({ alias: 'appCelula' });
  readonly template = inject<TemplateRef<{ $implicit: T }>>(TemplateRef);
}

/** Minúsculas e sem acentos: "Elaboração" casa com "elaboracao" */
export function normalizar(texto: ValorCelula): string {
  return String(texto ?? '')
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .trim();
}

const comparador = new Intl.Collator('pt-BR', { numeric: true, sensitivity: 'base' });

@Component({
  selector: 'app-tabela',
  imports: [
    NgTemplateOutlet, MatTableModule, MatSortModule, MatPaginatorModule, MatFormFieldModule,
    MatInputModule, MatIconModule, MatButtonModule, MatProgressBarModule,
  ],
  providers: [{ provide: MatPaginatorIntl, useClass: PaginadorPtBr }],
  templateUrl: './tabela.html',
  styleUrl: './tabela.scss',
})
export class Tabela<T extends { id: number }> {
  readonly colunas = input.required<readonly Coluna<T>[]>();
  readonly dados = input.required<readonly T[]>();
  readonly carregando = input(false);
  readonly erro = input<unknown>(null);
  /** true: filtra no próprio componente. false: só emite `busca` para o pai consultar a API */
  readonly buscaLocal = input(true);
  readonly placeholderBusca = input('Buscar');
  readonly tamanhoPagina = input(10);
  /** Nome acessível da tabela */
  readonly rotulo = input('Tabela');

  readonly tentarNovamente = output<void>();

  protected readonly termo = signal('');
  /** Termo de busca com debounce, para busca no servidor */
  readonly busca = outputFromObservable(
    toObservable(this.termo).pipe(skip(1), debounceTime(300), distinctUntilChanged()),
  );

  private readonly celulas = contentChildren(CelulaDef);
  protected readonly templates = computed(
    () => new Map(this.celulas().map((c) => [c.coluna(), c.template as TemplateRef<{ $implicit: T }>])),
  );

  protected readonly chaves = computed(() => this.colunas().map((c) => c.chave));
  protected readonly ordenacao = signal<Sort>({ active: '', direction: '' });

  protected readonly filtrados = computed(() => {
    const dados = this.dados();
    const termo = normalizar(this.termo());
    if (!this.buscaLocal() || !termo) return dados;
    return dados.filter((linha) => this.colunas().some((c) => normalizar(this.valor(linha, c)).includes(termo)));
  });

  protected readonly ordenados = computed(() => {
    const { active, direction } = this.ordenacao();
    const coluna = this.colunas().find((c) => c.chave === active);
    if (!coluna || !direction) return this.filtrados();
    const sinal = direction === 'asc' ? 1 : -1;
    return [...this.filtrados()].sort((a, b) => {
      const va = this.valor(a, coluna);
      const vb = this.valor(b, coluna);
      if (typeof va === 'number' && typeof vb === 'number') return (va - vb) * sinal;
      return comparador.compare(String(va ?? ''), String(vb ?? '')) * sinal;
    });
  });

  /** Volta para a primeira página sempre que o resultado muda */
  protected readonly pagina = linkedSignal({ source: this.filtrados, computation: () => 0 });
  protected readonly tamanho = linkedSignal(() => this.tamanhoPagina());

  protected readonly linhasVisiveis = computed(() => {
    const inicio = this.pagina() * this.tamanho();
    return this.ordenados().slice(inicio, inicio + this.tamanho());
  });

  protected valor(linha: T, coluna: Coluna<T>): ValorCelula {
    return coluna.valor ? coluna.valor(linha) : (linha as Record<string, ValorCelula>)[coluna.chave];
  }

  protected digitar(evento: Event): void {
    this.termo.set((evento.target as HTMLInputElement).value);
  }

  protected limparBusca(): void {
    this.termo.set('');
  }

  protected mudarPagina(e: PageEvent): void {
    this.pagina.set(e.pageIndex);
    this.tamanho.set(e.pageSize);
  }

  protected readonly porId = (_: number, linha: T) => linha.id;
}
