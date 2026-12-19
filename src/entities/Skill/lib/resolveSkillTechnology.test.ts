import { describe, expect, it } from 'vitest';

import { resolveSkillTechnology, type ResolvedSkillTechnology } from './resolveSkillTechnology';
import type { SkillTechnology } from '../model/types/types';

describe('resolveSkillTechnology', () => {
  it('normalizes a name-backed record without any catalog lookup', () => {
    const record: SkillTechnology = {
      name: 'React',
      iconSvg: 'https://cdn.example/react.svg',
      invertInDark: true,
    };
    const resolved = resolveSkillTechnology(record);
    expect(resolved).toEqual({
      name: 'React',
      iconSvg: 'https://cdn.example/react.svg',
      invertInDark: true,
    });
  });

  it('is a single-argument name normalizer (no catalog parameter)', () => {
    expect(resolveSkillTechnology.length).toBe(1);
  });

  it('keeps the snapshot icon and other fields untouched', () => {
    const record: SkillTechnology = {
      name: 'Node.js',
      iconSvg: 'legacy-node.svg',
      invertInDark: false,
      iconFilter: 'invert(1)',
    };
    const resolved = resolveSkillTechnology(record);
    expect(resolved.iconSvg).toBe('legacy-node.svg');
    expect(resolved.invertInDark).toBe(false);
    expect(resolved.iconFilter).toBe('invert(1)');
  });

  it('does not mutate the input record', () => {
    const record: SkillTechnology = { name: 'Preact', iconSvg: 'preact' };
    resolveSkillTechnology(record);
    expect(record).toEqual({ name: 'Preact', iconSvg: 'preact' });
  });

  it('makes `name` a string even for a degenerate record (D6)', () => {
    const record: SkillTechnology = {};
    const resolved: ResolvedSkillTechnology = resolveSkillTechnology(record);
    expect(resolved.name).toBe('');
    expect(typeof resolved.name).toBe('string');
  });

  it('preserves an empty name rather than inventing a label', () => {
    const resolved = resolveSkillTechnology({ name: '', iconSvg: 'x' });
    expect(resolved.name).toBe('');
    expect(resolved.iconSvg).toBe('x');
  });
});
