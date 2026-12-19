// Slice tests — server-backed Contact read model (E2 §4.5).

import { configureStore } from '@reduxjs/toolkit';
import { beforeEach, describe, expect, it } from 'vitest';

import type { ContactContent } from '@/entities/ContactContent';
import type { ContactContentDto } from '@/shared/api';
import { storeReducers } from '@/storeReducers';

import * as sliceModule from './contactContentSlice';
import { contactContentReducer, contactTableField, setDocument } from './contactContentSlice';

const DOC: ContactContent = {
  email: 'loaded@example.com',
  texts: {
    contactDescription: { en: 'Loaded description.', ru: 'Загруженное описание.' },
  },
  formTexts: {
    contactFormSent: { en: 'Sent!', ru: 'Отправлено!' },
  },
  socialLinks: {
    github: { name: 'GitHub', href: 'https://github.com/example' },
  },
};

const DTO: ContactContentDto = {
  email: 'loaded@example.com',
  texts: {
    contactDescription: { en: 'Loaded description.', ru: 'Загруженное описание.' },
  },
  formTexts: {
    contactFormSent: { en: 'Sent!', ru: 'Отправлено!' },
  },
  socialLinks: {
    github: { name: 'GitHub', href: 'https://github.com/example' },
    unsafe: { name: 'Unsafe', href: 'ftp://example.com' },
  },
};

const makeStore = () => configureStore({ reducer: storeReducers });

const fulfilledAction = (payload: ContactContentDto | null) => ({
  type: 'api/executeQuery/fulfilled',
  payload,
  meta: {
    arg: {
      endpointName: 'getContactContent',
      originalArgs: undefined,
      queryCacheKey: 'getContactContent(undefined)',
      type: 'query',
    },
    requestId: 'slice-test',
    requestStatus: 'fulfilled',
    fulfilledTimeStamp: 0,
  },
});

const rejectedAction = () => ({
  type: 'api/executeQuery/rejected',
  error: { message: 'network error' },
  meta: {
    arg: {
      endpointName: 'getContactContent',
      originalArgs: undefined,
      queryCacheKey: 'getContactContent(undefined)',
      type: 'query',
    },
    requestId: 'slice-test-rejected',
    requestStatus: 'rejected',
    rejectedWithValue: false,
    requestState: 'complete',
    aborted: false,
    condition: false,
  },
});

describe('storeReducers injection', () => {
  it('exposes the contactContent slice under its plan key', () => {
    expect(storeReducers).toHaveProperty('contactContent');
  });
});

describe('initial state and server hydration (E2 §4.5)', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('starts null — no seed fallback and no localStorage hydration', () => {
    localStorage.setItem('resume.contact.content', JSON.stringify({ v: 1, content: DOC }));
    const store = makeStore();
    expect(store.getState().contactContent).toBeNull();
  });

  it('setDocument replaces the document and accepts null', () => {
    const store = makeStore();
    store.dispatch(setDocument(DOC));
    expect(store.getState().contactContent).toEqual(DOC);
    store.dispatch(setDocument(null));
    expect(store.getState().contactContent).toBeNull();
  });

  it('adapts a getContactContent fulfilled DTO and filters unsafe socials', () => {
    const store = makeStore();
    store.dispatch(fulfilledAction(DTO));

    expect(store.getState().contactContent).toEqual(DOC);
    expect(store.getState().contactContent?.socialLinks).not.toHaveProperty('unsafe');
  });

  it('keeps the loaded document when a getContactContent query rejects', () => {
    const store = makeStore();
    store.dispatch(setDocument(DOC));
    store.dispatch(rejectedAction());

    expect(store.getState().contactContent).toEqual(DOC);
  });

  it('does not seed a rejected unloaded query', () => {
    const store = makeStore();
    store.dispatch(rejectedAction());

    expect(store.getState().contactContent).toBeNull();
  });

  it('stores null when getContactContent fulfilled carries null', () => {
    const store = makeStore();
    store.dispatch(setDocument(DOC));
    store.dispatch(fulfilledAction(null));

    expect(store.getState().contactContent).toBeNull();
  });

  it('ignores legacy client-side CRUD/reset action types', () => {
    const store = makeStore();
    store.dispatch({ type: 'contactContent/updateContactContent', payload: DOC });
    store.dispatch({ type: 'contactContent/upsertContactTableRow', payload: DOC });
    store.dispatch({ type: 'contactContent/removeContactTableRow', payload: { key: 'x' } });
    store.dispatch({ type: 'contactContent/resetContactTable', payload: { table: 'texts' } });
    store.dispatch({ type: 'contactContent/resetToDefaults' });

    expect(store.getState().contactContent).toBeNull();
  });

  it('does not expose the removed CRUD/reset actions or storage surface', () => {
    const exported = sliceModule as unknown as Record<string, unknown>;
    for (const name of [
      'updateContactContent',
      'upsertContactTableRow',
      'removeContactTableRow',
      'resetContactTable',
      'resetToDefaults',
    ]) {
      expect(exported).not.toHaveProperty(name);
    }
  });

  it('replaces the whole document on setDocument (full replace, no merge)', () => {
    const store = makeStore();
    store.dispatch(setDocument(DOC));
    store.dispatch(
      setDocument({ email: 'next@example.com', texts: {}, formTexts: {}, socialLinks: {} })
    );

    expect(store.getState().contactContent).toEqual({
      email: 'next@example.com',
      texts: {},
      formTexts: {},
      socialLinks: {},
    });
  });
});

describe('contactTableField', () => {
  it('maps table ids to domain document fields', () => {
    expect(contactTableField('texts')).toBe('texts');
    expect(contactTableField('formTexts')).toBe('formTexts');
    expect(contactTableField('socials')).toBe('socialLinks');
  });
});

describe('contactContentReducer', () => {
  it('initializes to null', () => {
    expect(contactContentReducer(undefined, { type: '@@INIT' })).toBeNull();
  });
});
