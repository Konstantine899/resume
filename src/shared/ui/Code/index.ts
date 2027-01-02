// Main component
export { Code } from './ui/Code';
export { CodeBlock } from './ui/CodeBlock/CodeBlock';

// Hooks
export { useCopyCode } from './lib/hooks/useCopyCode';
export type { UseCopyCodeOptions, UseCopyCodeReturn } from './lib/hooks/useCopyCode';

// Constants
export { CODE_LANGUAGES, CODE_SIZES, CODE_VARIANTS } from './model/constants';

// Helpers
export { codeTokenProps } from './lib/utils/codeTokenProps';

// Types
export type {
  CodeProps,
  CodeInlineProps,
  CodeBlockProps,
  CodeSize,
  CodeVariant,
  CodeLanguage,
  KnownCodeLanguage,
  CodeTokenType,
  CodeIcons,
} from './model/types';
