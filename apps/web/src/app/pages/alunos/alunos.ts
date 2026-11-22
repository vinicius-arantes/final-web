import { httpResource } from '@angular/common/http';
import { Component, computed, inject, signal } from '@angular/core';
import { AlunosApi } from '../../core/api/resources';
import { DESCONHECIDO, LookupService } from '../../core/lookup.service';
import { Aluno } from '../../core/models';
import { paramsBusca, valorSeguro } from '../../core/recurso';
import { Coluna, Tabela } from '../../shared/tabela/tabela';

@Component({
  selector: 'app-alunos',
  imports: [Tabela],
  template: `
    <div class="cabecalho-pagina">
      <h1>Alunos</h1>
      <p>Alunos e seus cursos. A busca é feita no servidor, por nome ou matrícula.</p>
    </div>

    <app-tabela
      rotulo="Alunos"
      placeholderBusca="Buscar por nome ou matrícula"
      [buscaLocal]="false"
      [colunas]="colunas"
      [dados]="alunos()"
      [carregando]="alunosRes.isLoading() || lookup.carregando()"
      [erro]="alunosRes.error() ?? lookup.erro()"
      (busca)="termo.set($event)"
      (tentarNovamente)="tentarNovamente()"
    />
  `,
})
export class Alunos {
  protected readonly lookup = inject(LookupService);
  private readonly api = inject(AlunosApi);

  protected readonly termo = signal('');
  /** Refaz o GET /api/alunos/?search= sempre que o termo (já com debounce) muda */
  protected readonly alunosRes = httpResource<Aluno[]>(() => ({
    url: this.api.url,
    params: paramsBusca(this.termo()),
  }));
  protected readonly alunos = computed(() => valorSeguro(this.alunosRes, []));

  protected readonly colunas: Coluna<Aluno>[] = [
    { chave: 'matricula', titulo: 'Matrícula' },
    { chave: 'nome', titulo: 'Nome' },
    {
      chave: 'curso',
      titulo: 'Curso',
      valor: (a) => {
        const c = this.lookup.curso(a.curso);
        return c ? `${c.sigla} · ${c.nome}` : DESCONHECIDO;
      },
    },
  ];

  protected tentarNovamente(): void {
    this.alunosRes.reload();
    if (this.lookup.erro()) this.lookup.recarregar();
  }
}
