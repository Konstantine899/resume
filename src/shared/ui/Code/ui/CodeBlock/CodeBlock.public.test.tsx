import { fireEvent, render, screen, within } from '@testing-library/react';
import { createRef } from 'react';
import type { ReactNode } from 'react';
import { Download, Mail } from 'lucide-react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Code, CodeBlock } from '@/shared/ui/Code';
import type { CodeBlockProps } from '@/shared/ui/Code';

type BlockProps = Omit<CodeBlockProps, 'children'> & { 'data-testid'?: string };

const captureHtml = (element: ReactNode): string => {
  const { container, unmount } = render(element);
  const html = container.innerHTML;
  unmount();
  return html;
};

/** Рендерит props через обе публичные точки входа и требует идентичный HTML. */
const expectParity = (props: BlockProps, children: ReactNode): void => {
  const blockHtml = captureHtml(<CodeBlock {...props}>{children}</CodeBlock>);
  const codeHtml = captureHtml(
    <Code variant="block" {...props}>
      {children}
    </Code>
  );
  expect(blockHtml).toBe(codeHtml);
};

vi.mock('@/shared/lib/i18n/hooks', () => ({
  useLanguage: () => ({
    t: (key: string, opts?: Record<string, unknown>) => {
      const map: Record<string, string> = {
        copy: 'Copy',
        copied: 'Copied!',
        copyCode: 'Copy code',
        clickToCopy: 'Copy code',
        codeCopied: 'Code copied to clipboard',
        codeCopyFailed: 'Failed to copy code',
        codeBlock: 'Code block',
        codeBlockWithTitle: 'Code block: {{title}}',
      };
      let value = map[key] ?? key;
      if (opts) {
        for (const [k, val] of Object.entries(opts)) {
          value = value.replace(new RegExp(`{{${k}}}`, 'g'), String(val));
        }
      }
      return value;
    },
  }),
}));

const mockWriteText = vi.fn();
beforeEach(() => {
  Object.defineProperty(navigator, 'clipboard', {
    value: { writeText: mockWriteText },
    writable: true,
    configurable: true,
  });
  mockWriteText.mockResolvedValue(undefined);
});

