// Style contract checks for the Button shared mixins and CSS modules.

import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const readScss = (relativePath: string): string =>
  readFileSync(new URL(relativePath, import.meta.url), 'utf-8');

const buttonMixins = readScss('../../../../styles/mixins/_button.scss');
const moduleFiles = [
  ['Button', readScss('./Button.module.scss')],
  ['ButtonWithIcon', readScss('../ButtonWithIcon/ButtonWithIcon.module.scss')],
  ['IconButton', readScss('../IconButton/IconButton.module.scss')],
] as const;

const variants = ['primary', 'secondary', 'outline', 'ghost', 'sidebar'] as const;

const indexOfMatch = (source: string, pattern: RegExp, label: string): number => {
  const match = pattern.exec(source);
  if (!match || match.index === undefined) {
    throw new Error(`Expected ${label}`);
  }
  return match.index;
};

describe('Button style contract', () => {
  it('uses a valid token outline and removes the box-shadow custom property', () => {
    expect(buttonMixins).not.toContain('--btn-focus-outline');
    expect(buttonMixins).toMatch(
      /outline\s*:\s*var\(--space-0-5\)\s+solid\s+var\(--color-focus-ring\)\s*;/
    );
  });

  it('guards every hover/active state against disabled and loading states', () => {
    const guard =
      /:not\(\s*:disabled\s*,\s*\.disabled\s*,\s*\[aria-disabled=['"]true['"]\]\s*,\s*\[data-state=['"]loading['"]\]\s*\)/;
    expect(buttonMixins).not.toMatch(/:not\(:disabled\)\s*:not\(/);

    const guardedSelectors = buttonMixins.match(new RegExp(`:hover${guard.source}`, 'g'));
    const activeSelectors = buttonMixins.match(new RegExp(`:active${guard.source}`, 'g'));

    expect(guardedSelectors).toHaveLength(variants.length);
    expect(activeSelectors).toHaveLength(variants.length);
  });

  it('keeps a single base transition so reduced-motion is not overridden by variants', () => {
    const transitions = buttonMixins.match(
      /transition\s*:\s*all\s+var\(--duration-normal\)\s+var\(--ease-default\)\s*;/g
    );
    expect(transitions).toHaveLength(1);
    expect(buttonMixins).toMatch(/@media\s*\(\s*prefers-reduced-motion\s*:\s*reduce\s*\)/);
  });

  it('defines disabled state rules for native, class and aria-disabled states', () => {
    expect(buttonMixins).toMatch(
      /&:disabled[\s\S]*?&\.disabled[\s\S]*?&\[aria-disabled=['"]true['"]\]/
    );
  });

  it.each(moduleFiles)(
    '%s module removes unused imports and includes disabled state after all variants',
    (_name, source) => {
      expect(source).not.toMatch(/@use\s+['"]sass:color['"]\s*;/);
      expect(source).not.toMatch(/@use\s+['"]@\/shared\/styles\/variables['"]\s+as\s+\*/);

      const disabledIndex = indexOfMatch(
        source,
        /@include\s+button-disabled-state\s*;/,
        '@include button-disabled-state'
      );
      const colorSchemesIndex = indexOfMatch(
        source,
        /@include\s+color-schemes\s*;/,
        '@include color-schemes'
      );

      expect(disabledIndex).toBeGreaterThan(colorSchemesIndex);
      variants.forEach((variant) => {
        const variantIndex = indexOfMatch(
          source,
          new RegExp(`@include\\s+variant-${variant}\\s*;`),
          `@include variant-${variant}`
        );
        expect(disabledIndex).toBeGreaterThan(variantIndex);
      });
    }
  );
});
