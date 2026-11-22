import { httpResource } from '@angular/common/http';
import { Component, computed, inject, signal } from '@angular/core';
import { ProfessoresApi } from '../../core/api/resources';
import { DESCONHECIDO, LookupService } from '../../core/lookup.service';
import { Professor } from '../../core/models';
import { paramsBusca, valorSeguro } from '../../core/recurso';
import { Coluna, Tabela } from '../../shared/tabela/tabela';

@Component({
  selector: 'app-professores',
  imports: [Tabela],
  template: `
    <div class="cabecalho-pagina">
      <h1>Professores</h1>
      <p>Professores, departamentos e unidades. A busca é feita no servidor, por nome.</p>
    </div>

    <app-tabela
      rotulo="Professores"
      placeholderBusca="Buscar por nome"
      [buscaLocal]="false"
      [colunas]="colunas"
      [dados]="professores()"
      [carregando]="professoresRes.isLoading() || lookup.carregando()"
      [erro]="professoresRes.error() ?? lookup.erro()"
      (busca)="termo.set($event)"
      (tentarNovamente)="tentarNovamente()"
    />
  `,
})
export class Professores {
  protected readonly lookup = inject(LookupService);
  private readonly api = inject(ProfessoresApi);

  protected readonly termo = signal('');
  protected readonly professoresRes = httpResource<Professor[]>(() => ({
    url: this.api.url,
    params: paramsBusca(this.termo()),
  }));
  protected readonly professores = computed(() => valorSeguro(this.professoresRes, []));

  protected readonly colunas: Coluna<Professor>[] = [
    { chave: 'nome', titulo: 'Nome' },
    {
      chave: 'departamento',
      titulo: 'Departamento',
      valor: (p) => {
        const d = this.lookup.departamento(p.departamento);
        return d ? `${d.sigla} · ${d.nome}` : DESCONHECIDO;
      },
    },
    {
      chave: 'unidade',
      titulo: 'Unidade Acadêmica',
      valor: (p) => this.lookup.unidade(this.lookup.departamento(p.departamento)?.unidade_academica)?.sigla ?? DESCONHECIDO,
    },
  ];

  protected tentarNovamente(): void {
    this.professoresRes.reload();
    if (this.lookup.erro()) this.lookup.recarregar();
  }
}
