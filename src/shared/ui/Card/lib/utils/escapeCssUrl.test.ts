import { describe, expect, it } from 'vitest';
import { escapeCssUrl } from './escapeCssUrl';

describe('escapeCssUrl', () => {
  it('keeps relative and external URLs unchanged', () => {
    expect(escapeCssUrl('/images/project.jpg')).toBe('/images/project.jpg');
    expect(escapeCssUrl('https://example.com/images/project.jpg')).toBe(
      'https://example.com/images/project.jpg'
    );
  });

  it('escapes backslashes and single quotes and strips line breaks', () => {
    expect(escapeCssUrl("https://example.com/a'b\\c\r\n.jpg")).toBe(
      "https://example.com/a\\'b\\\\c.jpg"
    );
  });
});
