import type { CodeBlockProps } from '../../model/types';
import { CODE_BLOCK_OMIT_KEYS, CODE_DEFAULTS } from '../../model/constants';
import { omitProps } from './omitProps';

type CodeBlockCopyState = {
  contentRef: React.Ref<HTMLElement>;
  isCopied: boolean;
  isError: boolean;
  isCopying: boolean;
  handleCopy: () => void;
};

/**
 * Единый проброс props для block-варианта: используется и `<Code variant="block">`,
 * и публичной обёрткой `CodeBlock`, чтобы их DOM и поведение не расходились.
 * Отсекает публичные Code-only props от нативных rest-props `<div>` и добавляет
 * copy-состояние из `useCodeCopyState`.
 */
export const forwardCodeBlockProps = (
  props: CodeBlockProps & { variant?: 'block' },
  copyState: CodeBlockCopyState
) => {
  const {
    size,
    copyable,
    disabled,
    className,
    ariaLabel,
    skeleton = CODE_DEFAULTS.skeleton,
    onKeyDown,
    language,
    showLineNumbers,
    maxHeight,
    title,
    icons,
    copyButtonSize,
    ref,
  } = props;
  const nativeProps = omitProps(props, [...CODE_BLOCK_OMIT_KEYS, 'variant']);

  return {
    ...nativeProps,
    size,
    copyable,
    disabled,
    className,
    ariaLabel,
    skeleton,
    isCopied: copyState.isCopied,
    isError: copyState.isError,
    isCopying: copyState.isCopying,
    onCopy: copyState.handleCopy,
    onKeyDown,
    contentRef: copyState.contentRef,
    language,
    showLineNumbers,
    maxHeight,
    title,
    icons,
    copyButtonSize,
    ref,
  };
};
