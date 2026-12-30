// ============================================
// Code Component — Storybook Stories
// ============================================
//
// CSF3 (Component Story Format 3) с interaction tests.
//
// Группы:
//   Inline   (8): Default, Sizes, Copyable, AsChild, Disabled, Copy Error,
//                 Public Props, Skeleton
//   Block   (12): Default, With Line Numbers, With Line Numbers Short,
//                 With Line Numbers Overflowing, Copy, Copy Error, SkillsCode,
//                 Custom Icons, Copy Button Size, Custom Max Height, Disabled, Skeleton
// ============================================

import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, waitFor, within } from 'storybook/test';
import { createRef } from 'react';
import { resolveCssModuleKey } from '@/shared/lib/utils';
import { Code, CODE_LANGUAGES, CODE_SIZES, CODE_VARIANTS } from '@/shared/ui/Code';
import { Download, Sparkles } from 'lucide-react';
import i18n from '@/shared/lib/i18n/config/i18n';
import buttonWithIconStyles from '../../Button/ui/ButtonWithIcon/ButtonWithIcon.module.scss';
import codeBlockStyles from './CodeBlock/CodeBlock.module.scss';
import codeBlockHeaderStyles from './CodeBlockHeader/CodeBlockHeader.module.scss';
import codeInlineStyles from './CodeInlineUi.module.scss';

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
    <span data-code-token="keyword">function</span> <span data-code-token="property">greet</span>(
    <span data-code-token="property">name</span>: <span data-code-token="keyword">string</span>):{' '}
    <span data-code-token="keyword">string</span> {'{'}
    {'\n'}
    {'  '}
    <span data-code-token="keyword">return</span>{' '}
    <span data-code-token="string">
      `Hello, ${'{'}name{'}'}!`
    </span>
    ;{'\n'}
    {'}'}
    {'\n\n'}
    <span data-code-token="keyword">const</span> <span data-code-token="property">message</span> ={' '}
    <span data-code-token="property">greet</span>(<span data-code-token="string">'World'</span>
    );{'\n'}
    <span data-code-token="property">console</span>.<span data-code-token="property">log</span>(
    <span data-code-token="property">message</span>);
  </>
);

/**
 * Локальный аналог SkillsCode (из features/Skills) — объект «developer»
 * с полями role/stack/focus, чтобы не нарушать FSD:
 * shared/ui/Code не может импортировать features/Skills.
 */
const skillsCodeContent = (
  <>
    <span data-code-token="keyword">const</span> <span data-code-token="property">developer</span> ={' '}
    <span data-code-token="punctuation">{'{'}</span>
    {'\n'}
    {'  '}
    <span data-code-token="property">role</span>:{' '}
    <span data-code-token="string">&apos;Senior Full-Stack Developer&apos;</span>,{'\n'}
    {'  '}
    <span data-code-token="property">stack</span>: <span data-code-token="punctuation">[</span>
    {'\n    '}
    <span data-code-token="string">&apos;TypeScript&apos;</span>
    <span data-code-token="punctuation">,</span>
    {'\n    '}
    <span data-code-token="string">&apos;React&apos;</span>
    <span data-code-token="punctuation">,</span>
    {'\n    '}
    <span data-code-token="string">&apos;Node.js&apos;</span>
    <span data-code-token="punctuation">,</span>
    {'\n  '}
    <span data-code-token="punctuation">]</span>,{'\n'}
    {'  '}
    <span data-code-token="property">focus</span>:{' '}
    <span data-code-token="string">&apos;Accessible, tested, maintainable web apps&apos;</span>
    {'\n'}
    <span data-code-token="punctuation">{'};'}</span>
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

function mockClipboardSuccess() {
  const originalClipboard = navigator.clipboard;
  const writeText = fn().mockResolvedValue(undefined);
  Object.defineProperty(navigator, 'clipboard', {
    value: { writeText },
    configurable: true,
    writable: true,
  });
  return {
    writeText,
    restore: () => {
      Object.defineProperty(navigator, 'clipboard', {
        value: originalClipboard,
        configurable: true,
        writable: true,
      });
    },
  };
}

function mockClipboardError() {
  const originalClipboard = navigator.clipboard;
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
    restore: () => {
      Object.defineProperty(navigator, 'clipboard', {
        value: originalClipboard,
        configurable: true,
        writable: true,
      });
    },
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
    const lineNumbers = block.querySelectorAll(`.${codeBlockStyles.lineNumber}`);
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
    const content = canvasElement.querySelector(`.${codeBlockStyles.blockContent}`);
    expect(content).toBeInstanceOf(HTMLElement);
    if (!(content instanceof HTMLElement)) {
      return;
    }
    expect(block.querySelector(`.${codeBlockStyles.lineNumbers}`)).toBeInstanceOf(HTMLElement);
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
    const content = canvasElement.querySelector(`.${codeBlockStyles.blockContent}`);
    expect(content).toBeInstanceOf(HTMLElement);
    if (!(content instanceof HTMLElement)) {
      return;
    }
    const pre = content.querySelector('pre');
    const lineNumbers = content.querySelector(`.${codeBlockStyles.lineNumbers}`);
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
        expect(copyButton).toHaveClass(
          resolveCssModuleKey(buttonWithIconStyles, 'color-scheme-danger')
        );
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
        .querySelectorAll(`.${codeBlockStyles.lineNumber}`);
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
    expect(copyButton).toHaveClass(resolveCssModuleKey(buttonWithIconStyles, 'lg'));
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
    const content = canvasElement.querySelector(`.${codeBlockStyles.blockContent}`);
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
    expect(block).toHaveAttribute('aria-busy', 'true');
    expect(block).not.toHaveAttribute('tabindex');
    // Header skeleton placeholders instead of real text
    expect(canvas.queryByText('developer.ts')).not.toBeInTheDocument();
    expect(canvas.queryByText(STORY_LANGUAGE)).not.toBeInTheDocument();
    // Skeleton elements — header placeholders + content skeleton carry data-skeleton
    const innerSkeletons = block.querySelectorAll('[data-skeleton="true"]');
    expect(innerSkeletons.length).toBeGreaterThanOrEqual(1);
    // Each skeleton has correct attributes
    innerSkeletons.forEach((s) => {
      expect(s).toHaveAttribute('data-skeleton', 'true');
    });
    // maxHeight передаётся в block-скелетон через CSS-переменную
    const skeletonRoot = canvas.getByRole('status');
    expect(skeletonRoot.style.getPropertyValue('--code-skeleton-max-height')).toBe('180px');
  },
};
