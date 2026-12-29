import type { ComponentPropsWithoutRef, Ref } from 'react';

/**
 * Опция выпадающего списка Combobox.
 */
export type ComboboxOption = {
  /** Уникальное значение: React key, идентичность активной опции и результат выбора. */
  value: string;
  /** Отображаемый текст опции (участвует в фильтрации). */
  label: string;
  /** Дополнительное описание; связывается через `aria-describedby` и в фильтрации не участвует. */
  description?: string;
  /** URL декоративной иконки; рендерится с `alt=""`, доступное имя опции остаётся `label`. */
  iconUrl?: string;
};

/**
 * Собственные пропсы компонента Combobox.
 *
 * Контракт controlled-компонента: `values` — единственный источник истины
 * выбранных значений, `onChange(next)` получает следующий массив значений.
 * Компонент не хранит выбранные значения внутри.
 *
 * Доступное имя вычисляется по приоритету:
 * `label` > `ariaLabel` > `placeholder` > fallback `t('comboboxLabel')`.
 * `label` рендерится как видимая подпись с `htmlFor`; `ariaLabel` применяется
 * только при отсутствии `label` (иначе `aria-label` не выставляется).
 *
 * `ref` пробрасывается на нативный `<input>`; `id` управляет id поля ввода
 * и производными id списка/опций. Нативные пропсы (`name`, `autoComplete`,
 * `data-*` и т.п.) пробрасываются на `<input>`; `name` относится к полю
 * поиска, а не к выбранным значениям. `className` остаётся на корне.
 * Внутренние ARIA-атрибуты и обработчики событий не переопределяются.
 */
export type ComboboxOwnProps = {
  /** Выбранные значения (controlled, источник истины). */
  values: string[];
  /** Список опций; значения `value` должны быть уникальными. */
  options: ComboboxOption[];
  /** Колбэк со следующим массивом выбранных значений. */
  onChange: (values: string[]) => void;
  /** Видимая подпись поля (связывается через `htmlFor`); приоритетнее `ariaLabel`. */
  label?: string;
  /** Доступное имя без видимой подписи; используется только когда `label` не задан. */
  ariaLabel?: string;
  /** Плейсхолдер поля; также fallback доступного имени после `label`/`ariaLabel`. */
  placeholder?: string;
  /** Текст пустого состояния; переопределяет перевод `t('comboboxNoOptions')`. */
  emptyText?: string;
  /** Дополнительный класс, добавляемый к корневому элементу. */
  className?: string;
  /** Блокирует взаимодействие и закрывает открытую панель. */
  disabled?: boolean;
  /** id поля ввода; от него также строятся id списка и опций. */
  id?: string;
  /** Ref на нативный `<input>`. */
  ref?: Ref<HTMLInputElement>;
};

type ComboboxNativeProps = Omit<
  ComponentPropsWithoutRef<'input'>,
  | 'id'
  | 'value'
  | 'defaultValue'
  | 'checked'
  | 'defaultChecked'
  | 'onChange'
  | 'onBlur'
  | 'onFocus'
  | 'onClick'
  | 'onKeyDown'
  | 'role'
  | 'aria-label'
  | 'aria-labelledby'
  | 'aria-describedby'
  | 'aria-controls'
  | 'aria-expanded'
  | 'aria-activedescendant'
  | 'aria-autocomplete'
  | 'aria-invalid'
  | 'aria-busy'
  | 'aria-required'
  | 'className'
  | 'disabled'
  | 'placeholder'
  | 'size'
  | 'readOnly'
  | 'children'
>;

/**
 * Props компонента Combobox: собственные пропсы плюс безопасные нативные
 * пропсы `<input>` (без внутренних ARIA/событий и controlled-полей).
 */
export type ComboboxProps = ComboboxOwnProps & ComboboxNativeProps;
