import { describe, expect, it } from 'vitest';

describe('ContactContent public API', () => {
  it('exports the flat schema and form-data schema only (no envelope or legacy helper)', async () => {
    const entity = await import('./index');

    expect(entity).toHaveProperty('ContactContentSchema');
    expect(entity).toHaveProperty('ContactFormDataSchema');
    expect(entity).not.toHaveProperty('ContactContentEnvelopeSchema');
    expect(entity).not.toHaveProperty('isHttpsUrl');
  });
});
