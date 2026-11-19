import { Component, input } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';

/** Placeholder das telas que ainda serão implementadas (etapas 7–12) */
@Component({
  selector: 'app-em-construcao',
  imports: [MatIconModule],
  template: `
    <h1>{{ titulo() }}</h1>
    <p class="aviso"><mat-icon>construction</mat-icon> Tela em construção.</p>
  `,
  styles: `.aviso { display: flex; align-items: center; gap: 8px; color: var(--mat-sys-on-surface-variant); }`,
})
export class EmConstrucao {
  /** Vem de `data.titulo` da rota (withComponentInputBinding) */
  readonly titulo = input('');
}
