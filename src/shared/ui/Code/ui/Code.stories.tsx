// ============================================
// Code Component — Storybook Stories
// ============================================
//
// CSF3 (Component Story Format 3) с interaction tests.
//
// Группы:
//   Inline   (10): Default, Sizes, Copyable, AsChild, AsChild Interactive,
//                  Disabled, Copy Error, Public Props, Long Ellipsis, Skeleton
//   Block   (14): Default, With Line Numbers, With Line Numbers Short,
//                 With Line Numbers Overflowing, Focus Visible, Copy, Copy Error,
//                 SkillsCode, Custom Icons, Copy Button Size, Custom Max Height,
//                 Disabled, Skeleton, Skeleton Header Geometry
// ============================================

import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, waitFor, within } from 'storybook/test';
import { createRef } from 'react';
import { resolveCssModuleKey } from '@/shared/lib/utils';
import { i18n } from '@/shared/lib/i18n';
import { Code, CODE_LANGUAGES, CODE_SIZES, CODE_VARIANTS, codeTokenProps } from '@/shared/ui/Code';
import { Download, Sparkles } from 'lucide-react';
import codeBlockStyles from './CodeBlock/CodeBlock.module.scss';
import codeBlockHeaderStyles from './CodeBlockHeader/CodeBlockHeader.module.scss';
import codeInlineStyles from './CodeInlineUi.module.scss';
import codeSkeletonStyles from './CodeSkeleton/CodeSkeleton.module.scss';

const publicPropsRef = createRef<HTMLElement>();

const STORY_LANGUAGE = CODE_LANGUAGES[0] ?? 'typescript';

// ============================================
// Sample data
// ============================================

/**
 * Storybook-декоратор центрирует story во flex-элементе без заданной ширины;
 * `container-type: inline-size` у `.blockContainer` даёт нулевой intrinsic
 * размер, поэтому layout-проверки требуют явной ширины контейнера.
 */
const STORY_CONTAINER_WIDTH = '560px';

/** Многострочный код с подсветкой синтаксиса */
const sampleCode = (
  <>
    <span {...codeTokenProps('keyword')}>function</span>{' '}
    <span {...codeTokenProps('property')}>greet</span>(
    <span {...codeTokenProps('property')}>name</span>:{' '}
    <span {...codeTokenProps('keyword')}>string</span>):{' '}
    <span {...codeTokenProps('keyword')}>string</span> {'{'}
    {'\n'}
    {'  '}
    <span {...codeTokenProps('keyword')}>return</span>{' '}
    <span {...codeTokenProps('string')}>
      `Hello, ${'{'}name{'}'}!`
    </span>
    ;{'\n'}
    {'}'}
    {'\n\n'}
    <span {...codeTokenProps('keyword')}>const</span>{' '}
    <span {...codeTokenProps('property')}>message</span> ={' '}
    <span {...codeTokenProps('property')}>greet</span>(
    <span {...codeTokenProps('string')}>'World'</span>
    );{'\n'}
    <span {...codeTokenProps('property')}>console</span>.
    <span {...codeTokenProps('property')}>log</span>(
    <span {...codeTokenProps('property')}>message</span>);
  </>
);

/**
 * Локальный аналог SkillsCode (из features/Skills) — объект «developer»
 * с полями role/stack/focus, чтобы не нарушать FSD:
 * shared/ui/Code не может импортировать features/Skills.
 */
const skillsCodeContent = (
  <>
    <span {...codeTokenProps('keyword')}>const</span>{' '}
    <span {...codeTokenProps('property')}>developer</span> ={' '}
    <span {...codeTokenProps('punctuation')}>{'{'}</span>
    {'\n'}
    {'  '}
    <span {...codeTokenProps('property')}>role</span>:{' '}
    <span {...codeTokenProps('string')}>&apos;Senior Full-Stack Developer&apos;</span>,{'\n'}
    {'  '}
    <span {...codeTokenProps('property')}>stack</span>:{' '}
    <span {...codeTokenProps('punctuation')}>[</span>
    {'\n    '}
    <span {...codeTokenProps('string')}>&apos;TypeScript&apos;</span>
    <span {...codeTokenProps('punctuation')}>,</span>
    {'\n    '}
    <span {...codeTokenProps('string')}>&apos;React&apos;</span>
    <span {...codeTokenProps('punctuation')}>,</span>
    {'\n    '}
    <span {...codeTokenProps('string')}>&apos;Node.js&apos;</span>
    <span {...codeTokenProps('punctuation')}>,</span>
    {'\n  '}
    <span {...codeTokenProps('punctuation')}>]</span>,{'\n'}
    {'  '}
    <span {...codeTokenProps('property')}>focus</span>:{' '}
    <span {...codeTokenProps('string')}>&apos;Accessible, tested, maintainable web apps&apos;</span>
    {'\n'}
    <span {...codeTokenProps('punctuation')}>{'};'}</span>
  </>
);

// ============================================
// Meta — общая конфигурация
// ============================================

