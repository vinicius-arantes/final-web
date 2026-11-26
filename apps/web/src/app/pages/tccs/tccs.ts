import { httpResource } from '@angular/common/http';
import { Component, computed, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatChipsModule } from '@angular/material/chips';
import { RouterLink } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBar } from '@angular/material/snack-bar';
import { TccsApi } from '../../core/api/tccs-api';
import { LookupService, TccDetalhado } from '../../core/lookup.service';
import { Id, rotuloDe, STATUS_OPCOES, Tcc, TccStatus } from '../../core/models';
import { paramsBusca, valorSeguro } from '../../core/recurso';
import { StatusBadge } from '../../shared/status-badge/status-badge';
import { CelulaDef, Coluna, Tabela } from '../../shared/tabela/tabela';

type FiltroStatus = TccStatus | '';

@Component({
  selector: 'app-tccs',
  imports: [
    Tabela, CelulaDef, StatusBadge, RouterLink,
    MatChipsModule, MatIconModule, MatButtonModule, MatMenuModule, MatProgressSpinnerModule,
  ],
  templateUrl: './tccs.html',
  styleUrl: './tccs.scss',
})
export class Tccs {
  protected readonly lookup = inject(LookupService);
  private readonly api = inject(TccsApi);
  private readonly snackBar = inject(MatSnackBar);

  protected readonly opcoesStatus = STATUS_OPCOES;
  /** TCCs com PATCH de status em andamento (botão desabilitado + spinner) */
  protected readonly alterando = signal<ReadonlySet<Id>>(new Set());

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

  /**
   * Altera o status com atualização otimista: a tela muda na hora, o PATCH vai
   * em seguida e, se falhar, o status anterior volta. Após o sucesso, o snackbar
   * oferece "Desfazer".
   */
  protected alterarStatus(tcc: Tcc, novo: TccStatus, oferecerDesfazer = true): void {
    const anterior = tcc.status;
    if (novo === anterior || this.alterando().has(tcc.id)) return;

    this.aplicarStatus(tcc.id, novo, rotuloDe(STATUS_OPCOES, novo));
    this.marcarAlterando(tcc.id, true);

    this.api.alterarStatus(tcc.id, novo).subscribe({
      next: (salvo) => {
        this.aplicarStatus(salvo.id, salvo.status, salvo.status_display);
        this.marcarAlterando(tcc.id, false);
        const mensagem = `Status de "${tcc.titulo}" alterado para ${salvo.status_display}.`;
        if (!oferecerDesfazer) {
          this.snackBar.open(mensagem, 'OK', { duration: 4000 });
          return;
        }
        this.snackBar
          .open(mensagem, 'Desfazer', { duration: 6000 })
          .onAction()
          .subscribe(() => this.alterarStatus({ ...tcc, status: novo }, anterior, false));
      },
      error: () => {
        this.aplicarStatus(tcc.id, anterior, rotuloDe(STATUS_OPCOES, anterior));
        this.marcarAlterando(tcc.id, false);
        this.snackBar.open(`Não foi possível alterar o status de "${tcc.titulo}". Nada foi modificado.`, 'OK', {
          duration: 6000,
        });
      },
    });
  }

  /** Atualiza só o TCC alterado no estado local do resource, sem recarregar a lista */
  private aplicarStatus(id: Id, status: TccStatus, status_display: string): void {
    this.tccsRes.update((lista) => lista?.map((t) => (t.id === id ? { ...t, status, status_display } : t)));
  }

  private marcarAlterando(id: Id, ativo: boolean): void {
    this.alterando.update((atual) => {
      const novo = new Set(atual);
      if (ativo) novo.add(id);
      else novo.delete(id);
      return novo;
    });
  }

  protected tentarNovamente(): void {
    this.tccsRes.reload();
    if (this.lookup.erro()) this.lookup.recarregar();
  }
}
