import { Component, computed, inject } from '@angular/core';
import { contarPor } from '../../core/contagem';
import { LookupService } from '../../core/lookup.service';
import { UnidadeAcademica } from '../../core/models';
import { Coluna, Tabela } from '../../shared/tabela/tabela';

@Component({
  selector: 'app-unidades-academicas',
  imports: [Tabela],
  template: `
    <div class="cabecalho-pagina">
      <h1>Unidades Acadêmicas</h1>
      <p>Escolas, faculdades e institutos que agrupam os departamentos.</p>
    </div>

    <app-tabela
      rotulo="Unidades acadêmicas"
      placeholderBusca="Buscar por nome ou sigla"
      [colunas]="colunas"
      [dados]="lookup.unidades()"
      [carregando]="lookup.carregando()"
      [erro]="lookup.erro()"
      (tentarNovamente)="lookup.recarregar()"
    />
  `,
})
export class UnidadesAcademicas {
  protected readonly lookup = inject(LookupService);

  private readonly departamentosPorUnidade = computed(() =>
    contarPor(this.lookup.departamentos(), (d) => d.unidade_academica),
  );

  protected readonly colunas: Coluna<UnidadeAcademica>[] = [
    { chave: 'sigla', titulo: 'Sigla' },
    { chave: 'nome', titulo: 'Nome' },
    { chave: 'departamentos', titulo: 'Departamentos', valor: (u) => this.departamentosPorUnidade().get(u.id) ?? 0 },
  ];
}