const meta = {
  title: 'Shared/Code',
  component: Code,
  parameters: {
    layout: 'padded',
  },
  tags: ['autodocs'],
  argTypes: {
    variant: {
      control: 'radio',
      options: [...CODE_VARIANTS],
    },
    size: {
      control: 'radio',
      options: [...CODE_SIZES],
    },
    language: {
      control: 'select',
      options: [...CODE_LANGUAGES],
    },
    title: {
      control: 'text',
    },
    copyable: {
      control: 'boolean',
    },
    showLineNumbers: {
      control: 'boolean',
    },
    disabled: {
      control: 'boolean',
    },
    maxHeight: {
      control: 'text',
    },
    copyTimeout: {
      control: 'number',
    },
  },
} satisfies Meta<typeof Code>;

export default meta;
type Story = StoryObj<typeof meta>;

// ============================================
// Helpers — моки Clipboard API
// ============================================

const classSelector = (styles: Record<string, string>, key: string): string => {
  const className = resolveCssModuleKey(styles, key);
  if (!className) {
    throw new Error(`CSS module class "${key}" is not defined`);
  }
  return `.${className}`;
};

const restoreClipboardDescriptor = (descriptor: PropertyDescriptor | undefined): void => {
  if (descriptor) {
    Object.defineProperty(navigator, 'clipboard', descriptor);
  } else {
    Reflect.deleteProperty(navigator, 'clipboard');
  }
};

function mockClipboardSuccess() {
  const originalDescriptor = Object.getOwnPropertyDescriptor(navigator, 'clipboard');
  const writeText = fn().mockResolvedValue(undefined);
  Object.defineProperty(navigator, 'clipboard', {
    value: { writeText },
    configurable: true,
    writable: true,
  });
  return {
    writeText,
    restore: () => restoreClipboardDescriptor(originalDescriptor),
  };
}

function mockClipboardError() {
  const originalDescriptor = Object.getOwnPropertyDescriptor(navigator, 'clipboard');
  let lastRejection: Promise<never> | undefined;
  const writeText = fn(() => {
    const rejection = Promise.reject(new Error('Clipboard permission denied'));
    lastRejection = rejection;
    return rejection;
  });
  Object.defineProperty(navigator, 'clipboard', {
    value: { writeText },
    configurable: true,
    writable: true,
  });
  return {
    writeText,
    getLastRejection: () => lastRejection,
    restore: () => restoreClipboardDescriptor(originalDescriptor),
  };
}

// ============================================
// 1. Inline / Default
// ============================================

export const InlineDefault: Story = {
  name: 'Inline / Default',
  args: {
    children: 'npm install @storybook/react',
    variant: 'inline',
    size: 'md',
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const codeEl = canvas.getByTestId('code-inline');
    expect(codeEl).toBeInTheDocument();
    expect(codeEl.tagName).toBe('CODE');
    expect(codeEl).toHaveTextContent('npm install @storybook/react');
    // Убеждаемся, что это inline — нет pre-обёртки
    expect(codeEl.closest('pre')).toBeNull();
    expect(codeEl).toHaveAttribute('data-size', 'md');
  },
};

// ============================================
// 1b. Inline / Long Ellipsis
// ============================================

const LONG_INLINE_COMMAND =
  'npm install --save-dev @storybook/react-vite storybook @storybook/addon-essentials';

export const InlineLongEllipsis: Story = {
  name: 'Inline / Long Ellipsis',
  args: {
    children: LONG_INLINE_COMMAND,
    variant: 'inline',
    size: 'md',
  },
  render: (args) => (
    <div style={{ width: '180px' }}>
      <Code {...args} />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const codeEl = canvas.getByTestId('code-inline');
    const container = codeEl.parentElement;
    expect(container).toBeInstanceOf(HTMLElement);
    if (!(container instanceof HTMLElement)) {
      return;
    }
    const containerWidth = container.getBoundingClientRect().width;
    expect(containerWidth).toBeGreaterThan(0);
    expect(codeEl.getBoundingClientRect().width).toBeLessThanOrEqual(containerWidth + 1);
    expect(codeEl.scrollWidth).toBeGreaterThan(codeEl.clientWidth);
    const computed = getComputedStyle(codeEl);
    expect(computed.textOverflow).toBe('ellipsis');
    expect(computed.overflow).toBe('hidden');
    expect(computed.whiteSpace).toBe('nowrap');
  },
};

// ============================================
// 2. Inline / Sizes (sm, md, lg)
// ============================================

export const InlineSizes: Story = {
  name: 'Inline / Sizes (sm, md, lg)',
  args: {
    variant: 'inline',
    children: 'npm install @storybook/react',
  },
  render: (args) => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
      <Code {...args} size="sm">
        npm install @storybook/react
      </Code>
      <Code {...args} size="md">
        npm install @storybook/react
      </Code>
      <Code {...args} size="lg">
        npm install @storybook/react
      </Code>
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const codeElements = canvas.getAllByTestId('code-inline');
    expect(codeElements).toHaveLength(3);
    expect(codeElements[0]).toHaveAttribute('data-size', 'sm');
    expect(codeElements[1]).toHaveAttribute('data-size', 'md');
    expect(codeElements[2]).toHaveAttribute('data-size', 'lg');
  },
};

// ============================================
// 3. Inline / Copyable
// ============================================

