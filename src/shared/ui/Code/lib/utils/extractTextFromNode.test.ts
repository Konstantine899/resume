import { describe, it, expect, vi } from 'vitest';
import { Fragment, createElement, forwardRef, memo, useState } from 'react';
import { extractTextFromNode } from './extractTextFromNode';

describe('extractTextFromNode', () => {
  it('извлекает текст из строки', () => {
    expect(extractTextFromNode('const x = 10;')).toBe('const x = 10;');
  });

  it('извлекает текст из числа', () => {
    expect(extractTextFromNode(42)).toBe('42');
  });

  it('извлекает текст из bigint', () => {
    expect(extractTextFromNode(BigInt(100))).toBe('100');
  });

  it('возвращает пустую строку для boolean', () => {
    expect(extractTextFromNode(true)).toBe('');
    expect(extractTextFromNode(false)).toBe('');
  });

  it('возвращает пустую строку для null', () => {
    expect(extractTextFromNode(null)).toBe('');
  });

  it('возвращает пустую строку для undefined', () => {
    expect(extractTextFromNode(undefined)).toBe('');
  });

  it('извлекает текст из массива узлов', () => {
    expect(extractTextFromNode(['const ', 'x', ' = ', 10, ';'])).toBe('const x = 10;');
  });

  it('извлекает текст из ReactElement с children', () => {
    const element = createElement('span', null, 'const');
    expect(extractTextFromNode(element)).toBe('const');
  });

  it('рекурсивно извлекает текст из вложенных ReactElement', () => {
    const element = createElement(
      'div',
      null,
      createElement('span', null, 'const'),
      ' ',
      createElement('span', null, 'x'),
      ' = ',
      createElement('span', null, '10'),
      ';'
    );
    expect(extractTextFromNode(element)).toBe('const x = 10;');
  });

  it('извлекает текст из React.Fragment', () => {
    const element = createElement(
      Fragment,
      null,
      createElement('span', null, 'a'),
      'b',
      createElement(Fragment, null, 'c')
    );
    expect(extractTextFromNode(element)).toBe('abc');
  });

  it('извлекает текст из вложенных массивов', () => {
    expect(extractTextFromNode([['a', 'b'], ['c']])).toBe('abc');
  });

  it('обрабатывает пустой массив', () => {
    expect(extractTextFromNode([])).toBe('');
  });

  it('обрабатывает пустую строку', () => {
    expect(extractTextFromNode('')).toBe('');
  });

  it('обрабатывает объект без props (не ReactElement)', () => {
    // Создаём объект, похожий на ReactNode, но без props
    const nonReactNode = { foo: 'bar' } as unknown as React.ReactNode;
    expect(extractTextFromNode(nonReactNode)).toBe('');
  });

  it('не вызывает функциональный компонент и возвращает пустую строку', () => {
    const Component = vi.fn(() => createElement('span', null, 'Hello'));
    const element = createElement(Component);
    expect(extractTextFromNode(element)).toBe('');
    expect(Component).not.toHaveBeenCalled();
  });

  it('не падает на компоненте с hooks и возвращает пустую строку', () => {
    const Hookful = () => {
      const [value] = useState(0);
      return createElement('span', null, `value ${value}`);
    };
    const element = createElement(Hookful);
    expect(() => extractTextFromNode(element)).not.toThrow();
    expect(extractTextFromNode(element)).toBe('');
  });

  it('возвращает пустую строку для forwardRef и memo компонентов', () => {
    const Forward = forwardRef<HTMLSpanElement>((_, ref) =>
      createElement('span', { ref }, 'forward')
    );
    const Memo = memo(() => createElement('span', null, 'memo'));
    expect(extractTextFromNode(createElement(Forward))).toBe('');
    expect(extractTextFromNode(createElement(Memo))).toBe('');
  });
});
