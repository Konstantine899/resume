import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { i18n, loadRu } from '@/shared/lib/i18n';
import { Code } from '@/shared/ui/Code';

const CODE_LOCALE_EXPECTATIONS = {
  en: {
    loading: 'Loading',
    codeCopied: 'Code copied to clipboard',
    codeCopyFailed: 'Failed to copy code',
    copy: 'Copy',
    copied: 'Copied!',
    copyCode: 'Copy code',
    clickToCopy: 'Copy code',
    codeBlock: 'Code block',
    codeBlockWithTitle: 'Code block: demo.ts',
  },
  ru: {
    loading: 'Загрузка',
    codeCopied: 'Код скопирован в буфер обмена',
    codeCopyFailed: 'Не удалось скопировать код',
    copy: 'Копировать',
    copied: 'Скопировано!',
    copyCode: 'Копировать код',
    clickToCopy: 'Скопировать код',
    codeBlock: 'Блок кода',
    codeBlockWithTitle: 'Блок кода: demo.ts',
  },
} as const;

type CodeLocaleKey = keyof (typeof CODE_LOCALE_EXPECTATIONS)['en'];

describe('Code i18n interpolation', () => {
  const initialLanguage = i18n.language;

  afterEach(async () => {
    cleanup();
    await i18n.changeLanguage(initialLanguage);
  });

  it.each(['en', 'ru'] as const)(
    'покрывает все Code-ключи для %s с корректной интерполяцией title',
    async (language) => {
      if (language === 'ru') {
        await loadRu();
      }
      await i18n.changeLanguage(language);
      const expected = CODE_LOCALE_EXPECTATIONS[language];

      for (const key of Object.keys(expected) as CodeLocaleKey[]) {
        const actual =
          key === 'codeBlockWithTitle' ? i18n.t(key, { title: 'demo.ts' }) : i18n.t(key);
        expect(actual, `${language}.${key}`).toBe(expected[key]);
      }
    }
  );

  it('интерполирует title в codeBlockWithTitle для en и ru', async () => {
    await i18n.changeLanguage('en');
    const en = render(
      <Code variant="block" title="demo.ts">
        const x = 1;
      </Code>
    );
    expect(screen.getByTestId('code-block')).toHaveAttribute('aria-label', 'Code block: demo.ts');
    en.unmount();

    await loadRu();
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