export const InlineCopyable: Story = {
  name: 'Inline / Copyable',
  args: {
    children: 'npm install @storybook/react',
    variant: 'inline',
    copyable: true,
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const { restore: restoreClipboard, writeText } = mockClipboardSuccess();
    try {
      const codeEl = canvas.getByTestId('code-inline');
      expect(codeEl).toHaveAttribute('role', 'button');
      expect(codeEl).toHaveAttribute('tabindex', '0');

      // Клик по inline-коду — копирование
      await userEvent.click(codeEl);
      await waitFor(() => {
        expect(writeText).toHaveBeenCalledWith('npm install @storybook/react');
        expect(codeEl).toHaveClass(resolveCssModuleKey(codeInlineStyles, 'copied'));
        const statuses = canvas.getAllByRole('status');
        expect(statuses).toHaveLength(1);
        const status = statuses[0];
        expect(status).toBeDefined();
        if (!status) return;
        expect(status).toHaveClass(resolveCssModuleKey(codeInlineStyles, 'statusSuccess'));
        expect(status).not.toHaveClass(resolveCssModuleKey(codeInlineStyles, 'srOnly'));
        expect(status.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
      });
    } finally {
      restoreClipboard();
    }
  },
};

// ============================================
// 3b. Inline / AsChild
// ============================================

export const InlineAsChild: Story = {
  name: 'Inline / AsChild',
  args: {
    children: <span>npm install @storybook/react</span>,
    variant: 'inline',
    copyable: true,
    asChild: true,
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const { restore: restoreClipboard, writeText } = mockClipboardSuccess();
    try {
      const codeEl = canvas.getByTestId('code-inline');
      expect(codeEl.tagName).toBe('SPAN');
      expect(codeEl).toHaveAttribute('role', 'button');
      expect(codeEl).toHaveAttribute('tabindex', '0');
      expect(codeEl).toHaveAttribute('aria-describedby');

      await userEvent.click(codeEl);
      await waitFor(() => {
        expect(writeText).toHaveBeenCalledWith('npm install @storybook/react');
      });
    } finally {
      restoreClipboard();
    }
  },
};

// ============================================
// 3b-2. Inline / AsChild Interactive
// ============================================

export const InlineAsChildInteractive: Story = {
  name: 'Inline / AsChild Interactive',
  args: {
    children: <button type="button">npm install @storybook/react</button>,
    variant: 'inline',
    copyable: true,
    asChild: true,
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const { restore: restoreClipboard, writeText } = mockClipboardSuccess();
    try {
      const codeEl = canvas.getByTestId('code-inline');
      expect(codeEl.tagName).toBe('BUTTON');
      expect(codeEl).toHaveAttribute('type', 'button');
      expect(codeEl).toHaveTextContent('npm install @storybook/react');
      expect(codeEl).not.toHaveAttribute('role');
      expect(codeEl).not.toHaveAttribute('tabindex');
      expect(codeEl).not.toHaveAttribute('aria-describedby');
      expect(canvas.queryByRole('status')).toBeNull();
      expect(codeEl).not.toHaveAttribute('data-size');
      expect(codeEl).not.toHaveAttribute('data-variant');
      for (const key of ['code', 'md', 'copyable', 'copied', 'error']) {
        expect(codeEl).not.toHaveClass(resolveCssModuleKey(codeInlineStyles, key));
      }

      await userEvent.click(codeEl);
      expect(writeText).not.toHaveBeenCalled();
    } finally {
      restoreClipboard();
    }
  },
};

// ============================================
// 3c. Inline / Disabled
// ============================================

export const InlineDisabled: Story = {
  name: 'Inline / Disabled',
  args: {
    children: 'npm install @storybook/react',
    variant: 'inline',
    copyable: true,
    disabled: true,
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const { restore: restoreClipboard, writeText } = mockClipboardSuccess();
    try {
      const codeEl = canvas.getByTestId('code-inline');
      expect(codeEl).not.toHaveAttribute('role');
      expect(codeEl).not.toHaveAttribute('tabindex');
      expect(codeEl).not.toHaveAttribute('aria-describedby');

      await userEvent.click(codeEl);
      expect(writeText).not.toHaveBeenCalled();
    } finally {
      restoreClipboard();
    }
  },
};

// ============================================
// 3d. Inline / Copy Error
// ============================================

export const InlineCopyError: Story = {
  name: 'Inline / Copy Error',
  args: {
    children: 'npm install @storybook/react',
    variant: 'inline',
    copyable: true,
  },
  play: async ({ canvasElement }) => {
    const previousLanguage = i18n.language;
    const canvas = within(canvasElement);
    const { restore: restoreClipboard, writeText, getLastRejection } = mockClipboardError();
    try {
      await i18n.changeLanguage('en');
      const codeEl = canvas.getByTestId('code-inline');
      await userEvent.click(codeEl);
      await waitFor(() => expect(writeText).toHaveBeenCalledTimes(1));
      await expect(getLastRejection()).rejects.toThrow('Clipboard permission denied');

      await waitFor(() => {
        const statuses = canvas.getAllByRole('status');
        expect(statuses).toHaveLength(1);
        const status = statuses[0];
        expect(status).toHaveTextContent('Failed to copy code');
        expect(status).toHaveClass(resolveCssModuleKey(codeInlineStyles, 'statusError'));
        expect(status).not.toHaveClass(resolveCssModuleKey(codeInlineStyles, 'srOnly'));
        expect(codeEl).toHaveClass(resolveCssModuleKey(codeInlineStyles, 'error'));
        expect(codeEl).not.toHaveTextContent('Failed to copy code');
        expect(canvas.queryByText('Copied!')).not.toBeInTheDocument();
      });
    } finally {
      restoreClipboard();
      await i18n.changeLanguage(previousLanguage);
    }
  },
};

// ============================================
// 3e. Inline / Public Props
// ============================================

export const InlinePublicProps: Story = {
  name: 'Inline / Public Props',
  args: {
    children: 'npm install @storybook/react',
    variant: 'inline',
    copyable: true,
    ariaLabel: 'Install command',
    className: 'code-public-props',
    onCopy: fn(),
    onCopyResult: fn(),
    onKeyDown: fn(),
    ref: publicPropsRef,
  },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    const { restore: restoreClipboard, writeText } = mockClipboardSuccess();
    try {
      const codeEl = canvas.getByTestId('code-inline');
      expect(codeEl).toHaveClass('code-public-props');
      expect(codeEl).toHaveAttribute('aria-label', 'Install command');
      expect(publicPropsRef.current).toBe(codeEl);

      await userEvent.click(codeEl);
      await waitFor(() => {
        expect(writeText).toHaveBeenCalledWith('npm install @storybook/react');
        expect(args.onCopyResult).toHaveBeenCalledWith(true);
        expect(args.onCopy).toHaveBeenCalledTimes(1);
      });

      codeEl.focus();
      await userEvent.keyboard('{Escape}');
      await expect(args.onKeyDown).toHaveBeenCalledTimes(1);
      await expect(args.onKeyDown).toHaveBeenCalledWith(expect.objectContaining({ key: 'Escape' }));
    } finally {
      restoreClipboard();
    }
  },
};

