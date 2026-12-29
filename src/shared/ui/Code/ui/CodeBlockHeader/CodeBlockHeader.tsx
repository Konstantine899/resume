import { useLanguage } from '@/shared/lib/i18n/hooks';
import { classNames } from '@/shared/lib/utils/classNames';
import { ButtonWithIcon, type ButtonSize } from '@/shared/ui/Button';
import { Icon } from '@/shared/ui/Icon';
import { Check, Copy } from 'lucide-react';
import { memo } from 'react';
import type { CodeIcons, CodeLanguage } from '../../model/types';
import { CODE_DEFAULTS } from '../../model/constants';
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
  /** Отключить */
  disabled?: boolean;
  /** Кастомные иконки */
  icons?: CodeIcons;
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
 * @param disabled - Отключить копирование
 * @param icons - Кастомные иконки copy/copied
 * @param copyButtonSize - Размер кнопки копирования
 * @param className - Дополнительный CSS-класс
 */
const CodeBlockHeaderInner: React.FC<CodeBlockHeaderProps> = ({
  language,
  title,
  copyable = CODE_DEFAULTS.copyable,
  isCopied = false,
  onCopy,
  disabled = CODE_DEFAULTS.disabled,
  icons,
  copyButtonSize = CODE_DEFAULTS.copyButtonSize,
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
            {language && title && (
              <span className={styles.separator} aria-hidden="true">
                ·
              </span>
            )}
            {title}
          </div>
        )}
      </div>

      {/* Copy button */}
      {copyable && !disabled && (
        <ButtonWithIcon
          variant="primary"
          colorScheme={isCopied ? 'success' : 'brand'}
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
          aria-label={copiedLabel ?? t('copyCode')}
          data-testid="code-copy-button"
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
