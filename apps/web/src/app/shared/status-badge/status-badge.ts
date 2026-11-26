import { Component, computed, input } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { rotuloDe, STATUS_OPCOES, TccStatus } from '../../core/models';

const ICONES: Record<TccStatus, string> = {
  '0': 'edit_note',
  '1': 'send',
  '2': 'check_circle',
  '3': 'cancel',
};

/** Selo colorido do status do TCC. Cor e ícone, nunca só a cor (acessibilidade). */
@Component({
  selector: 'app-status-badge',
  imports: [MatIconModule],
  template: `<mat-icon aria-hidden="true">{{ icone() }}</mat-icon>{{ rotulo() }}`,
  host: {
    class: 'status-badge',
    '[attr.data-status]': 'status()',
  },
  styles: `
    :host {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      padding: 2px 10px 2px 6px;
      border-radius: 999px;
      font: var(--mat-sys-label-medium);
      white-space: nowrap;
    }
    /* :host na frente vence os estilos de ícone do mat-menu-item quando o badge está num menu */
    :host .mat-icon { font-size: 16px; width: 16px; height: 16px; margin: 0; color: inherit; }
    :host([data-status='0']) { background: #eceff1; color: #37474f; }
    :host([data-status='1']) { background: #e3f2fd; color: #0d47a1; }
    :host([data-status='2']) { background: #e8f5e9; color: #1b5e20; }
    :host([data-status='3']) { background: #ffebee; color: #b71c1c; }
  `,
})
export class StatusBadge {
  readonly status = input.required<TccStatus>();
  protected readonly rotulo = computed(() => rotuloDe(STATUS_OPCOES, this.status()));
  protected readonly icone = computed(() => ICONES[this.status()] ?? 'help');
}