// ============================================
// 4. Block / Default
// ============================================

export const BlockDefault: Story = {
  name: 'Block / Default',
  args: {
    children: sampleCode,
    variant: 'block',
    title: 'example.ts',
    language: STORY_LANGUAGE,
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const block = canvas.getByTestId('code-block');
    expect(block).toBeInTheDocument();
    expect(block).toHaveAttribute('role', 'region');
    expect(block).toHaveAttribute('aria-label');
    expect(canvas.getByText('example.ts')).toHaveClass(
      resolveCssModuleKey(codeBlockHeaderStyles, 'titleText')
    );
    expect(canvas.getByText(STORY_LANGUAGE)).toBeInTheDocument();
    expect(block).toHaveAttribute('data-variant', 'block');
  },
};

// ============================================
// 5. Block / With Line Numbers
// ============================================

export const BlockWithLineNumbers: Story = {
  name: 'Block / With Line Numbers',
  args: {
    children: sampleCode,
    variant: 'block',
    title: 'greet.ts',
    language: STORY_LANGUAGE,
    showLineNumbers: true,
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const block = canvas.getByTestId('code-block');
    expect(canvas.getByText('greet.ts')).toBeInTheDocument();
    expect(canvas.getByText(STORY_LANGUAGE)).toBeInTheDocument();
    // Проверяем line numbers
    const lineNumbers = block.querySelectorAll(classSelector(codeBlockStyles, 'lineNumber'));
    expect(lineNumbers.length).toBeGreaterThan(1);
    expect(lineNumbers[0]).toHaveTextContent('1');
  },
};

// ============================================
// 5a. Block / With Line Numbers / Short (no phantom horizontal scroll)
// ============================================

const shortCode = ['const a = 1;', 'const b = 2;', 'console.log(a + b);'].join('\n');

export const BlockWithLineNumbersShort: Story = {
  name: 'Block / With Line Numbers / Short',
  args: {
    children: shortCode,
    variant: 'block',
    title: 'short.ts',
    language: STORY_LANGUAGE,
    showLineNumbers: true,
  },
  render: (args) => (
    <div style={{ width: STORY_CONTAINER_WIDTH }}>
      <Code {...args} />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const block = canvas.getByTestId('code-block');
    const content = canvasElement.querySelector(classSelector(codeBlockStyles, 'blockContent'));
    expect(content).toBeInstanceOf(HTMLElement);
    if (!(content instanceof HTMLElement)) {
      return;
    }
    expect(block.querySelector(classSelector(codeBlockStyles, 'lineNumbers'))).toBeInstanceOf(
      HTMLElement
    );
    expect(content.clientWidth).toBeGreaterThan(0);
    // Короткий код с gutter не должен создавать горизонтальный overflow
    expect(content.scrollWidth).toBeLessThanOrEqual(content.clientWidth);
    expect(content).not.toHaveAttribute('tabindex');
  },
};

// ============================================
// 5b. Block / With Line Numbers / Overflowing
// ============================================

const overflowingCode = [
  `const veryLongLine = "${'segment-'.repeat(40)}";`,
  ...Array.from({ length: 32 }, (_, i) => `const line${i + 1} = ${i + 1};`),
].join('\n');

