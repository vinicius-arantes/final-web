import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import {
  AbstractControl, FormGroupDirective, NgForm, NonNullableFormBuilder, ReactiveFormsModule, Validators,
} from '@angular/forms';
import { MatAutocompleteModule } from '@angular/material/autocomplete';
import { MatButtonModule } from '@angular/material/button';
import { ErrorStateMatcher } from '@angular/material/core';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSelectModule } from '@angular/material/select';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Router, RouterLink } from '@angular/router';
import { TccsApi } from '../../core/api/tccs-api';
import { LookupService } from '../../core/lookup.service';
import { Aluno, Id, IDIOMA_OPCOES, SEMESTRE_OPCOES, TccIdioma, TccInput, TccTipo, TIPO_OPCOES } from '../../core/models';
import { arquivoPdf, mensagemDeErro, opcaoSelecionada, regrasDaBanca } from '../../core/validadores';
import { CampoPdf } from '../../shared/campo-pdf/campo-pdf';
import { normalizar } from '../../shared/tabela/tabela';

/** Mostra o campo em erro também quando o GRUPO tem o erro indicado (regras da banca) */
class ErroDoGrupo implements ErrorStateMatcher {
  constructor(private readonly chave: string) {}
  isErrorState(control: AbstractControl | null, form: FormGroupDirective | NgForm | null): boolean {
    const mexeu = !!control && (control.touched || control.dirty || !!form?.submitted);
    return mexeu && (control!.invalid || !!control!.parent?.hasError(this.chave));
  }
}

@Component({
  selector: 'app-tcc-form',
  imports: [
    ReactiveFormsModule, RouterLink, CampoPdf, MatFormFieldModule, MatInputModule, MatSelectModule,
    MatAutocompleteModule, MatButtonModule, MatIconModule, MatProgressBarModule, MatProgressSpinnerModule,
  ],
  templateUrl: './tcc-form.html',
  styleUrl: './tcc-form.scss',
})
export class TccForm {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly api = inject(TccsApi);
  private readonly router = inject(Router);
  private readonly snackBar = inject(MatSnackBar);
  protected readonly lookup = inject(LookupService);

  protected readonly tipos = TIPO_OPCOES;
  protected readonly idiomas = IDIOMA_OPCOES;
  protected readonly semestres = SEMESTRE_OPCOES;
  protected readonly erroBanca = new ErroDoGrupo('bancaRepetida');
  protected readonly erroCoorientador = new ErroDoGrupo('coorientadorIgualOrientador');

  readonly form = this.fb.group(
    {
      titulo: this.fb.control('', [Validators.required, Validators.maxLength(255)]),
      resumo: this.fb.control('', Validators.required),
      palavras_chave: this.fb.control('', [Validators.required, Validators.maxLength(255)]),
      tipo: this.fb.control<TccTipo | null>(null, Validators.required),
      idioma: this.fb.control<TccIdioma>('PT', Validators.required),
      semestre_letivo_defesa: this.fb.control<string | null>(null),
      aluno: this.fb.control<Aluno | string | null>(null, [Validators.required, opcaoSelecionada]),
      orientador: this.fb.control<Id | null>(null, Validators.required),
      coorientador: this.fb.control<Id | null>(null),
      presidente: this.fb.control<Id | null>(null, Validators.required),
      primeiro_membro: this.fb.control<Id | null>(null, Validators.required),
      segundo_membro: this.fb.control<Id | null>(null, Validators.required),
      arquivo: this.fb.control<File | null>(null, arquivoPdf()),
    },
    { validators: regrasDaBanca },
  );

  protected readonly enviando = signal(false);
  /** Erros que não pertencem a um campo (rede, non_field_errors...) */
  protected readonly erroGeral = signal<string | null>(null);

  // ---- Autocomplete de aluno ------------------------------------------------
  private readonly valorAluno = toSignal(this.form.controls.aluno.valueChanges, { initialValue: null });
  protected readonly alunosFiltrados = computed(() => {
    const v = this.valorAluno();
    const termo = typeof v === 'string' ? normalizar(v) : '';
    const alunos = this.lookup.alunos();
    const achados = termo
      ? alunos.filter((a) => normalizar(a.nome).includes(termo) || a.matricula.includes(termo))
      : alunos;
    return achados.slice(0, 50);
  });
  protected readonly exibirAluno = (a: Aluno | string | null) =>
    a && typeof a === 'object' ? `${a.nome} (${a.matricula})` : (a ?? '');
  protected cursoDoAluno(a: Aluno): string {
    return this.lookup.curso(a.curso)?.sigla ?? '';
  }

  protected readonly professores = computed(() =>
    [...this.lookup.professores()]
      .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))
      .map((p) => ({ ...p, depto: this.lookup.departamento(p.departamento)?.sigla ?? '' })),
  );

  constructor() {
    // Atalho comum: o orientador costuma presidir a banca
    this.form.controls.orientador.valueChanges.pipe(takeUntilDestroyed()).subscribe((id) => {
      const presidente = this.form.controls.presidente;
      if (id != null && presidente.value == null && !presidente.dirty) presidente.setValue(id);
    });
  }

  protected erro(campo: keyof typeof this.form.controls): string {
    return mensagemDeErro(this.form.controls[campo].errors);
  }

  enviar(): void {
    this.erroGeral.set(null);
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const v = this.form.getRawValue();
    const dados: TccInput = {
      ...v,
      tipo: v.tipo!,
      aluno: (v.aluno as Aluno).id,
      orientador: v.orientador!,
      presidente: v.presidente!,
      primeiro_membro: v.primeiro_membro!,
      segundo_membro: v.segundo_membro!,
    };

    this.enviando.set(true);
    this.form.disable({ emitEvent: false });
    this.api.criar(dados).subscribe({
      next: (tcc) => {
        this.snackBar.open(`TCC "${tcc.titulo}" cadastrado.`, 'OK', { duration: 5000 });
        this.router.navigate(['/tccs']);
      },
      error: (erro: HttpErrorResponse) => {
        this.enviando.set(false);
        this.form.enable({ emitEvent: false });
        this.tratarErro(erro);
      },
    });
  }

  /** Erros 400 do DRF vêm como { campo: ["mensagem"] }: cada um vai para o seu campo */
  private tratarErro(erro: HttpErrorResponse): void {
    if (erro.status !== 400 || typeof erro.error !== 'object' || !erro.error) {
      this.erroGeral.set('Não foi possível salvar o TCC. Verifique se o backend está no ar e tente novamente.');
      return;
    }
    const gerais: string[] = [];
    for (const [campo, mensagens] of Object.entries(erro.error as Record<string, string[] | string>)) {
      const texto = Array.isArray(mensagens) ? mensagens.join(' ') : String(mensagens);
      const controle = this.form.get(campo);
      if (controle) {
        controle.setErrors({ servidor: texto });
        controle.markAsTouched();
      } else {
        gerais.push(texto);
      }
    }
    this.erroGeral.set(gerais.length ? gerais.join(' ') : 'Corrija os campos destacados.');
  }
}
