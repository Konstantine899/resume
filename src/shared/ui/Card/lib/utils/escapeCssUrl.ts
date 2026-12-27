/**
 * Экранирует URL для вставки в CSS `url('...')`:
 * убирает переводы строк, экранирует обратный слэш и одинарную кавычку.
 */
export const escapeCssUrl = (url: string): string =>
  url.replace(/[\r\n\\']/g, (char) => (char === '\\' || char === "'" ? `\\${char}` : ''));
