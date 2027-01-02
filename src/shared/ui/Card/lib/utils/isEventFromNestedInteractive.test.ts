import { describe, expect, it } from 'vitest';
import { isEventFromNestedInteractive } from './isEventFromNestedInteractive';

describe('isEventFromNestedInteractive', () => {
  it('detects events originating from nested interactive descendants', () => {
    const root = document.createElement('div');
    const button = document.createElement('button');
    root.appendChild(button);

    expect(isEventFromNestedInteractive(button, root)).toBe(true);
    expect(isEventFromNestedInteractive(root, root)).toBe(false);
  });

  it('treats option and area[href] as nested interactive (synced with Card)', () => {
    const root = document.createElement('div');
    const option = document.createElement('option');
    const areaWithHref = document.createElement('area');
    areaWithHref.setAttribute('href', '/path');
    const areaWithoutHref = document.createElement('area');
    root.appendChild(option);
    root.appendChild(areaWithHref);
    root.appendChild(areaWithoutHref);

    expect(isEventFromNestedInteractive(option, root)).toBe(true);
    expect(isEventFromNestedInteractive(areaWithHref, root)).toBe(true);
    expect(isEventFromNestedInteractive(areaWithoutHref, root)).toBe(false);
  });

  it('returns false for non-Element targets', () => {
    const root = document.createElement('div');
    expect(isEventFromNestedInteractive(null, root)).toBe(false);
    expect(isEventFromNestedInteractive(document, root)).toBe(false);
  });
});
