import { TestBed } from '@angular/core/testing';
import { STATUS_OPCOES } from '../../core/models';
import { StatusBadge } from './status-badge';

describe('StatusBadge', () => {
  for (const { valor, rotulo } of STATUS_OPCOES) {
    it(`status ${valor} → "${rotulo}"`, async () => {
      const fixture = TestBed.createComponent(StatusBadge);
      fixture.componentRef.setInput('status', valor);
      await fixture.whenStable();
      const el = fixture.nativeElement as HTMLElement;
      expect(el.getAttribute('data-status')).toBe(valor);
      expect(el.textContent).toContain(rotulo);
    });
  }
});
