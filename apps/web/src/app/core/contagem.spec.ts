import { contarPor } from './contagem';

describe('contarPor', () => {
  it('conta por FK e ignora nulos', () => {
    const itens = [{ fk: 1 }, { fk: 2 }, { fk: 1 }, { fk: null }];
    const c = contarPor(itens, (i) => i.fk);
    expect(c.get(1)).toBe(2);
    expect(c.get(2)).toBe(1);
    expect(c.get(3)).toBeUndefined();
    expect(c.size).toBe(2);
  });
});
