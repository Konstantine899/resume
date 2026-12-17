import { describe, expect, it } from 'vitest';

import { adaptTechnology, isTechnologyUrl, toTechnologyUpsertDto } from './adapters';

const UUID_KEY = '2f1c9a7e-4b3d-4c8f-9a1b-7d6e5f4a3b2c.webp';

describe('Technology adapters', () => {
  it('reads name ?? key', () => {
    expect(adaptTechnology({ key: 'react', url: 'https://cdn.example/react.svg' })).toEqual({
      key: 'react',
      name: 'react',
      url: 'https://cdn.example/react.svg',
    });
    expect(
      adaptTechnology({ key: 'react', name: 'React', url: 'https://cdn.example/react.svg' })
    ).toEqual({
      key: 'react',
      name: 'React',
      url: 'https://cdn.example/react.svg',
    });
  });

  it('normalizes media keys to media URLs and keeps http(s) URLs', () => {
    const fromKey = adaptTechnology({ key: 'icon', url: UUID_KEY });
    expect(fromKey.url).toContain('/media/');
    expect(fromKey.url).toContain(UUID_KEY);

    const fromUrl = adaptTechnology({ key: 'icon', url: 'https://cdn.example/a.svg' });
    expect(fromUrl.url).toBe('https://cdn.example/a.svg');
  });

  it('writes the upsert DTO without name', () => {
    const dto = toTechnologyUpsertDto({
      key: 'react',
      name: 'React',
      url: 'https://cdn.example/react.svg',
      invertInDark: true,
    });
    expect(dto).toEqual({
      key: 'react',
      url: 'https://cdn.example/react.svg',
      invertInDark: true,
    });
    expect(dto).not.toHaveProperty('name');
  });

  it('omits undefined invertInDark', () => {
    const dto = toTechnologyUpsertDto({ key: 'react', url: 'https://cdn.example/react.svg' });
    expect(dto).not.toHaveProperty('invertInDark');
  });

  it('accepts http(s) URLs and base media keys only', () => {
    const scriptUrl = `java${'script:alert(1)'}`;
    expect(isTechnologyUrl('https://cdn.example/a.svg')).toBe(true);
    expect(isTechnologyUrl('http://localhost:3000/media/a.png')).toBe(true);
    expect(isTechnologyUrl(UUID_KEY)).toBe(true);
    expect(isTechnologyUrl(scriptUrl)).toBe(false);
    expect(isTechnologyUrl('/images/a.png')).toBe(false);
    expect(isTechnologyUrl('')).toBe(false);
  });
});
