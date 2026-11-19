import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { App } from './app';
import { NAVEGACAO } from './core/navegacao';

describe('App', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [provideRouter([])],
    }).compileComponents();
  });

  it('renderiza o cabeçalho e um link de menu para cada item de navegação', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;

    expect(el.querySelector('header')?.textContent).toContain('Gestão de TCCs');
    const links = Array.from(el.querySelectorAll('nav a'));
    expect(links.map((a) => a.textContent?.trim())).toEqual(NAVEGACAO.map((n) => `${n.icone}${n.rotulo}`.trim()));
    expect(links.map((a) => a.getAttribute('href'))).toEqual(NAVEGACAO.map((n) => n.rota));
  });
});
