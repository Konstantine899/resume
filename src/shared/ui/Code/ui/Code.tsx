import { useCallback, useRef } from 'react';
import type { CodeProps } from '../model/types';
import { CODE_DEFAULTS } from '../model/constants';
import { useCopyCode } from '../lib/hooks/useCopyCode';
import { omitProps } from '../lib/utils/omitProps';
import { CodeInlineUi } from './CodeInlineUi';
import { CodeBlockUi } from './CodeBlock/CodeBlock';

const CODE_SHARED_OMIT_KEYS = [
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
] as const;

const CODE_BLOCK_OMIT_KEYS = [
  ...CODE_SHARED_OMIT_KEYS,
  'ref',
  'language',
  'showLineNumbers',
  'maxHeight',
  'title',
  'icons',
  'copyButtonSize',
] as const;

const CODE_INLINE_OMIT_KEYS = [...CODE_SHARED_OMIT_KEYS, 'ref', 'asChild'] as const;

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

  const commonProps = {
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
  };

  if (props.variant === 'block') {
    const { ref, language, showLineNumbers, maxHeight, title, icons, copyButtonSize } = props;
    const nativeProps = omitProps(props, CODE_BLOCK_OMIT_KEYS);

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
  const nativeProps = omitProps(props, CODE_INLINE_OMIT_KEYS);

  return (
    <CodeInlineUi {...nativeProps} {...commonProps} ref={ref} asChild={asChild}>
      {children}
    </CodeInlineUi>
  );
};

Code.displayName = 'Code';
