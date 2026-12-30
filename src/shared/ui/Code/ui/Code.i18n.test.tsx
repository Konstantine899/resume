import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { i18n } from '@/shared/lib/i18n';
import { Code } from '@/shared/ui/Code';

describe('Code i18n interpolation', () => {
  const initialLanguage = i18n.language;

  afterEach(async () => {
    cleanup();
    await i18n.changeLanguage(initialLanguage);
  });

  it('интерполирует title в codeBlockWithTitle для en и ru', async () => {
    await i18n.changeLanguage('en');
    const en = render(
      <Code variant="block" title="demo.ts">
        const x = 1;
      </Code>
    );
    expect(screen.getByTestId('code-block')).toHaveAttribute('aria-label', 'Code block: demo.ts');
    en.unmount();

    await i18n.changeLanguage('ru');
    const ru = render(
      <Code variant="block" title="demo.ts">
        const x = 1;
      </Code>
    );
    expect(screen.getByTestId('code-block')).toHaveAttribute('aria-label', 'Блок кода: demo.ts');
    ru.unmount();
  });
});
