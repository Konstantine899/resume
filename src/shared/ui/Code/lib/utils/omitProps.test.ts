import { describe, expect, it } from 'vitest';
import { omitProps } from './omitProps';

describe('omitProps', () => {
  it('удаляет перечисленные ключи и сохраняет остальные значения', () => {
    const source = { keep: 'yes', drop: 'no', count: 2 };
    const result = omitProps(source, ['drop']);

    expect(result).toEqual({ keep: 'yes', count: 2 });
    expect('drop' in result).toBe(false);
  });

  it('сохраняет символьные ключи', () => {
    const symbolKey = Symbol('meta');
    const source = { drop: 'no', keep: 'yes', [symbolKey]: 'symbol-value' };
    const result = omitProps(source, ['drop']);

    expect(result.keep).toBe('yes');
    expect(result[symbolKey]).toBe('symbol-value');
    expect(Object.getOwnPropertySymbols(result)).toEqual([symbolKey]);
  });

  it('не мутирует исходный объект', () => {
    const source = { keep: 'yes', drop: 'no' };
    omitProps(source, ['drop']);

    expect(source).toEqual({ keep: 'yes', drop: 'no' });
  });

  it('игнорирует отсутствующий ключ', () => {
    const source: { keep: string; drop?: string } = { keep: 'yes' };
    const result = omitProps(source, ['drop']);

    expect(result).toEqual({ keep: 'yes' });
  });
});
