import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { CampoPdf } from './campo-pdf';

@Component({
  imports: [CampoPdf, ReactiveFormsModule],
  template: `<app-campo-pdf [formControl]="controle" />`,
})
class Host {
  controle = new FormControl<File | null>(null);
}

describe('CampoPdf', () => {
  let fixture: ComponentFixture<Host>;
  const el = () => fixture.nativeElement as HTMLElement;
  const input = () => el().querySelector<HTMLInputElement>('[data-testid="input-pdf"]')!;
  const pdf = new File([new Uint8Array(2048)], 'monografia.pdf', { type: 'application/pdf' });

  const selecionar = async (arquivo: File) => {
    Object.defineProperty(input(), 'files', { value: [arquivo], configurable: true });
    input().dispatchEvent(new Event('change'));
    await fixture.whenStable();
  };

  beforeEach(async () => {
    fixture = TestBed.createComponent(Host);
    await fixture.whenStable();
  });

  it('aceita só PDF no seletor de arquivos', () => {
    expect(input().accept).toBe('application/pdf,.pdf');
  });

  it('selecionar um arquivo atualiza o controle e mostra nome e tamanho', async () => {
    await selecionar(pdf);
    expect(fixture.componentInstance.controle.value).toBe(pdf);
    expect(fixture.componentInstance.controle.touched).toBe(true);
    expect(el().querySelector('[data-testid="pdf-selecionado"]')?.textContent).toContain('monografia.pdf · 2 KB');
  });

  it('remover limpa o controle', async () => {
    await selecionar(pdf);
    const remover = Array.from(el().querySelectorAll('button')).find((b) => b.textContent?.includes('Remover'))!;
    remover.click();
    await fixture.whenStable();
    expect(fixture.componentInstance.controle.value).toBeNull();
    expect(el().querySelector('[data-testid="pdf-selecionado"]')).toBeNull();
  });

  it('reflete valores definidos pelo formulário (ex.: reset)', async () => {
    fixture.componentInstance.controle.setValue(pdf);
    await fixture.whenStable();
    expect(el().textContent).toContain('monografia.pdf');

    fixture.componentInstance.controle.reset();
    await fixture.whenStable();
    expect(el().textContent).toContain('Nenhum arquivo selecionado.');
  });

  it('desabilitado não deixa escolher nem remover', async () => {
    fixture.componentInstance.controle.disable();
    await fixture.whenStable();
    for (const b of Array.from(el().querySelectorAll('button'))) expect(b.disabled).toBe(true);
  });
});
