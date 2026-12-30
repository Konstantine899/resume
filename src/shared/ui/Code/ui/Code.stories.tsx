// ============================================
// Code Component — Storybook Stories
// ============================================
//
// CSF3 (Component Story Format 3) с interaction tests.
//
// Группы:
//   Inline  (3): Default, Sizes, Copyable
//   Block   (6): Default, With Line Numbers, Overflowing, Copy, Copy Error, SkillsCode
//   Skeleton (2): Inline, Block
// ============================================

import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, waitFor, within } from 'storybook/test';
import { Code } from './Code';
import { CODE_LANGUAGES, CODE_SIZES, CODE_VARIANTS } from '../model/constants';
import i18n from '@/shared/lib/i18n/config/i18n';
import codeBlockStyles from './CodeBlock/CodeBlock.module.scss';

const STORY_LANGUAGE = CODE_LANGUAGES[0] ?? 'typescript';

// ============================================
// Sample data
// ============================================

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
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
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
        expect(codeEl.className).toMatch(/copied/);
      });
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
    expect(canvas.getByText('example.ts')).toBeInTheDocument();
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
// 5b. Block / With Line Numbers / Overflowing
// ============================================

const overflowingCode = Array.from({ length: 32 }, (_, i) => `const line${i + 1} = ${i + 1};`).join(
  '\n'
);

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

    // 1. Overflow sanity: content actually scrolls vertically
    expect(content.scrollHeight).toBeGreaterThan(content.clientHeight);

    // 2. Gutter spans the full content height (not clamped to scrollport height)
    expect(lineNumbers.getBoundingClientRect().height).toBeGreaterThanOrEqual(
      pre.getBoundingClientRect().height - 1
    );

    // 3. After scrolling to the bottom, the gutter still covers the scrollport bottom
    content.scrollTop = content.scrollHeight;
    expect(lineNumbers.getBoundingClientRect().bottom).toBeGreaterThanOrEqual(
      content.getBoundingClientRect().bottom - 1
    );

    // 4. Gutter background uses the dark theme surface-alt token
    expect(getComputedStyle(lineNumbers).backgroundColor).toBe('rgb(30, 28, 27)');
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
        expect(copyButton.className).toMatch(/color-scheme-danger/);
        expect(copyButton.querySelector('svg')?.getAttribute('class')).toContain(
          'lucide-triangle-alert'
        );
      });
      // Единственный status-регион сообщает об ошибке и не подменяется на успех
      const statuses = canvas.getAllByRole('status');
      expect(statuses).toHaveLength(1);
      expect(statuses[0]).toHaveTextContent('Failed to copy code');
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
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const block = canvas.getByTestId('code-block');
    expect(block).toBeInTheDocument();
    expect(block).toHaveAttribute('data-skeleton', 'true');
    expect(block).toHaveAttribute('aria-busy', 'true');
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
  },
};
