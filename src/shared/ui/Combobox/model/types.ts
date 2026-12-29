import type { ComponentPropsWithoutRef, Ref } from 'react';

/**
 * Опция выпадающего списка Combobox.
 */
export type ComboboxOption = {
  /** Уникальное значение: React key, идентичность активной опции и результат выбора. */
  readonly value: string;
  /** Отображаемый текст опции (участвует в фильтрации). */
  readonly label: string;
  /** Дополнительное описание; связывается через `aria-describedby` и в фильтрации не участвует. */
  readonly description?: string;
  /** URL декоративной иконки; рендерится с `alt=""`, доступное имя опции остаётся `label`. */
  readonly iconUrl?: string;
};

/**
 * Собственные пропсы компонента Combobox.
 *
 * Контракт controlled-компонента: `values` — единственный источник истины
 * выбранных значений (readonly-массив), `onChange(next)` получает следующий
 * мутабельный массив значений. Компонент не хранит выбранные значения внутри.
 *
 * Доступное имя вычисляется по приоритету:
 * `label` > `ariaLabel` > `placeholder` > fallback `t('comboboxLabel')`.
 * `label` рендерится как видимая подпись с `htmlFor`; `ariaLabel` применяется
 * только при отсутствии `label` (иначе `aria-label` не выставляется).
 *
 * `ref` пробрасывается на нативный `<input>`; `id` управляет id поля ввода
 * и производными id списка/опций. Нативные пропсы (`name`, `form`,
 * `autoComplete`, `data-*` и т.п.) пробрасываются на `<input>` поиска;
 * `name` относится к полю поиска и не сериализует выбранные `values`.
 * `className` остаётся на корне.
 *
 * Из нативных пропсов `<input>` намеренно исключены:
 * - управляемые/принадлежащие компоненту: `value`, `defaultValue`, `checked`,
 *   `defaultChecked`, `onChange`, `onBlur`, `onFocus`, `onClick`, `onKeyDown`;
 * - дубли собственных пропсов: `id`, `className`, `disabled`, `placeholder`,
 *   `required`;
 * - внутренние role/ARIA: `role`, `aria-label`, `aria-labelledby`,
 *   `aria-describedby`, `aria-controls`, `aria-expanded`,
 *   `aria-activedescendant`, `aria-autocomplete`, `aria-invalid`, `aria-busy`,
 *   `aria-required`;
 * - намеренно неподдерживаемые нативные атрибуты: `list`, `type`, `size`,
 *   `readOnly`, `children` (собственный listbox заменяет datalist; поле поиска;
 *   нет модели size/readOnly/children).
 *
 * Собственные `required`, `error` и `helperText` передаются в `Input`,
 * который сам владеет `aria-invalid`, `aria-required` и `aria-describedby`.
 * `required` означает обязательность выбора значения: в `Input` он передаётся
 * с `nativeRequired={false}`, поэтому выставляются `aria-required="true"` и
 * индикатор в `label`, но нативного `required` на `<input>` поиска нет
 * (выбранные значения живут в `values`, а `query` — временный фильтр);
 * нативная валидация constraint validation не используется. Пользовательский
 * `aria-describedby` не поддерживается (`Input` перезаписывает его) —
 * используйте `error`/`helperText`.
 *
 * `query` — временное состояние фильтра: очищается при каждом закрытии панели
 * (Escape, Tab, blur, клик снаружи, disable, выбор опции, удаление чипа).
 */
export type ComboboxOwnProps = {
  /** Выбранные значения (controlled, источник истины; readonly-массив). */
  values: readonly string[];
  /** Список опций; значения `value` должны быть уникальными. */
  options: readonly ComboboxOption[];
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
  /**
   * Ошибка поля. Передаётся в `Input`: рендерится с `role="alert"`, выставляет
   * `aria-invalid="true"` и связывается через `aria-describedby`; приоритетнее
   * `helperText` (helper при ошибке не рендерится).
   */
  error?: string;
  /**
   * Подсказка под полем. Передаётся в `Input`: рендерится и связывается через
   * `aria-describedby`; скрывается, когда задан `error`.
   */
  helperText?: string;
  /**
   * Обязательность выбора значения. Передаётся в `Input` с
   * `nativeRequired={false}`: выставляются `aria-required="true"` и индикатор
   * обязательности в `label`, без нативного `required` на поле поиска
   * (нативная валидация constraint validation не используется).
   */
  required?: boolean;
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
  | 'list'
  | 'type'
  | 'required'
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
