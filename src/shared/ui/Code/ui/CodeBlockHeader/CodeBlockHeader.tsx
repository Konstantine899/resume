import { useLanguage } from '@/shared/lib/i18n/hooks';
import { classNames } from '@/shared/lib/utils/classNames';
import { ButtonWithIcon, type ButtonSize } from '@/shared/ui/Button';
import { Icon } from '@/shared/ui/Icon';
import { AlertTriangle, Check, Copy } from 'lucide-react';
import { memo } from 'react';
import type { CodeIcons, CodeLanguage } from '../../model/types';
import { CODE_DEFAULTS } from '../../model/constants';
import styles from './CodeBlockHeader.module.scss';

const TERMINAL_DOT_KEYS = ['red', 'yellow', 'green'] as const;

export interface CodeBlockHeaderProps {
  /** Язык программирования */
  language?: CodeLanguage;
  /** Заголовок */
  title?: string;
  /** Копировать по клику */
  copyable?: boolean;
  /** Скопировано */
  isCopied?: boolean;
  /** Ошибка копирования */
  isError?: boolean;
  /** Копирование в процессе (pending clipboard write) */
  isCopying?: boolean;
  /** Callback копирования */
  onCopy?: () => void;
  /** Отключить */
  disabled?: boolean;
  /** Кастомные иконки */
  icons?: CodeIcons;
  /** Размер кнопки */
  copyButtonSize?: ButtonSize;
}

/**
 * CodeBlockHeader UI Component
 * Header с terminal dots, language/title и copy button справа вверху
 *
 * @param language - Язык программирования (отображается в badge)
 * @param title - Заголовок файла
 * @param copyable - Показывать кнопку копирования
 * @param isCopied - Состояние "скопировано"
 * @param isError - Состояние "ошибка копирования"
 * @param onCopy - Callback копирования
 * @param disabled - Отключить копирование
 * @param icons - Кастомные иконки copy/copied
 * @param copyButtonSize - Размер кнопки копирования
 *
 * Copy button несёт стабильные `data-size` и `data-color-scheme` атрибуты
 * как тестовые/стилевые хуки вместо зависимости от внутренних классов кнопки.
 */
const CodeBlockHeaderInner = ({
  language,
  title,
  copyable = CODE_DEFAULTS.copyable,
  isCopied = false,
  isError = false,
  isCopying = false,
  onCopy,
  disabled = CODE_DEFAULTS.disabled,
  icons,
  copyButtonSize = CODE_DEFAULTS.copyButtonSize,
}: CodeBlockHeaderProps) => {
  const { t } = useLanguage();
  const copiedLabel = isCopied ? t('copied') : undefined;
  const showError = isError && !isCopied;
  const colorScheme = isCopied ? 'success' : showError ? 'danger' : 'brand';

  return (
    <div className={styles.blockHeader}>
      <div className={styles.blockHeaderLeft}>
        {/* Terminal dots */}
        <div className={styles.terminalDots} aria-hidden="true">
          {TERMINAL_DOT_KEYS.map((color) => (
            <div key={color} className={classNames(styles.dot, styles[color])} />
          ))}
        </div>

        {/* Language & Title */}
        {(language || title) && (
          <div className={styles.blockTitle}>
            {language && <span className={styles.language}>{language}</span>}
            {language && title && (
              <span className={styles.separator} aria-hidden="true">
                ·
              </span>
            )}
            {title && <span className={styles.titleText}>{title}</span>}
          </div>
        )}
      </div>

      {/* Copy button */}
      {copyable && !disabled && (
        <ButtonWithIcon
          variant="primary"
          colorScheme={colorScheme}
          size={copyButtonSize}
          leftIcon={
            <Icon
              name={
                isCopied
                  ? (icons?.copied ?? Check)
                  : showError
                    ? AlertTriangle
                    : (icons?.copy ?? Copy)
              }
              color="inherit"
              decorative
            />
          }
          onClick={onCopy}
          loading={isCopying}
          aria-label={copiedLabel ?? t('copyCode')}
          data-testid="code-copy-button"
          data-size={copyButtonSize}
          data-color-scheme={colorScheme}
          className={styles.copyButton}
        >
          {copiedLabel ?? t('copy')}
        </ButtonWithIcon>
      )}
    </div>
  );
};

CodeBlockHeaderInner.displayName = 'CodeBlockHeader';

/** CodeBlockHeader — обёрнут в React.memo для оптимизации ре-рендеров */
export const CodeBlockHeader = memo(CodeBlockHeaderInner);
