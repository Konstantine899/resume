import { useCallback, useMemo, useRef } from 'react';
import type { CodeProps } from '../model/types';
import { CODE_DEFAULTS } from '../model/constants';
import { useCopyCode } from '../lib/hooks/useCopyCode';
import { omitProps } from '../lib/utils/omitProps';
import { CodeInlineUi } from './CodeInlineUi';
import { CodeBlockUi } from './CodeBlock/CodeBlock';

/**
 * Code Component
 * Универсальный компонент для отображения кода (inline и block)
 *
 * Поддерживает skeleton-режим для состояния загрузки.
 * Нативные props (`<code>` для inline, `<div>` для block) пробрасываются на
 * корневой элемент; ref — обычный React 19 prop (inline — `Ref<HTMLElement>`,
 * block — `Ref<HTMLDivElement>`).
 */
export const Code = (props: CodeProps) => {
  const {
    children,
    size,
    copyable,
    className,
    onCopy,
    onCopyResult,
    disabled,
    ariaLabel,
    skeleton = CODE_DEFAULTS.skeleton,
    copyTimeout,
    onKeyDown,
  } = props;
  const contentRef = useRef<HTMLElement | null>(null);
  const getText = useCallback(() => contentRef.current?.textContent ?? '', []);
  const copyEnabled = Boolean(copyable) && !disabled;
  const { isCopied, isError, isCopying, handleCopy } = useCopyCode(children, {
    onCopyResult,
    onCopy,
    copyTimeout,
    enabled: !skeleton && copyEnabled,
    getText,
  });

  const commonProps = useMemo(
    () => ({
      size,
      copyable,
      disabled,
      className,
      ariaLabel,
      skeleton,
      isCopied,
      isError,
      isCopying,
      onCopy: handleCopy,
      onKeyDown,
      contentRef,
    }),
    [
      size,
      copyable,
      disabled,
      className,
      ariaLabel,
      skeleton,
      isCopied,
      isError,
      isCopying,
      handleCopy,
      onKeyDown,
    ]
  );

  if (props.variant === 'block') {
    const { ref, language, showLineNumbers, maxHeight, title, icons, copyButtonSize } = props;
    const nativeProps = omitProps(props, [
      'variant',
      'children',
      'size',
      'copyable',
      'className',
      'onCopy',
      'onCopyResult',
      'disabled',
      'ariaLabel',
      'skeleton',
      'copyTimeout',
      'onKeyDown',
      'ref',
      'language',
      'showLineNumbers',
      'maxHeight',
      'title',
      'icons',
      'copyButtonSize',
    ]);

    return (
      <CodeBlockUi
        {...nativeProps}
        {...commonProps}
        language={language}
        showLineNumbers={showLineNumbers}
        maxHeight={maxHeight}
        title={title}
        icons={icons}
        copyButtonSize={copyButtonSize}
        ref={ref}
      >
        {children}
      </CodeBlockUi>
    );
  }

  const { ref, asChild } = props;
  const nativeProps = omitProps(props, [
    'variant',
    'children',
    'size',
    'copyable',
    'className',
    'onCopy',
    'onCopyResult',
    'disabled',
    'ariaLabel',
    'skeleton',
    'copyTimeout',
    'onKeyDown',
    'ref',
    'asChild',
  ]);

  return (
    <CodeInlineUi {...nativeProps} {...commonProps} ref={ref} asChild={asChild}>
      {children}
    </CodeInlineUi>
  );
};

Code.displayName = 'Code';
