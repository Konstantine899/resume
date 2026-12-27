/**
 * Извлекает чистый текст из React.ReactNode, рекурсивно обходя JSX-дерево.
 * Поддерживает строки, числа, bigint, boolean, null, undefined, массивы, ReactElement.
 *
 * Для функциональных компонентов без hooks — пытается извлечь текст через вызов функции.
 * Для компонентов с hooks — извлекает текст из props.children (требуется явная передача).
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

  if (typeof node !== 'object' || !('props' in node)) return '';

  const reactNode = node as React.ReactElement;
  const props = reactNode.props as { children?: React.ReactNode } & Record<string, unknown>;

  // Для функциональных компонентов пытаемся извлечь текст
  if (typeof reactNode.type === 'function') {
    // Пробуем вызвать компонент (работает для простых функций без hooks)
    try {
      const componentFn = reactNode.type as React.FC<typeof props>;
      const rendered = componentFn(props);
      // Проверяем, что это не Promise (не async компонент)
      if (rendered && typeof (rendered as Promise<unknown>).then !== 'function') {
        return extractTextFromNode(rendered as React.ReactNode);
      }
    } catch {
      // Компонент использует hooks или контекст — извлекаем из children
    }
  }

  // Для обычных HTML-элементов и fallback компонентов извлекаем children
  return extractTextFromNode(props.children);
};
