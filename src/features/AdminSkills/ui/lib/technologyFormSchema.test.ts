import { describe, expect, it } from 'vitest';
import type { Technology } from '@/entities/Technology';
import {
  emptyTechnologyFormValues,
  makeTechnologyFormSchema,
  toTechnologyFormValues,
} from './technologyFormSchema';

const UUID_KEY = '2f1c9a7e-4b3d-4c8f-9a1b-7d6e5f4a3b2c.svg';

const REACT: Technology = {
  key: 'react',
  name: 'React',
  url: 'https://cdn.example/react.svg',
  invertInDark: true,
};

const NODE: Technology = {
  key: 'nodejs',
  name: 'Node.js',
  url: 'https://cdn.example/nodejs.svg',
};

const MEDIA: Technology = {
  key: 'media',
  name: 'Media Icon',
  url: UUID_KEY,
};

const VALID = { selectedTechKey: 'react', invertInDark: false };

describe('makeTechnologyFormSchema', () => {
  it('accepts a valid catalog selection with an http icon', () => {
    expect(makeTechnologyFormSchema([], [REACT]).safeParse(VALID).success).toBe(true);
  });

  it('accepts a media key icon URL', () => {
    expect(
      makeTechnologyFormSchema([], [MEDIA]).safeParse({
        selectedTechKey: 'media',
        invertInDark: false,
      }).success
    ).toBe(true);
  });

  it('accepts a relative /media/<base media key> icon URL', () => {
    const relativeMedia: Technology = {
      key: 'relative-media',
      name: 'Relative Media',
      url: `/media/${UUID_KEY}`,
    };
    expect(
      makeTechnologyFormSchema([], [relativeMedia]).safeParse({
        selectedTechKey: 'relative-media',
        invertInDark: false,
      }).success
    ).toBe(true);
  });

  it('rejects an empty selection', () => {
    const result = makeTechnologyFormSchema([], [REACT]).safeParse({
      ...VALID,
      selectedTechKey: '',
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      const issue = result.error.issues.find((entry) => entry.path[0] === 'selectedTechKey');
      expect(issue?.message).toBe('skillsErrTechName');
    }
  });

  it('rejects a selection that is not in the technology catalog', () => {
    const result = makeTechnologyFormSchema([], [REACT]).safeParse({
      selectedTechKey: 'nodejs',
      invertInDark: false,
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      const issue = result.error.issues.find((entry) => entry.path[0] === 'selectedTechKey');
      expect(issue?.message).toBe('skillsErrTechName');
    }
  });

  it('rejects a duplicated derived name in create mode', () => {
    const result = makeTechnologyFormSchema(['React'], [REACT]).safeParse(VALID);
    expect(result.success).toBe(false);
    if (!result.success) {
      const issue = result.error.issues.find((entry) => entry.path[0] === 'selectedTechKey');
      expect(issue?.message).toBe('skillsErrTechExists');
    }
  });

  it('edit mode accepts the original name and rejects another taken name', () => {
    expect(makeTechnologyFormSchema(['React'], [REACT], 'React').safeParse(VALID).success).toBe(
      true
    );

    const conflict = makeTechnologyFormSchema(
      ['React', 'Node.js'],
      [REACT, NODE],
      'React'
    ).safeParse({ selectedTechKey: 'nodejs', invertInDark: false });
    expect(conflict.success).toBe(false);
    if (!conflict.success) {
      const issue = conflict.error.issues.find((entry) => entry.path[0] === 'selectedTechKey');
      expect(issue?.message).toBe('skillsErrTechExists');
    }
  });

  it('rejects an empty derived name (1–48 server limit)', () => {
    const blank: Technology = { key: 'blank', name: '', url: 'https://cdn.example/blank.svg' };
    const result = makeTechnologyFormSchema([], [blank]).safeParse({
      selectedTechKey: 'blank',
      invertInDark: false,
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      const issue = result.error.issues.find((entry) => entry.path[0] === 'selectedTechKey');
      expect(issue?.message).toBe('skillsErrTechNameLength');
    }
  });

  it('rejects a derived name longer than 48 chars', () => {
    const long: Technology = {
      key: 'long',
      name: 'a'.repeat(49),
      url: 'https://cdn.example/long.svg',
    };
    const result = makeTechnologyFormSchema([], [long]).safeParse({
      selectedTechKey: 'long',
      invertInDark: false,
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      const issue = result.error.issues.find((entry) => entry.path[0] === 'selectedTechKey');
      expect(issue?.message).toBe('skillsErrTechNameLength');
    }
  });

  it('accepts a derived name of exactly 48 chars', () => {
    const exact: Technology = {
      key: 'exact',
      name: 'a'.repeat(48),
      url: 'https://cdn.example/exact.svg',
    };
    expect(
      makeTechnologyFormSchema([], [exact]).safeParse({
        selectedTechKey: 'exact',
        invertInDark: false,
      }).success
    ).toBe(true);
  });

  it('rejects legacy Vite / non-writable icon URLs', () => {
    const vite: Technology = {
      key: 'legacy',
      name: 'Legacy',
      url: '/assets/legacy-Ab12cd34.svg',
    };
    const bare: Technology = { key: 'bare', name: 'Bare', url: 'react' };
    const relative: Technology = {
      key: 'relative',
      name: 'Relative',
      url: '/icons/react.svg',
    };
    const badMedia: Technology = {
      key: 'bad-media',
      name: 'Bad Media',
      url: '/media/not-a-media-key.svg',
    };

    for (const tech of [vite, bare, relative, badMedia]) {
      const result = makeTechnologyFormSchema([], [tech]).safeParse({
        selectedTechKey: tech.key,
        invertInDark: false,
      });
      expect(result.success).toBe(false);
      if (!result.success) {
        const issue = result.error.issues.find((entry) => entry.path[0] === 'selectedTechKey');
        expect(issue?.message).toBe('skillsErrIconWritable');
      }
    }
  });

  it('rejects a non-boolean invertInDark', () => {
    const result = makeTechnologyFormSchema([], [REACT]).safeParse({
      ...VALID,
      invertInDark: 'yes',
    });
    expect(result.success).toBe(false);
  });
});

describe('technology form value helpers', () => {
  it('empty values start without a selected technology', () => {
    expect(emptyTechnologyFormValues()).toEqual({ selectedTechKey: '', invertInDark: false });
  });

  it('matches the persisted display name back to the catalog key', () => {
    expect(
      toTechnologyFormValues(
        { name: 'Node.js', iconSvg: 'https://cdn.example/nodejs.svg', invertInDark: false },
        [REACT, NODE]
      )
    ).toEqual({ selectedTechKey: 'nodejs', invertInDark: false });
  });

  it('falls back to the catalog invert flag when the record has none', () => {
    expect(toTechnologyFormValues({ name: 'React', iconSvg: 'x' }, [REACT])).toEqual({
      selectedTechKey: 'react',
      invertInDark: true,
    });
  });

  it('matches a legacy key-shaped name against the catalog key', () => {
    expect(toTechnologyFormValues({ name: 'nodejs', iconSvg: 'x' }, [NODE])).toEqual({
      selectedTechKey: 'nodejs',
      invertInDark: false,
    });
  });

  it('leaves unmatched legacy records without a selection', () => {
    expect(
      toTechnologyFormValues({ name: 'Unknown', iconSvg: 'x', invertInDark: true }, [REACT])
    ).toEqual({ selectedTechKey: '', invertInDark: true });
  });
});
