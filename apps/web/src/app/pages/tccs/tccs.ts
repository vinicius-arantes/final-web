import { httpResource } from '@angular/common/http';
import { Component, computed, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatChipsModule } from '@angular/material/chips';
import { RouterLink } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { TccsApi } from '../../core/api/tccs-api';
import { LookupService, TccDetalhado } from '../../core/lookup.service';
import { STATUS_OPCOES, Tcc, TccStatus } from '../../core/models';
import { paramsBusca, valorSeguro } from '../../core/recurso';
import { StatusBadge } from '../../shared/status-badge/status-badge';
import { CelulaDef, Coluna, Tabela } from '../../shared/tabela/tabela';

type FiltroStatus = TccStatus | '';

@Component({
  selector: 'app-tccs',
  imports: [Tabela, CelulaDef, StatusBadge, MatChipsModule, MatIconModule, MatButtonModule, RouterLink],
  templateUrl: './tccs.html',
  styleUrl: './tccs.scss',
})
export class Tccs {
  protected readonly lookup = inject(LookupService);
  private readonly api = inject(TccsApi);

  /** Busca no servidor (título e resumo) */
  protected readonly termo = signal('');
  /** Filtro por status no front (o backend não filtra por status) */
  protected readonly filtroStatus = signal<FiltroStatus>('');

  protected readonly tccsRes = httpResource<Tcc[]>(() => ({
    url: this.api.url,
    params: paramsBusca(this.termo()),
  }));

  /** Resultado da busca, com os nomes resolvidos */
  protected readonly tccs = computed(() => valorSeguro(this.tccsRes, []).map((t) => this.lookup.detalhar(t)));

  protected readonly filtrados = computed(() => {
    const filtro = this.filtroStatus();
    return filtro ? this.tccs().filter((t) => t.status === filtro) : this.tccs();
  });

  /** Quantos TCCs de cada status há no resultado da busca (para os chips) */
  protected readonly opcoesFiltro = computed(() => {
    const todos = this.tccs();
    return [
      { valor: '' as FiltroStatus, rotulo: 'Todos', total: todos.length },
      ...STATUS_OPCOES.map((o) => ({ ...o, total: todos.filter((t) => t.status === o.valor).length })),
    ];
  });

  protected readonly colunas: Coluna<TccDetalhado>[] = [
    { chave: 'titulo', titulo: 'Título' },
    { chave: 'aluno', titulo: 'Aluno', valor: (t) => t.alunoNome },
    { chave: 'orientador', titulo: 'Orientador', valor: (t) => t.orientadorNome },
    { chave: 'semestre', titulo: 'Defesa', valor: (t) => t.semestre_letivo_defesa || '—' },
    { chave: 'status', titulo: 'Status', valor: (t) => t.status_display },
    { chave: 'arquivo', titulo: 'PDF', ordenavel: false, valor: (t) => (t.arquivo ? 'PDF' : '') },
  ];

  protected filtrar(valor: FiltroStatus | undefined): void {
    // Desmarcar o chip selecionado volta para "Todos"
    this.filtroStatus.set(valor ?? '');
  }

  protected tentarNovamente(): void {
    this.tccsRes.reload();
    if (this.lookup.erro()) this.lookup.recarregar();
  }
}
