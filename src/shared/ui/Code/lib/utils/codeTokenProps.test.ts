import { describe, expect, it } from 'vitest';
import type { CodeTokenType } from '../../model/types';
import { codeTokenProps } from './codeTokenProps';

describe('codeTokenProps', () => {
  const tokenTypes: readonly CodeTokenType[] = [
    'keyword',
    'string',
    'number',
    'punctuation',
    'property',
  ];

  it('возвращает ровно один атрибут data-code-token для каждого допустимого типа', () => {
    for (const type of tokenTypes) {
      const result = codeTokenProps(type);

      expect(result).toEqual({ 'data-code-token': type });
      expect(Object.keys(result)).toEqual(['data-code-token']);
    }
  });

  it('объединяется с props потребителя при spread', () => {
    const result = { className: 'x', ...codeTokenProps('keyword') };

    expect(result).toEqual({ className: 'x', 'data-code-token': 'keyword' });
    expect(Object.keys(result)).toEqual(['className', 'data-code-token']);
  });
});
