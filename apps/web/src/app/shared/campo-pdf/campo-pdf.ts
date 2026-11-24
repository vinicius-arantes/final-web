import { Component, ElementRef, forwardRef, input, signal, viewChild } from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { formatarBytes } from '../../core/validadores';

/**
 * Campo de upload de PDF para Reactive Forms. O valor do controle é o `File` (ou null).
 * Aceita clique para escolher ou arrastar e soltar.
 */
@Component({
  selector: 'app-campo-pdf',
  imports: [MatButtonModule, MatIconModule],
  providers: [{ provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => CampoPdf), multi: true }],
  templateUrl: './campo-pdf.html',
  styleUrl: './campo-pdf.scss',
  host: {
    '[class.invalido]': 'invalido()',
    '[class.arrastando]': 'arrastando()',
  },
})
export class CampoPdf implements ControlValueAccessor {
  readonly rotulo = input('Arquivo PDF');
  readonly invalido = input(false);
  /** Texto exibido quando não há arquivo novo (ex.: na edição, o PDF atual) */
  readonly dica = input('Nenhum arquivo selecionado.');

  protected readonly arquivo = signal<File | null>(null);
  protected readonly desabilitado = signal(false);
  protected readonly arrastando = signal(false);
  protected readonly formatarBytes = formatarBytes;

  private readonly input = viewChild.required<ElementRef<HTMLInputElement>>('input');
  private onChange: (v: File | null) => void = () => {};
  private onTouched: () => void = () => {};

  writeValue(valor: File | null): void {
    this.arquivo.set(valor ?? null);
    if (!valor && this.input()) this.input().nativeElement.value = '';
  }
  registerOnChange(fn: (v: File | null) => void): void {
    this.onChange = fn;
  }
  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }
  setDisabledState(desabilitado: boolean): void {
    this.desabilitado.set(desabilitado);
  }

  protected escolher(): void {
    this.input().nativeElement.click();
  }

  protected aoSelecionar(evento: Event): void {
    this.definir((evento.target as HTMLInputElement).files?.[0] ?? null);
  }

  protected remover(): void {
    this.input().nativeElement.value = '';
    this.definir(null);
  }

  protected aoArrastar(evento: DragEvent, ativo: boolean): void {
    evento.preventDefault();
    if (!this.desabilitado()) this.arrastando.set(ativo);
  }

  protected aoSoltar(evento: DragEvent): void {
    evento.preventDefault();
    this.arrastando.set(false);
    const arquivo = evento.dataTransfer?.files?.[0];
    if (arquivo && !this.desabilitado()) this.definir(arquivo);
  }

  private definir(arquivo: File | null): void {
    this.arquivo.set(arquivo);
    this.onChange(arquivo);
    this.onTouched();
  }
}
