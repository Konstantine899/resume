import { describe, expect, it } from 'vitest';

import type { ContactContent } from '@/entities/ContactContent';

import type { ContactContentRootState } from '../types/types';
import { selectContactContent, selectContactQuery } from './selectors';

const DOC: ContactContent = {
  email: 'owner@example.com',
  texts: { contactDescription: { en: 'Hi', ru: 'Привет' } },
  formTexts: {},
  socialLinks: {},
};

describe('selectContactContent', () => {
  it('returns null for a null slice (nothing loaded)', () => {
    expect(selectContactContent({ contactContent: null })).toBeNull();
  });

  it('returns null when the slice key is missing', () => {
    expect(selectContactContent({} as unknown as ContactContentRootState)).toBeNull();
  });

  it('returns the loaded document', () => {
    const state: ContactContentRootState = { contactContent: DOC };
    expect(selectContactContent(state)).toBe(DOC);
  });
});

describe('selectContactQuery', () => {
  it('reads the getContactContent query status and cached payload from the api slice', () => {
    const state = {
      contactContent: null,
      api: {
        queries: {
          'getContactContent(undefined)': { status: 'fulfilled', data: null },
        },
      },
    } as unknown as ContactContentRootState;

    expect(selectContactQuery(state)).toMatchObject({ status: 'fulfilled', data: null });
  });

  it('keeps the cached payload visible through a background refetch/rejection', () => {
    const state = {
      contactContent: DOC,
      api: {
        queries: {
          'getContactContent(undefined)': {
            status: 'rejected',
            data: null,
            error: { status: 'FETCH_ERROR' },
          },
        },
      },
    } as unknown as ContactContentRootState;

    expect(selectContactQuery(state)).toMatchObject({
      status: 'rejected',
      data: null,
      error: { status: 'FETCH_ERROR' },
    });
  });

  it('defaults to uninitialized with no payload when the query entry is missing', () => {
    const state = {
      contactContent: null,
      api: { queries: {} },
    } as unknown as ContactContentRootState;

    expect(selectContactQuery(state)).toMatchObject({ status: 'uninitialized' });
    expect(selectContactQuery(state).data).toBeUndefined();
  });
});
