import { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';

/** 10 MB */
export const TAMANHO_MAXIMO_PDF = 10 * 1024 * 1024;

/** O valor precisa ser um objeto escolhido na lista (não um texto digitado no autocomplete) */
export function opcaoSelecionada(control: AbstractControl): ValidationErrors | null {
  const v = control.value;
  if (v === null || v === undefined || v === '') return null; // "obrigatório" é outro validador
  return typeof v === 'object' ? null : { opcaoNaoSelecionada: true };
}

/** Aceita só PDF (pelo tipo MIME ou pela extensão) até o tamanho máximo */
export function arquivoPdf(tamanhoMaximo = TAMANHO_MAXIMO_PDF): ValidatorFn {
  return (control) => {
    const arquivo = control.value as File | null;
    if (!arquivo) return null;
    const ehPdf = arquivo.type === 'application/pdf' || arquivo.name.toLowerCase().endsWith('.pdf');
    if (!ehPdf) return { naoEhPdf: true };
    if (arquivo.size > tamanhoMaximo) return { arquivoGrande: { maximo: tamanhoMaximo, atual: arquivo.size } };
    if (arquivo.size === 0) return { arquivoVazio: true };
    return null;
  };
}

/**
 * Regras da banca, validadas no grupo:
 * - presidente, 1º e 2º membro precisam ser professores diferentes;
 * - o coorientador não pode ser o próprio orientador.
 */
export function regrasDaBanca(grupo: AbstractControl): ValidationErrors | null {
  const v = grupo.value as Record<string, number | null>;
  const erros: ValidationErrors = {};

  const banca = [v['presidente'], v['primeiro_membro'], v['segundo_membro']].filter((x) => x != null);
  if (new Set(banca).size !== banca.length) erros['bancaRepetida'] = true;

  if (v['coorientador'] != null && v['coorientador'] === v['orientador']) erros['coorientadorIgualOrientador'] = true;

  return Object.keys(erros).length ? erros : null;
}

/** Mensagem amigável para o primeiro erro de um campo */
export function mensagemDeErro(erros: ValidationErrors | null | undefined): string {
  if (!erros) return '';
  if (erros['servidor']) return erros['servidor'];
  if (erros['required']) return 'Campo obrigatório.';
  if (erros['maxlength']) return `Máximo de ${erros['maxlength'].requiredLength} caracteres.`;
  if (erros['opcaoNaoSelecionada']) return 'Selecione uma opção da lista.';
  if (erros['naoEhPdf']) return 'O arquivo precisa ser um PDF.';
  if (erros['arquivoGrande']) return `O PDF deve ter no máximo ${formatarBytes(erros['arquivoGrande'].maximo)}.`;
  if (erros['arquivoVazio']) return 'O arquivo está vazio.';
  return 'Valor inválido.';
}

export function formatarBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1).replace('.0', '')} MB`;
}