export const BlockWithLineNumbersOverflow: Story = {
  name: 'Block / With Line Numbers / Overflowing',
  args: {
    children: overflowingCode,
    variant: 'block',
    title: 'overflow.ts',
    language: STORY_LANGUAGE,
    showLineNumbers: true,
    maxHeight: '160px',
  },
  render: (args) => (
    <div style={{ width: STORY_CONTAINER_WIDTH }}>
      <Code {...args} />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const content = canvasElement.querySelector(classSelector(codeBlockStyles, 'blockContent'));
    expect(content).toBeInstanceOf(HTMLElement);
    if (!(content instanceof HTMLElement)) {
      return;
    }
    const pre = content.querySelector('pre');
    const lineNumbers = content.querySelector(classSelector(codeBlockStyles, 'lineNumbers'));
    expect(pre).toBeInstanceOf(HTMLElement);
    expect(lineNumbers).toBeInstanceOf(HTMLElement);
    if (!(pre instanceof HTMLElement) || !(lineNumbers instanceof HTMLElement)) {
      return;
    }

    // 1. Overflow sanity: content actually scrolls vertically and horizontally
    expect(content.clientWidth).toBeGreaterThan(0);
    expect(content.clientHeight).toBeGreaterThan(0);
    expect(content.scrollHeight).toBeGreaterThan(content.clientHeight);
    expect(content.scrollWidth).toBeGreaterThan(content.clientWidth);
    // Focusable target is the actual scroller
    expect(content).toHaveAttribute('tabindex', '0');

    // 2. Gutter spans the full content height (not clamped to scrollport height)
    expect(lineNumbers.getBoundingClientRect().height).toBeGreaterThanOrEqual(
      pre.getBoundingClientRect().height - 1
    );

    // 3. After scrolling to the bottom, the gutter still covers the scrollport bottom
    content.scrollTop = content.scrollHeight;
    expect(lineNumbers.getBoundingClientRect().bottom).toBeGreaterThanOrEqual(
      content.getBoundingClientRect().bottom - 1
    );

    // 4. Horizontal scroll works and the sticky gutter stays at the scrollport start
    content.scrollLeft = 80;
    expect(content.scrollLeft).toBeGreaterThan(0);
    expect(
      Math.abs(lineNumbers.getBoundingClientRect().left - content.getBoundingClientRect().left)
    ).toBeLessThanOrEqual(1);

    // 5. Gutter background matches the surface-alt design token
    const probe = document.createElement('div');
    probe.style.backgroundColor = 'var(--color-surface-alt)';
    content.appendChild(probe);
    const expectedBackground = getComputedStyle(probe).backgroundColor;
    probe.remove();
    expect(getComputedStyle(lineNumbers).backgroundColor).toBe(expectedBackground);
  },
};

// ============================================
// 5c. Block / Focus Visible
// ============================================

export const BlockFocusVisible: Story = {
  name: 'Block / Focus Visible',
  args: {
    children: overflowingCode,
    variant: 'block',
    title: 'overflow.ts',
    language: STORY_LANGUAGE,
    showLineNumbers: true,
    maxHeight: '160px',
  },
  render: (args) => (
    <div style={{ width: STORY_CONTAINER_WIDTH }}>
      <Code {...args} />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const content = canvasElement.querySelector(classSelector(codeBlockStyles, 'blockContent'));
    expect(content).toBeInstanceOf(HTMLElement);
    if (!(content instanceof HTMLElement)) {
      return;
    }
    const block = content.closest('[data-testid="code-block"]');
    expect(block).toBeInstanceOf(HTMLElement);
    if (!(block instanceof HTMLElement)) {
      return;
    }
    expect(content).toHaveAttribute('tabindex', '0');

    // Real-browser proof: jsdom does not compute `:focus-visible` outlines,
    // outline geometry, or clipping by `overflow: hidden`, so this runs only
    // in the browser Storybook/Vitest project.
    await userEvent.tab();
    await expect(content).toHaveFocus();

    // The ring is painted on the container (which owns `overflow: hidden` and
    // the rounded corners), not on `.blockContent`, so neither the sticky
    // gutter nor the scrollbars can cover it.
    const computed = getComputedStyle(block);
    expect(computed.outlineStyle).toBe('solid');
    const outlineWidth = parseFloat(computed.outlineWidth);
    const outlineOffset = parseFloat(computed.outlineOffset);
    expect(outlineWidth).toBeGreaterThan(0);

    const probe = document.createElement('div');
    probe.style.color = 'var(--color-focus-ring)';
    block.appendChild(probe);
    const expectedRingColor = getComputedStyle(probe).color;
    probe.remove();
    expect(computed.outlineColor).toBe(expectedRingColor);

    // CSS paints the outline band over [offset, offset + width] measured
    // outward from the border edge. Its outer edge therefore sits at
    // `offset + width` outward: positive expands the border box, negative
    // insets the ring inside it (same formula handles both).
    const outward = outlineOffset + outlineWidth;
    expect(outward).toBeGreaterThan(0);
    const blockRect = block.getBoundingClientRect();
    const ringBox = {
      top: blockRect.top - outward,
      left: blockRect.left - outward,
      right: blockRect.right + outward,
      bottom: blockRect.bottom + outward,
    };
    // The outward ring must enclose the whole container (non-vacuous geometry).
    expect(ringBox.top).toBeLessThan(blockRect.top);
    expect(ringBox.left).toBeLessThan(blockRect.left);
    expect(ringBox.right).toBeGreaterThan(blockRect.right);
    expect(ringBox.bottom).toBeGreaterThan(blockRect.bottom);

    // Find the nearest clipping ancestor inside the story canvas; if none
    // overflows, the viewport is the clip boundary. The ring must fit fully
    // inside that boundary to be actually visible.
    let clipRect: { top: number; right: number; bottom: number; left: number } | undefined;
    for (
      let ancestor = block.parentElement;
      ancestor && ancestor !== canvasElement.parentElement;
      ancestor = ancestor.parentElement
    ) {
      const style = getComputedStyle(ancestor);
      const clips =
        style.overflowX !== 'visible' || style.overflowY !== 'visible'
          ? true
          : style.overflow !== 'visible';
      if (!clips) continue;
      const rect = ancestor.getBoundingClientRect();
      clipRect = {
        top: rect.top + parseFloat(style.borderTopWidth),
        left: rect.left + parseFloat(style.borderLeftWidth),
        right: rect.right - parseFloat(style.borderRightWidth),
        bottom: rect.bottom - parseFloat(style.borderBottomWidth),
      };
      break;
    }
    if (!clipRect) {
      clipRect = { top: 0, left: 0, right: window.innerWidth, bottom: window.innerHeight };
    }
    expect(ringBox.top).toBeGreaterThanOrEqual(clipRect.top);
    expect(ringBox.left).toBeGreaterThanOrEqual(clipRect.left);
    expect(ringBox.right).toBeLessThanOrEqual(clipRect.right);
    expect(ringBox.bottom).toBeLessThanOrEqual(clipRect.bottom);
  },
};

