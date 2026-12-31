/**
 * Возвращает поверхностную копию объекта без перечисленных ключей.
 * Используется для отсечения публичных Code-only props перед пробросом
 * нативных rest-props на DOM-элемент.
 *
 * Копирует собственные перечисляемые свойства (включая символьные ключи)
 * через spread; исходный объект не мутируется. Неперечисляемые свойства и
 * прототип не копируются.
 */
export const omitProps = <T extends object, K extends keyof T>(
  source: T,
  keys: readonly K[]
): Omit<T, K> => {
  const result = { ...source } as Record<PropertyKey, unknown>;
  for (const key of keys) {
    delete result[key];
  }
  return result as Omit<T, K>;
};
