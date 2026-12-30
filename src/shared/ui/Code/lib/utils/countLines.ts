import { extractTextFromNode } from './extractTextFromNode';

/**
 * Подсчитывает количество строк в уже извлечённом тексте.
 *
 * @param text - Текст для подсчёта строк
 * @returns Количество строк (0 для пустого текста)
 */
export const countTextLines = (text: string): number => (text ? text.split('\n').length : 0);

/**
 * Подсчитывает количество строк в React.ReactNode.
 * Использует extractTextFromNode для извлечения текста и подсчёта строк.
 *
 * @param node - React-узел для подсчёта строк
 * @returns Количество строк (0 для пустого текста)
 */
export const countLines = (node: React.ReactNode): number =>
  countTextLines(extractTextFromNode(node));
