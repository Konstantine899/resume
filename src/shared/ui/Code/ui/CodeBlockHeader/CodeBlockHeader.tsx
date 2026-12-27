import { useLanguage } from '@/shared/lib/i18n/hooks';
import { classNames } from '@/shared/lib/utils/classNames';
import { ButtonWithIcon } from '@/shared/ui/Button';
import type { ButtonSize } from '@/shared/ui/Button/model/types';
import { Icon } from '@/shared/ui/Icon';
import type { LucideIcon } from 'lucide-react';
import { Check, Copy } from 'lucide-react';
import { memo } from 'react';
import type { CodeLanguage } from '../../model/types';
import styles from './CodeBlockHeader.module.scss';

export interface CodeBlockHeaderProps {
  /** Язык программирования */
  language?: CodeLanguage;
  /** Заголовок */
  title?: string;
  /** Копировать по клику */
  copyable?: boolean;
  /** Скопировано */
  isCopied?: boolean;
  /** Callback копирования */
  onCopy?: () => void;
  /** Callback клавиатуры */
  onKeyDown?: (event: React.KeyboardEvent) => void;
  /** Отключить */
  disabled?: boolean;
  /** Кастомные иконки */
  icons?: {
    copy?: LucideIcon;
    copied?: LucideIcon;
  };
  /** Размер кнопки */
  copyButtonSize?: ButtonSize;
  /** Дополнительный класс */
  className?: string;
}

/**
 * CodeBlockHeader UI Component
 * Header с terminal dots, language/title и copy button справа вверху
 *
 * @param language - Язык программирования (отображается в badge)
 * @param title - Заголовок файла
 * @param copyable - Показывать кнопку копирования
 * @param isCopied - Состояние "скопировано"
 * @param onCopy - Callback копирования
 * @param onKeyDown - Callback клавиатуры (Enter/Space)
 * @param disabled - Отключить копирование
 * @param icons - Кастомные иконки copy/copied
 * @param copyButtonSize - Размер кнопки копирования
 * @param className - Дополнительный CSS-класс
 */
const CodeBlockHeaderInner: React.FC<CodeBlockHeaderProps> = ({
  language,
  title,
  copyable = false,
  isCopied = false,
  onCopy,
  onKeyDown,
  disabled = false,
  icons,
  copyButtonSize = 'sm',
  className,
}) => {
  const { t } = useLanguage();
  const copiedLabel = isCopied ? t('copied') : undefined;

  return (
    <div className={classNames(styles.blockHeader, className)}>
      <div className={styles.blockHeaderLeft}>
        {/* Terminal dots */}
        <div className={styles.terminalDots}>
          {[styles.red, styles.yellow, styles.green].map((color) => (
            <div key={color} className={classNames(styles.dot, color)} />
          ))}
        </div>

        {/* Language & Title */}
        {(language || title) && (
          <div className={styles.blockTitle}>
            {language && <span className={styles.language}>{language}</span>}
            {title}
          </div>
        )}
      </div>

      {/* Copy button */}
      {copyable && !disabled && (
        <ButtonWithIcon
          variant="primary"
          size={copyButtonSize}
          leftIcon={
            <Icon
              name={isCopied ? (icons?.copied ?? Check) : (icons?.copy ?? Copy)}
              size={14}
              color="inherit"
              decorative
            />
          }
          onClick={onCopy}
          onKeyDown={onKeyDown}
          aria-label={copiedLabel ?? t('copyCode')}
          data-testid="code-copy-button"
          className={classNames(styles.copyButton, isCopied && styles.copied)}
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
