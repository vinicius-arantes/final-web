import { HttpResourceRef } from '@angular/common/http';

/**
 * Lê o valor de um httpResource sem lançar exceção.
 * Em estado de erro, `value()` LANÇA — e isso quebra a renderização da tela.
 */
export function valorSeguro<T>(recurso: HttpResourceRef<T | undefined>, padrao: T): T {
  return recurso.hasValue() ? (recurso.value() as T) : padrao;
}

/** Parâmetro `?search=` só quando há termo (busca vazia lista tudo) */
export function paramsBusca(termo: string): Record<string, string> {
  const t = termo.trim();
  return t ? { search: t } : {};
}