describe('CodeBlock (public entry)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('рендерит ту же структуру, что и <Code variant="block">', () => {
    const props = {
      title: 'test.ts',
      language: 'TypeScript',
      copyable: true,
      showLineNumbers: true,
      maxHeight: '200px',
    };

    const { container: codeBlockContainer } = render(
      <CodeBlock {...props}>const x = 10;</CodeBlock>
    );
    const codeBlockHtml = codeBlockContainer.innerHTML;
    const block = codeBlockContainer.querySelector('[data-testid="code-block"]');
    expect(block).toBeInTheDocument();
    expect(block).toHaveAttribute('data-variant', 'block');
    expect(block?.querySelector('pre > code')).toBeInTheDocument();
    expect(within(codeBlockContainer).getByText('test.ts')).toBeInTheDocument();
    expect(within(codeBlockContainer).getByText('TypeScript')).toBeInTheDocument();

    const { container: codeContainer } = render(
      <Code variant="block" {...props}>
        const x = 10;
      </Code>
    );

    expect(codeBlockHtml).toBe(codeContainer.innerHTML);
  });

  it('копирует содержимое и вызывает onCopyResult', async () => {
    const onCopyResult = vi.fn();
    render(
      <CodeBlock copyable onCopyResult={onCopyResult}>
        const x = 10;
      </CodeBlock>
    );

    fireEvent.click(screen.getByTestId('code-copy-button'));

    await vi.waitFor(() => {
      expect(mockWriteText).toHaveBeenCalledWith('const x = 10;');
    });
    await vi.waitFor(() => {
      expect(onCopyResult).toHaveBeenCalledWith(true);
    });
  });

  it('поддерживает skeleton-режим', () => {
    render(
      <CodeBlock skeleton copyable maxHeight="180px">
        const x = 10;
      </CodeBlock>
    );

    const block = screen.getByTestId('code-block');
    expect(block).not.toHaveAttribute('aria-busy');
    expect(screen.queryByTestId('code-copy-button')).not.toBeInTheDocument();
    const status = screen.getByRole('status');
    expect(status).toHaveAttribute('aria-busy', 'true');
    expect(status.style.getPropertyValue('--code-skeleton-content-height')).toBe('180px');
  });

  it('пробрасывает ref на корневой <div> блока', () => {
    const ref = createRef<HTMLDivElement>();
    render(<CodeBlock ref={ref}>const x = 10;</CodeBlock>);

    expect(ref.current).toBe(screen.getByTestId('code-block'));
  });

  it('пробрасывает нативные props <div> на корень', () => {
    render(
      <CodeBlock id="block-native" data-custom="yes" aria-describedby="hint">
        const x = 10;
      </CodeBlock>
    );

    const block = screen.getByTestId('code-block');
    expect(block).toHaveAttribute('id', 'block-native');
    expect(block).toHaveAttribute('data-custom', 'yes');
    expect(block).toHaveAttribute('aria-describedby', 'hint');
  });

  it('паритет с <Code variant="block">: className', () => {
    expectParity({ className: 'custom-block' }, 'const x = 10;');

    render(<CodeBlock className="custom-block">const x = 10;</CodeBlock>);
    expect(screen.getByTestId('code-block')).toHaveClass('custom-block');
  });

  it('паритет с <Code variant="block">: ariaLabel (включая пробелы)', () => {
    expectParity({ ariaLabel: '  Accessible name  ' }, 'const x = 10;');
    expectParity({ ariaLabel: '   ' }, 'const x = 10;');

    const { unmount } = render(
      <CodeBlock ariaLabel="  Accessible name  ">const x = 10;</CodeBlock>
    );
    const block = screen.getByTestId('code-block');
    expect(block).toHaveAttribute('role', 'region');
    expect(block).toHaveAttribute('aria-label', 'Accessible name');
    unmount();

    render(<CodeBlock ariaLabel="   ">const x = 10;</CodeBlock>);
    expect(screen.getByTestId('code-block')).not.toHaveAttribute('role');
    expect(screen.getByTestId('code-block')).not.toHaveAttribute('aria-label');
  });

  it('паритет с <Code variant="block">: disabled отключает копирование', () => {
    expectParity({ copyable: true, disabled: true }, 'const x = 10;');

    render(
      <CodeBlock copyable disabled>
        const x = 10;
      </CodeBlock>
    );
    expect(screen.queryByTestId('code-copy-button')).not.toBeInTheDocument();
  });

  it('паритет с <Code variant="block">: legacy onCopy вызывается при успехе', async () => {
    const onCopy = vi.fn();
    expectParity({ copyable: true, onCopy }, 'const x = 10;');

    render(
      <CodeBlock copyable onCopy={onCopy}>
        const x = 10;
      </CodeBlock>
    );
    fireEvent.click(screen.getByTestId('code-copy-button'));

    await vi.waitFor(() => {
      expect(onCopy).toHaveBeenCalledTimes(1);
    });
    expect(mockWriteText).toHaveBeenCalledWith('const x = 10;');
  });

  it('паритет с <Code variant="block">: onKeyDown пробрасывается на корень', () => {
    const onKeyDown = vi.fn();
    expectParity({ onKeyDown }, 'const x = 10;');

    render(<CodeBlock onKeyDown={onKeyDown}>const x = 10;</CodeBlock>);
    fireEvent.keyDown(screen.getByTestId('code-block'), { key: 'Enter' });

    expect(onKeyDown).toHaveBeenCalledTimes(1);
    expect(onKeyDown).toHaveBeenCalledWith(expect.objectContaining({ key: 'Enter' }));
  });

  it('паритет с <Code variant="block">: copyTimeout сбрасывает isCopied', async () => {
    expectParity({ copyable: true, copyTimeout: 300 }, 'const x = 10;');

    render(
      <CodeBlock copyable copyTimeout={300}>
        const x = 10;
      </CodeBlock>
    );
    const button = screen.getByTestId('code-copy-button');
    fireEvent.click(button);

    await vi.waitFor(() => {
      expect(button).toHaveTextContent('Copied!');
    });
    await vi.waitFor(
      () => {
        expect(button).toHaveTextContent('Copy');
      },
      { timeout: 1000 }
    );
  });

  it('паритет с <Code variant="block">: icons передаются copy-кнопке', async () => {
    const props = { copyable: true, icons: { copy: Download, copied: Mail } };
    expectParity(props, 'const x = 10;');

    render(<CodeBlock {...props}>const x = 10;</CodeBlock>);
    const button = screen.getByTestId('code-copy-button');
    expect(button.querySelector('svg')?.getAttribute('class')).toContain('lucide-download');

    fireEvent.click(button);
    await vi.waitFor(() => {
      expect(button.querySelector('svg')?.getAttribute('class')).toContain('lucide-mail');
    });
  });

  it('паритет с <Code variant="block">: copyButtonSize', () => {
    expectParity({ copyable: true, copyButtonSize: 'lg' }, 'const x = 10;');

    render(
      <CodeBlock copyable copyButtonSize="lg">
        const x = 10;
      </CodeBlock>
    );
    expect(screen.getByTestId('code-copy-button')).toHaveAttribute('data-size', 'lg');
  });

  it('паритет с <Code variant="block">: consumer data-testid переопределяет code-block', () => {
    expectParity({ 'data-testid': 'custom-block' }, 'const x = 10;');

    render(<CodeBlock data-testid="custom-block">const x = 10;</CodeBlock>);
    expect(screen.getByTestId('custom-block')).toBeInTheDocument();
    expect(screen.queryByTestId('code-block')).not.toBeInTheDocument();
  });

  it('паритет с <Code variant="block">: size отражается как data-size', () => {
    expectParity({ size: 'sm' }, 'const x = 10;');
    expectParity({}, 'const x = 10;');

    const { unmount } = render(<CodeBlock size="sm">const x = 10;</CodeBlock>);
    expect(screen.getByTestId('code-block')).toHaveAttribute('data-size', 'sm');
    unmount();

    render(<CodeBlock>const x = 10;</CodeBlock>);
    expect(screen.getByTestId('code-block')).toHaveAttribute('data-size', 'md');
  });

  it('паритет с <Code variant="block">: ошибка копирования вызывает onCopyResult(false)', async () => {
    mockWriteText.mockRejectedValueOnce(new Error('Clipboard denied'));
    const onCopyResult = vi.fn();
    expectParity({ copyable: true, onCopyResult }, 'const x = 10;');

    render(
      <CodeBlock copyable onCopyResult={onCopyResult}>
        const x = 10;
      </CodeBlock>
    );
    fireEvent.click(screen.getByTestId('code-copy-button'));

    await vi.waitFor(() => {
      expect(onCopyResult).toHaveBeenCalledWith(false);
    });
    expect(screen.getByRole('status')).toHaveTextContent('Failed to copy code');
    expect(screen.getByTestId('code-copy-button')).toHaveAttribute('data-color-scheme', 'danger');
  });

  it('type-контракт: variant и asChild недоступны CodeBlock', () => {
    const valid = (
      <CodeBlock title="t" language="ts">
        code
      </CodeBlock>
    );
    const invalidVariant = (
      <CodeBlock
        // @ts-expect-error CodeBlock is block-only; variant is not accepted
        variant="block"
      >
        code
      </CodeBlock>
    );
    const invalidAsChild = (
      <CodeBlock
        // @ts-expect-error asChild is inline-only
        asChild
      >
        code
      </CodeBlock>
    );

    expect(valid).toBeTruthy();
    expect(invalidVariant).toBeTruthy();
    expect(invalidAsChild).toBeTruthy();
  });
});
