import type { ButtonSize } from '@/shared/ui/Button';
import type { LucideIcon } from 'lucide-react';
import type { ComponentPropsWithoutRef, Ref } from 'react';

/**
 * Контракт подсветки синтаксиса для `variant="block"`:
 * consumers помечают потомков атрибутом `data-code-token` со значением типа
 * `CodeTokenType` (`'keyword' | 'string' | 'number' | 'punctuation' | 'property'`);
 * типизированный способ задать атрибут — helper `codeTokenProps(type)`
 * (`<span {...codeTokenProps('keyword')}>`).
 * Соответствующие стили scoped под `.blockContainer` в `CodeBlock.module.scss`;
 * глобальные классы не используются, и потребители не должны на них полагаться.
 */

export type CodeTokenType = 'keyword' | 'string' | 'number' | 'punctuation' | 'property';

export type CodeSize = 'sm' | 'md' | 'lg';
export type CodeVariant = 'inline' | 'block';
export type KnownCodeLanguage =
  'typescript' | 'javascript' | 'css' | 'html' | 'json' | 'bash' | 'python';
/**
 * Язык программирования.
 * Известные значения (`KnownCodeLanguage`, runtime-список `CODE_LANGUAGES`
 * в `model/constants.ts`) дают автодополнение; произвольная строка сохраняется
 * для обратной совместимости.
 */
export type CodeLanguage = KnownCodeLanguage | (string & {});

export interface CodeIcons {
  /** Иконка копирования */
  copy?: LucideIcon;
  /** Иконка успешного копирования */
  copied?: LucideIcon;
}

/**
 * Общие props обоих вариантов `Code`.
 * Нативные `ComponentPropsWithoutRef` дополняют их в `CodeInlineProps`/`CodeBlockProps`.
 */
interface CodeCommonProps {
  /** Код для отображения */
  children: React.ReactNode;
  /** Размер (inline — класс размера; block — только `data-size` стилевой хук) */
  size?: CodeSize;
  /** Копировать по клику */
  copyable?: boolean;
  /** Дополнительный класс */
  className?: string;
  /** Отключить копирование */
  disabled?: boolean;
  /**
   * Legacy-callback при копировании: вызывается ТОЛЬКО при успешном копировании
   * (без аргумента). Для обработки ошибок и toast-уведомлений используйте
   * `onCopyResult(success)`; оба callback могут быть переданы одновременно.
   */
  onCopy?: () => void;
  /** Результат копирования: true — успех, false — ошибка. Тост/уведомление решает consumer (Inversion of Control) */
  onCopyResult?: (success: boolean) => void;
  /** Показывать скелетон загрузки */
  skeleton?: boolean;
  /** Таймаут сброса состояния isCopied, мс (по умолчанию 2000) */
  copyTimeout?: number;
  /** Внешний keydown на корневом элементе (inline: перед активацией копирования; block: на region-контейнере) */
  onKeyDown?: (e: React.KeyboardEvent<HTMLElement>) => void;
  /**
   * Accessibility label (имеет приоритет над нативным/дочерним aria-label;
   * обрезается по краям, пустая/пробельная строка игнорируется)
   */
  ariaLabel?: string;
}

type InlineNativeProps = Omit<
  ComponentPropsWithoutRef<'code'>,
  | 'children'
  | 'className'
  | 'onCopy'
  | 'title'
  | 'role'
  | 'tabIndex'
  | 'aria-label'
  | 'aria-busy'
  | 'onKeyDown'
>;

/**
 * Props inline-варианта `Code` (и `CodeInlineUi`).
 * Расширяет нативные props `<code>`; конфликтующие/управляемые атрибуты
 * (`children`, `className`, `onCopy`, `title`, `role`, `tabIndex`,
 * `aria-label`, `aria-busy`, `onKeyDown`) исключены: `ariaLabel` имеет приоритет,
 * а `role`/`tabIndex`/`aria-describedby` управляются компонентом.
 * `aria-busy` тоже управляется компонентом: inline выставляет его только пока
 * копирование в процессе; у интерактивного asChild-ребёнка собственный
 * `aria-busy` сохраняется (props ребёнка переопределяют rest).
 */
export interface CodeInlineProps extends CodeCommonProps, InlineNativeProps {
  /** Рендерить как дочерний элемент (Radix Slot pattern) */
  asChild?: boolean;
  /** Ref на корневой `<code>` (или на дочерний элемент в asChild) */
  ref?: Ref<HTMLElement>;
}

type BlockNativeProps = Omit<
  ComponentPropsWithoutRef<'div'>,
  | 'children'
  | 'className'
  | 'onCopy'
  | 'title'
  | 'role'
  | 'tabIndex'
  | 'aria-label'
  | 'aria-busy'
  | 'onKeyDown'
>;

/**
 * Props block-варианта `Code` (и `CodeBlockUi`).
 * Расширяет нативные props `<div>`; `title` зарезервирован под заголовок
 * header-панели, `role`/`tabIndex`/`aria-label` управляются компонентом
 * (`ariaLabel` имеет приоритет); `aria-busy` не выставляется на корне блока
 * (loading объявляется статусом skeleton-корня или loading-кнопкой).
 * Landmark `role="region"` + `aria-label` выставляется на корне только при
 * явном непустом имени
 * (`ariaLabel` или `title` после `trim`); пустое/пробельное имя игнорируется.
 * `size` доступен как `data-size` стилевой хук на корне; `data-testid`
 * consumer переопределяет дефолтный `code-block`.
 */
export interface CodeBlockProps extends CodeCommonProps, BlockNativeProps {
  /** Язык программирования */
  language?: CodeLanguage;
  /** Показать нумерацию строк */
  showLineNumbers?: boolean;
  /** Максимальная высота */
  maxHeight?: string;
  /** Заголовок */
  title?: string;
  /** Кастомные иконки */
  icons?: CodeIcons;
  /** Размер кнопки копирования */
  copyButtonSize?: ButtonSize;
  /** Ref на корневой `<div>` блока */
  ref?: Ref<HTMLDivElement>;
}

/**
 * Discriminated union по `variant`:
 * - inline (по умолчанию) принимает только inline-props (без `language`,
 *   `showLineNumbers`, `maxHeight`, `title`, `icons`, `copyButtonSize`);
 * - block требует `variant: 'block'` и не принимает `asChild`.
 */
export type CodeProps =
  (CodeInlineProps & { variant?: 'inline' }) | (CodeBlockProps & { variant: 'block' });
