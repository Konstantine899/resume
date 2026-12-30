import type { ButtonSize } from '@/shared/ui/Button';
import type { LucideIcon } from 'lucide-react';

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

export interface CodeInlineProps {
  /** Код для отображения */
  children: React.ReactNode;
  /** Размер */
  size?: CodeSize;
  /** Копировать по клику */
  copyable?: boolean;
  /** Дополнительный класс */
  className?: string;
  /** Отключить копирование */
  disabled?: boolean;
  /** Рендерить как дочерний элемент (Radix Slot pattern) */
  asChild?: boolean;
  /** Accessibility label */
  ariaLabel?: string;
  /** Внешний keydown на корневом элементе (до активации копирования; preventDefault отменяет активацию) */
  onKeyDown?: (e: React.KeyboardEvent<HTMLElement>) => void;
}

export interface CodeBlockProps {
  /** Код для отображения */
  children: React.ReactNode;
  /** Размер */
  size?: CodeSize;
  /** Язык программирования */
  language?: CodeLanguage;
  /** Показать нумерацию строк */
  showLineNumbers?: boolean;
  /** Копировать по клику */
  copyable?: boolean;
  /** Максимальная высота */
  maxHeight?: string;
  /** Дополнительный класс */
  className?: string;
  /** Заголовок */
  title?: string;
  /** Отключить копирование */
  disabled?: boolean;
  /** Accessibility label */
  ariaLabel?: string;
  /** Кастомные иконки */
  icons?: CodeIcons;
  /** Размер кнопки копирования */
  copyButtonSize?: ButtonSize;
  /** Внешний keydown на корневом контейнере (region); кнопка копирования сохраняет нативные Enter/Space */
  onKeyDown?: (e: React.KeyboardEvent<HTMLElement>) => void;
}

export interface CodeProps {
  /** Код для отображения */
  children: React.ReactNode;
  /** Вариант отображения */
  variant?: CodeVariant;
  /** Размер */
  size?: CodeSize;
  /** Язык программирования */
  language?: CodeLanguage;
  /** Показать нумерацию строк (для block) */
  showLineNumbers?: boolean;
  /** Копировать по клику */
  copyable?: boolean;
  /** Максимальная высота (для block) */
  maxHeight?: string;
  /** Дополнительный класс */
  className?: string;
  /** Заголовок для block variant */
  title?: string;
  /** Callback при копировании */
  onCopy?: () => void;
  /** Результат копирования: true — успех, false — ошибка. Тост/уведомление решает consumer (Inversion of Control) */
  onCopyResult?: (success: boolean) => void;
  /** Отключить копирование */
  disabled?: boolean;
  /** Accessibility label */
  ariaLabel?: string;
  /** Кастомные иконки */
  icons?: CodeIcons;
  /** Размер кнопки копирования */
  copyButtonSize?: ButtonSize;
  /** Показывать скелетон загрузки */
  skeleton?: boolean;
  /** Рендерить как дочерний элемент (Radix Slot pattern, только inline variant) */
  asChild?: boolean;
  /** Таймаут сброса состояния isCopied, мс (по умолчанию 2000) */
  copyTimeout?: number;
  /** Внешний keydown на корневом элементе (inline: перед активацией копирования; block: на region-контейнере) */
  onKeyDown?: (e: React.KeyboardEvent<HTMLElement>) => void;
}