// ============================================
// 6. Block / Copy (Idle → Copied → Reset)
// ============================================

export const BlockCopy: Story = {
  name: 'Block / Copy',
  args: {
    children: sampleCode,
    variant: 'block',
    title: 'greet.ts',
    language: STORY_LANGUAGE,
    copyable: true,
    showLineNumbers: true,
    copyTimeout: 150,
  },
  play: async ({ canvasElement }) => {
    const previousLanguage = i18n.language;
    const canvas = within(canvasElement);
    const { restore: restoreClipboard } = mockClipboardSuccess();
    try {
      await i18n.changeLanguage('en');
      // Начальное состояние — кнопка "Copy"
      const copyButton = canvas.getByTestId('code-copy-button');
      expect(copyButton).toBeInTheDocument();
      await waitFor(() => expect(copyButton).toHaveTextContent('Copy'));
      await waitFor(() => expect(copyButton).toHaveAttribute('aria-label', 'Copy code'));

      // Клик по кнопке Copy
      await userEvent.click(copyButton);

      // Переход в состояние "Copied!" — зелёная иконка и текст
      await waitFor(() => {
        expect(canvas.getByText('Copied!')).toBeInTheDocument();
      });
      expect(copyButton).toHaveAttribute('aria-label', 'Copied!');

      // Ожидаем короткий copyTimeout и проверяем сброс состояния
      await waitFor(
        () => {
          expect(canvas.queryByText('Copied!')).not.toBeInTheDocument();
        },
        { timeout: 1000 }
      );
      expect(copyButton).toHaveTextContent('Copy');
      expect(copyButton).toHaveAttribute('aria-label', 'Copy code');
    } finally {
      restoreClipboard();
      await i18n.changeLanguage(previousLanguage);
    }
  },
};

// ============================================
// 7. Block / Copy Error
// ============================================

export const BlockCopyError: Story = {
  name: 'Block / Copy Error',
  args: {
    children: sampleCode,
    variant: 'block',
    title: 'error.ts',
    language: STORY_LANGUAGE,
    copyable: true,
  },
  play: async ({ canvasElement }) => {
    const previousLanguage = i18n.language;
    const canvas = within(canvasElement);
    const { restore: restoreClipboard, writeText, getLastRejection } = mockClipboardError();
    try {
      await i18n.changeLanguage('en');
      // Начальное состояние — кнопка "Copy"
      const copyButton = canvas.getByTestId('code-copy-button');
      await waitFor(() => expect(copyButton).toHaveTextContent('Copy'));
      await waitFor(() => expect(copyButton).toHaveAttribute('aria-label', 'Copy code'));

      // Клик по кнопке Copy — clipboard вернёт ошибку
      await userEvent.click(copyButton);
      await waitFor(() => expect(writeText).toHaveBeenCalledTimes(1));

      // Дожидаемся settled rejection, чтобы проверка состояния ошибки была не вакуумной
      await expect(getLastRejection()).rejects.toThrow('Clipboard permission denied');

      // Ошибка: danger scheme + AlertTriangle, кнопка не переключается на "Copied!"
      await waitFor(() => {
        expect(copyButton).toHaveTextContent('Copy');
        expect(copyButton.getAttribute('aria-label')).toBe('Copy code');
        expect(copyButton).toHaveAttribute('data-color-scheme', 'danger');
        expect(copyButton.querySelector('svg')?.getAttribute('class')).toContain(
          'lucide-triangle-alert'
        );
      });
      // Единственный status-регион сообщает об ошибке и не подменяется на успех
      const statuses = canvas.getAllByRole('status');
      expect(statuses).toHaveLength(1);
      expect(statuses[0]).toHaveTextContent('Failed to copy code');
      expect(statuses[0]).toHaveClass(resolveCssModuleKey(codeBlockStyles, 'statusError'));
      expect(statuses[0]).not.toHaveClass(resolveCssModuleKey(codeBlockStyles, 'srOnly'));
      expect(canvas.queryByText('Copied!')).not.toBeInTheDocument();
    } finally {
      restoreClipboard();
      await i18n.changeLanguage(previousLanguage);
    }
  },
};

// ============================================
// 8. Block / SkillsCode (реальное использование в приложении)
// ============================================

