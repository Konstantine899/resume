import type { CodeTokenType } from '../../model/types';

/**
 * Типизированный публичный helper для стилевого контракта `data-code-token`.
 *
 * Возвращает объект с единственным атрибутом `data-code-token`, значение
 * которого ограничено типом `CodeTokenType` (`'keyword' | 'string' | 'number' |
 * 'punctuation' | 'property'`). Потребитель раскидывает результат на свой
 * элемент (`<span {...codeTokenProps('keyword')}>`); соответствующие
 * scoped-селекторы живут в `CodeBlock.module.scss`.
 */
export const codeTokenProps = (type: CodeTokenType): { 'data-code-token': CodeTokenType } => ({
  'data-code-token': type,
});
