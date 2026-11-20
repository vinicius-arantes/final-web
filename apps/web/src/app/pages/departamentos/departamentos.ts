import { Component, computed, inject } from '@angular/core';
import { contarPor } from '../../core/contagem';
import { DESCONHECIDO, LookupService } from '../../core/lookup.service';
import { Departamento } from '../../core/models';
import { Coluna, Tabela } from '../../shared/tabela/tabela';

@Component({
  selector: 'app-departamentos',
  imports: [Tabela],
  template: `
    <div class="cabecalho-pagina">
      <h1>Departamentos</h1>
      <p>Departamentos e a unidade acadêmica a que pertencem.</p>
    </div>

    <app-tabela
      rotulo="Departamentos"
      placeholderBusca="Buscar por nome, sigla ou unidade"
      [colunas]="colunas"
      [dados]="lookup.departamentos()"
      [carregando]="lookup.carregando()"
      [erro]="lookup.erro()"
      (tentarNovamente)="lookup.recarregar()"
    />
  `,
})
export class Departamentos {
  protected readonly lookup = inject(LookupService);

  private readonly professoresPorDepartamento = computed(() =>
    contarPor(this.lookup.professores(), (p) => p.departamento),
  );

  protected readonly colunas: Coluna<Departamento>[] = [
    { chave: 'sigla', titulo: 'Sigla' },
    { chave: 'nome', titulo: 'Nome' },
    {
      chave: 'unidade',
      titulo: 'Unidade Acadêmica',
      valor: (d) => {
        const u = this.lookup.unidade(d.unidade_academica);
        return u ? `${u.sigla} · ${u.nome}` : DESCONHECIDO;
      },
    },
    { chave: 'professores', titulo: 'Professores', valor: (d) => this.professoresPorDepartamento().get(d.id) ?? 0 },
  ];
}
