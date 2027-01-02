import { describe, expect, it } from 'vitest';
import { getCardClasses } from './getCardClasses';
import styles from './Card.module.scss';
import type { CardRadius, CardSize, CardVariant } from '../model/types';

const baseParams = {
  variant: 'default' as const,
  size: 'default' as const,
  radius: 'rounded' as const,
};

describe('getCardClasses', () => {
  it('maps variant, size and radius to CSS module classes', () => {
    const classes = getCardClasses({
      variant: 'workHistory',
      size: 'compact',
      radius: 'roundedXl',
    }).split(' ');

    expect(classes).toContain(styles.card);
    expect(classes).toContain(styles.workHistory);
    expect(classes).toContain(styles.compact);
    expect(classes).toContain(styles.roundedXl);
  });

  it('maps every supported size', () => {
    const sizes: CardSize[] = ['compact', 'default', 'large'];
    for (const size of sizes) {
      expect(getCardClasses({ ...baseParams, size }).split(' ')).toContain(styles[size]);
    }
  });

  it('maps every supported radius', () => {
    const radii: CardRadius[] = ['rounded', 'roundedXl', 'rounded2xl'];
    for (const radius of radii) {
      expect(getCardClasses({ ...baseParams, radius }).split(' ')).toContain(styles[radius]);
    }
  });

  it('adds fullWidth only when fullWidth is true', () => {
    expect(getCardClasses({ ...baseParams, fullWidth: true }).split(' ')).toContain(
      styles.fullWidth
    );
    expect(getCardClasses({ ...baseParams, fullWidth: false }).split(' ')).not.toContain(
      styles.fullWidth
    );
    expect(getCardClasses(baseParams).split(' ')).not.toContain(styles.fullWidth);
  });

  it('adds noHover only when hoverable is false', () => {
    expect(getCardClasses({ ...baseParams, hoverable: false }).split(' ')).toContain(
      styles.noHover
    );
    expect(getCardClasses({ ...baseParams, hoverable: true }).split(' ')).not.toContain(
      styles.noHover
    );
    expect(getCardClasses(baseParams).split(' ')).not.toContain(styles.noHover);
  });

  it('appends a custom className', () => {
    expect(getCardClasses({ ...baseParams, className: 'custom-class' }).split(' ')).toContain(
      'custom-class'
    );
  });

  it('does not emit undefined for invalid runtime values', () => {
    const result = getCardClasses({
      variant: 'invalid' as unknown as CardVariant,
      size: 'huge' as unknown as CardSize,
      radius: 'circle' as unknown as CardRadius,
    });
    const classes = result.split(' ');

    expect(classes).toContain(styles.card);
    expect(classes).not.toContain('undefined');
    expect(classes.every((className) => className.length > 0)).toBe(true);
  });
});