export const BlockSkillsCode: Story = {
  name: 'Block / SkillsCode',
  args: {
    children: skillsCodeContent,
    variant: 'block',
    title: 'developer.ts',
    language: STORY_LANGUAGE,
    showLineNumbers: true,
    copyable: true,
  },
  play: async ({ canvasElement }) => {
    const previousLanguage = i18n.language;
    const canvas = within(canvasElement);
    const { restore: restoreClipboard } = mockClipboardSuccess();
    try {
      await i18n.changeLanguage('en');
      // Проверяем структуру
      expect(canvas.getByTestId('code-block')).toBeInTheDocument();
      expect(canvas.getByText('developer.ts')).toBeInTheDocument();
      expect(canvas.getByText(STORY_LANGUAGE)).toBeInTheDocument();

      // Проверяем, что SkillsCode-подобный sample отрендерился целиком (role/stack/focus)
      expect(canvas.getByText('developer')).toBeInTheDocument();
      expect(canvas.getByText('role')).toBeInTheDocument();
      expect(canvas.getByText('stack')).toBeInTheDocument();
      expect(canvas.getByText('focus')).toBeInTheDocument();

      // Проверяем line numbers (SkillsCode содержит много строк)
      const lineNumbers = canvas
        .getByTestId('code-block')
        .querySelectorAll(classSelector(codeBlockStyles, 'lineNumber'));
      expect(lineNumbers.length).toBeGreaterThan(5);

      // Проверяем копирование с SkillsCode
      const copyButton = canvas.getByTestId('code-copy-button');
      await userEvent.click(copyButton);
      await waitFor(() => {
        expect(canvas.getByText('Copied!')).toBeInTheDocument();
      });
    } finally {
      restoreClipboard();
      await i18n.changeLanguage(previousLanguage);
    }
  },
};

// ============================================
// 8b. Block / Custom Icons
// ============================================

export const BlockCustomIcons: Story = {
  name: 'Block / Custom Icons',
  args: {
    children: sampleCode,
    variant: 'block',
    title: 'icons.ts',
    language: STORY_LANGUAGE,
    copyable: true,
    icons: { copy: Download, copied: Sparkles },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const { restore: restoreClipboard } = mockClipboardSuccess();
    try {
      const copyButton = canvas.getByTestId('code-copy-button');
      expect(copyButton.querySelector('svg')?.getAttribute('class')).toContain('lucide-download');

      await userEvent.click(copyButton);
      await waitFor(() => {
        expect(copyButton.querySelector('svg')?.getAttribute('class')).toContain('lucide-sparkles');
      });
    } finally {
      restoreClipboard();
    }
  },
};

// ============================================
// 8c. Block / Copy Button Size
// ============================================

export const BlockCopyButtonSize: Story = {
  name: 'Block / Copy Button Size',
  args: {
    children: sampleCode,
    variant: 'block',
    title: 'button-size.ts',
    language: STORY_LANGUAGE,
    copyable: true,
    copyButtonSize: 'lg',
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const copyButton = canvas.getByTestId('code-copy-button');
    expect(copyButton).toHaveAttribute('data-size', 'lg');
  },
};

// ============================================
// 8d. Block / Custom Max Height
// ============================================

export const BlockCustomMaxHeight: Story = {
  name: 'Block / Custom Max Height',
  args: {
    children: overflowingCode,
    variant: 'block',
    title: 'max-height.ts',
    language: STORY_LANGUAGE,
    showLineNumbers: true,
    maxHeight: '120px',
  },
  render: (args) => (
    <div style={{ width: STORY_CONTAINER_WIDTH }}>
      <Code {...args} />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const content = canvasElement.querySelector(classSelector(codeBlockStyles, 'blockContent'));
    expect(content).toBeInstanceOf(HTMLElement);
    if (!(content instanceof HTMLElement)) {
      return;
    }
    expect(content.style.maxHeight).toBe('120px');
    expect(content.clientWidth).toBeGreaterThan(0);
    expect(content.scrollHeight).toBeGreaterThan(content.clientHeight);
    expect(content).toHaveAttribute('tabindex', '0');
    expect(canvasElement.querySelector(`[data-testid="code-block"]`)).not.toHaveAttribute(
      'tabindex'
    );
  },
};

// ============================================
// 8e. Block / Disabled
// ============================================

export const BlockDisabled: Story = {
  name: 'Block / Disabled',
  args: {
    children: sampleCode,
    variant: 'block',
    title: 'disabled.ts',
    language: STORY_LANGUAGE,
    copyable: true,
    disabled: true,
    showLineNumbers: true,
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    expect(canvas.getByTestId('code-block')).toBeInTheDocument();
    expect(canvas.queryByTestId('code-copy-button')).not.toBeInTheDocument();
  },
};

// ============================================
// 9. Inline / Skeleton
// ============================================

export const InlineSkeleton: Story = {
  name: 'Inline / Skeleton',
  args: {
    children: 'npm install @storybook/react',
    variant: 'inline',
    size: 'md',
    skeleton: true,
  },
  play: async ({ canvasElement }) => {
    const skeleton = canvasElement.querySelector('[data-skeleton="true"]');
    expect(skeleton).toBeInTheDocument();
    expect(skeleton).toHaveAttribute('aria-busy', 'true');
    expect(skeleton).toHaveAttribute('data-skeleton', 'true');
    expect(skeleton).toHaveAttribute('data-variant', 'text');
  },
};

