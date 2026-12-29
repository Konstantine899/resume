import { Fragment } from 'react';

/**
 * Извлекает чистый текст из React.ReactNode, рекурсивно обходя JSX-дерево.
 * Поддерживает строки, числа, bigint, boolean, null, undefined, массивы,
 * React.Fragment и host-элементы (`typeof type === 'string'`).
 *
 * Функциональные и классовые компоненты, а также `forwardRef`/`memo`-обёртки
 * не вызываются — их текст в DOM-дереве недоступен без рендера. Это
 * намеренно: вызов компонента как функции исполняет hooks вне React и ломает
 * дерево. Для копирования текста компонентного контента используется
 * `getText` (чтение `textContent` из отрендеренного DOM).
 * Порталы и не-массивные iterable-узлы не обходятся.
 *
 * @param node - React-узел для извлечения текста
 * @returns Чистый текст без HTML-разметки
 */
export const extractTextFromNode = (node: React.ReactNode): string => {
  if (typeof node === 'string' || typeof node === 'number' || typeof node === 'bigint') {
    return String(node);
  }
  if (!node || typeof node === 'boolean') return '';

  if (Array.isArray(node)) {
    return node.map(extractTextFromNode).join('');
  }

  if (typeof node !== 'object' || !('props' in node) || !('type' in node)) return '';

  const reactNode = node as React.ReactElement;
  const props = reactNode.props as { children?: React.ReactNode } & Record<string, unknown>;

  // Host-элементы ('div', 'span', 'code', ...) и React.Fragment обходим по children.
  if (reactNode.type === Fragment || typeof reactNode.type === 'string') {
    return extractTextFromNode(props.children);
  }

  // Function/class/forwardRef/memo компоненты не вызываем.
  return '';
};
