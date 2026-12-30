/**
 * Возвращает поверхностную копию объекта без перечисленных ключей.
 * Используется для отсечения публичных Code-only props перед пробросом
 * нативных rest-props на DOM-элемент.
 */
export const omitProps = <T extends object, K extends keyof T>(
  source: T,
  keys: readonly K[]
): Omit<T, K> => {
  const omitted = new Set<PropertyKey>(keys);
  const result = Object.fromEntries(Object.entries(source).filter(([key]) => !omitted.has(key)));
  return result as Omit<T, K>;
};