// ============================================
// 10. Block / Skeleton (реальные пропсы из Hero.tsx)
// ============================================

export const BlockSkeleton: Story = {
  name: 'Block / Skeleton',
  args: {
    children: skillsCodeContent,
    variant: 'block',
    title: 'developer.ts',
    language: STORY_LANGUAGE,
    copyable: true,
    showLineNumbers: true,
    skeleton: true,
    maxHeight: '180px',
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const block = canvas.getByTestId('code-block');
    expect(block).toBeInTheDocument();
    expect(block).toHaveAttribute('data-skeleton', 'true');
    expect(block).not.toHaveAttribute('aria-busy');
    expect(block).not.toHaveAttribute('tabindex');
    // Header skeleton placeholders instead of real text
    expect(canvas.queryByText('developer.ts')).not.toBeInTheDocument();
    expect(canvas.queryByText(STORY_LANGUAGE)).not.toBeInTheDocument();
    // The single nested CodeSkeleton root owns data-skeleton/loading semantics.
    const innerSkeletons = block.querySelectorAll('[data-skeleton="true"]');
    expect(innerSkeletons).toHaveLength(1);
    expect(innerSkeletons[0]).toHaveAttribute('data-skeleton', 'true');
    expect(innerSkeletons[0]).toHaveAttribute('aria-busy', 'true');
    // maxHeight передаётся в block-скелетон через CSS-переменную
    const skeletonRoot = canvas.getByRole('status');
    expect(skeletonRoot).toBe(innerSkeletons[0]);
    expect(skeletonRoot).toHaveAttribute('aria-busy', 'true');
    expect(skeletonRoot).toHaveAttribute('aria-label');
    expect(skeletonRoot.style.getPropertyValue('--code-skeleton-content-height')).toBe('180px');
  },
};

// ============================================
// 11. Block / Skeleton Header Geometry
// ============================================

export const BlockSkeletonHeaderGeometry: Story = {
  name: 'Block / Skeleton Header Geometry',
  args: {
    children: skillsCodeContent,
    variant: 'block',
    title: 'developer.ts',
    language: STORY_LANGUAGE,
    copyable: true,
    showLineNumbers: true,
    skeleton: true,
  },
  render: (args) => (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: 'var(--space-4)',
        width: STORY_CONTAINER_WIDTH,
      }}
    >
      <Code {...args} skeleton={false} />
      <Code {...args} skeleton />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const realHeader = canvasElement.querySelector(
      classSelector(codeBlockHeaderStyles, 'blockHeader')
    );
    const skeletonHeader = canvasElement.querySelector(classSelector(codeSkeletonStyles, 'header'));
    expect(realHeader).toBeInstanceOf(HTMLElement);
    expect(skeletonHeader).toBeInstanceOf(HTMLElement);
    if (!(realHeader instanceof HTMLElement) || !(skeletonHeader instanceof HTMLElement)) {
      return;
    }
    const realHeaderStyle = getComputedStyle(realHeader);
    const skeletonHeaderStyle = getComputedStyle(skeletonHeader);
    for (const property of [
      'paddingTop',
      'paddingRight',
      'paddingBottom',
      'paddingLeft',
      'gap',
      'alignItems',
    ] as const) {
      expect(skeletonHeaderStyle[property]).toBe(realHeaderStyle[property]);
    }

    const realDots = realHeader.querySelector(classSelector(codeBlockHeaderStyles, 'terminalDots'));
    const skeletonDots = skeletonHeader.querySelector(
      classSelector(codeSkeletonStyles, 'terminalDots')
    );
    expect(realDots).toBeInstanceOf(HTMLElement);
    expect(skeletonDots).toBeInstanceOf(HTMLElement);
    if (!(realDots instanceof HTMLElement) || !(skeletonDots instanceof HTMLElement)) {
      return;
    }
    const realDotsStyle = getComputedStyle(realDots);
    const skeletonDotsStyle = getComputedStyle(skeletonDots);
    expect(skeletonDotsStyle.gap).toBe(realDotsStyle.gap);
    expect(skeletonDotsStyle.flexShrink).toBe(realDotsStyle.flexShrink);
    expect(skeletonDotsStyle.flexShrink).toBe('0');

    const realTitle = realHeader.querySelector(classSelector(codeBlockHeaderStyles, 'blockTitle'));
    const skeletonTitle = skeletonHeader.querySelector(classSelector(codeSkeletonStyles, 'title'));
    expect(realTitle).toBeInstanceOf(HTMLElement);
    expect(skeletonTitle).toBeInstanceOf(HTMLElement);
    if (!(realTitle instanceof HTMLElement) || !(skeletonTitle instanceof HTMLElement)) {
      return;
    }
    const realTitleStyle = getComputedStyle(realTitle);
    const skeletonTitleStyle = getComputedStyle(skeletonTitle);
    expect(skeletonTitleStyle.gap).toBe(realTitleStyle.gap);
    expect(skeletonTitleStyle.alignItems).toBe(realTitleStyle.alignItems);
    expect(skeletonTitleStyle.minWidth).toBe(realTitleStyle.minWidth);
    expect(skeletonTitleStyle.minWidth).toBe('0px');
  },
};
