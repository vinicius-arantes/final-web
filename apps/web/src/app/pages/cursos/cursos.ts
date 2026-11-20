import { Component, computed, inject } from '@angular/core';
import { contarPor } from '../../core/contagem';
import { LookupService } from '../../core/lookup.service';
import { Curso } from '../../core/models';
import { Coluna, Tabela } from '../../shared/tabela/tabela';

@Component({
  selector: 'app-cursos',
  imports: [Tabela],
  template: `
    <div class="cabecalho-pagina">
      <h1>Cursos</h1>
      <p>Cursos de graduação e a quantidade de alunos matriculados.</p>
    </div>

    <app-tabela
      rotulo="Cursos"
      placeholderBusca="Buscar por nome, sigla ou código"
      [colunas]="colunas"
      [dados]="lookup.cursos()"
      [carregando]="lookup.carregando()"
      [erro]="lookup.erro()"
      (tentarNovamente)="lookup.recarregar()"
    />
  `,
})
export class Cursos {
  protected readonly lookup = inject(LookupService);

  private readonly alunosPorCurso = computed(() => contarPor(this.lookup.alunos(), (a) => a.curso));

  protected readonly colunas: Coluna<Curso>[] = [
    { chave: 'codigo', titulo: 'Código' },
    { chave: 'sigla', titulo: 'Sigla' },
    { chave: 'nome', titulo: 'Nome' },
    { chave: 'alunos', titulo: 'Alunos', valor: (c) => this.alunosPorCurso().get(c.id) ?? 0 },
  ];
}
