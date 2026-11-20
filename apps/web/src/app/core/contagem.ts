import { Id } from './models';

/** Conta quantos itens apontam para cada ID (ex.: professores por departamento) */
export function contarPor<T>(itens: readonly T[], fk: (item: T) => Id | null | undefined): ReadonlyMap<Id, number> {
  const contagem = new Map<Id, number>();
  for (const item of itens) {
    const id = fk(item);
    if (id != null) contagem.set(id, (contagem.get(id) ?? 0) + 1);
  }
  return contagem;
}
