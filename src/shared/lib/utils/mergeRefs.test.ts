import { describe, expect, it, vi } from 'vitest';
import { act, render, renderHook } from '@testing-library/react';
import { createElement, type MutableRefObject, type Ref, type RefObject } from 'react';
import { mergeRefs, useMergeRefs } from './mergeRefs';

type TestRef<T> = Ref<T> | RefObject<T | null> | MutableRefObject<T | null>;

const RefHost = ({ refs }: { refs: TestRef<HTMLDivElement>[] }) => {
  const mergedRef = useMergeRefs<HTMLDivElement>(...refs);
  return createElement('div', { 'data-testid': 'ref-node', ref: mergedRef });
};

const RemountHost = ({ refs, nodeKey }: { refs: TestRef<HTMLDivElement>[]; nodeKey: string }) => {
  const mergedRef = useMergeRefs<HTMLDivElement>(...refs);
  return createElement('div', { 'data-testid': 'remount-node', key: nodeKey, ref: mergedRef });
};

describe('mergeRefs', () => {
  it('assigns the node to object and callback refs and detaches on null', () => {
    const objectRef: MutableRefObject<HTMLDivElement | null> = { current: null };
    const callbackRef = vi.fn<(node: HTMLDivElement | null) => void>();
    const merged = mergeRefs<HTMLDivElement>(objectRef, callbackRef);
    const node = document.createElement('div');

    merged(node);

    expect(objectRef.current).toBe(node);
    expect(callbackRef).toHaveBeenCalledWith(node);

    merged(null);

    expect(objectRef.current).toBeNull();
    expect(callbackRef).toHaveBeenLastCalledWith(null);
  });

  it('ignores null and undefined refs', () => {
    const objectRef: MutableRefObject<HTMLDivElement | null> = { current: null };
    const merged = mergeRefs<HTMLDivElement>(
      objectRef,
      null as unknown as Ref<HTMLDivElement>,
      undefined as unknown as Ref<HTMLDivElement>
    );
    const node = document.createElement('div');

    expect(() => merged(node)).not.toThrow();
    expect(objectRef.current).toBe(node);
  });
});

describe('useMergeRefs', () => {
  it('returns a stable callback identity across rerenders', () => {
    const objectRef: MutableRefObject<HTMLDivElement | null> = { current: null };
    const { result, rerender } = renderHook(
      ({ refs }: { refs: TestRef<HTMLDivElement>[] }) => useMergeRefs<HTMLDivElement>(...refs),
      { initialProps: { refs: [objectRef] } }
    );

    const firstCallback = result.current;

    rerender({ refs: [objectRef] });
    expect(result.current).toBe(firstCallback);
  });

  it('attaches initial refs and detaches all refs on unmount', () => {
    const objectRef: MutableRefObject<HTMLDivElement | null> = { current: null };
    const callbackRef = vi.fn<(node: HTMLDivElement | null) => void>();

    const { getByTestId, unmount } = render(
      createElement(RefHost, { refs: [objectRef, callbackRef] })
    );
    const node = getByTestId('ref-node');

    expect(objectRef.current).toBe(node);
    expect(callbackRef).toHaveBeenCalledWith(node);

    callbackRef.mockClear();
    unmount();

    expect(objectRef.current).toBeNull();
    expect(callbackRef).toHaveBeenCalledWith(null);
  });

  it('detaches removed refs and attaches added refs when refs change on a mounted node', () => {
    const retainedObjectRef: MutableRefObject<HTMLDivElement | null> = { current: null };
    const retainedCallbackRef = vi.fn<(node: HTMLDivElement | null) => void>();
    const removedObjectRef: MutableRefObject<HTMLDivElement | null> = { current: null };
    const removedCallbackRef = vi.fn<(node: HTMLDivElement | null) => void>();
    const addedObjectRef: MutableRefObject<HTMLDivElement | null> = { current: null };
    const addedCallbackRef = vi.fn<(node: HTMLDivElement | null) => void>();

    const { getByTestId, rerender } = render(
      createElement(RefHost, {
        refs: [retainedObjectRef, retainedCallbackRef, removedObjectRef, removedCallbackRef],
      })
    );
    const node = getByTestId('ref-node');

    expect(retainedObjectRef.current).toBe(node);
    expect(removedObjectRef.current).toBe(node);
    expect(removedCallbackRef).toHaveBeenCalledWith(node);

    retainedCallbackRef.mockClear();
    removedCallbackRef.mockClear();

    rerender(
      createElement(RefHost, {
        refs: [retainedObjectRef, retainedCallbackRef, addedObjectRef, addedCallbackRef],
      })
    );

    expect(retainedObjectRef.current).toBe(node);
    expect(retainedCallbackRef).not.toHaveBeenCalled();
    expect(removedObjectRef.current).toBeNull();
    expect(removedCallbackRef).toHaveBeenCalledWith(null);
    expect(addedObjectRef.current).toBe(node);
    expect(addedCallbackRef).toHaveBeenCalledWith(node);
  });

  it('does not detach or reattach unchanged refs on rerender', () => {
    const objectRef: MutableRefObject<HTMLDivElement | null> = { current: null };
    const callbackRef = vi.fn<(node: HTMLDivElement | null) => void>();

    const { getByTestId, rerender } = render(
      createElement(RefHost, { refs: [objectRef, callbackRef] })
    );
    const node = getByTestId('ref-node');
    callbackRef.mockClear();

    rerender(createElement(RefHost, { refs: [objectRef, callbackRef] }));

    expect(objectRef.current).toBe(node);
    expect(callbackRef).not.toHaveBeenCalled();
  });

  it('does not call callbacks with null when refs change while no node is attached', () => {
    const removedRef = vi.fn<(node: HTMLDivElement | null) => void>();
    const addedRef = vi.fn<(node: HTMLDivElement | null) => void>();

    const { result, rerender } = renderHook(
      ({ refs }: { refs: TestRef<HTMLDivElement>[] }) => useMergeRefs<HTMLDivElement>(...refs),
      { initialProps: { refs: [removedRef] } }
    );

    rerender({ refs: [addedRef] });

    expect(removedRef).not.toHaveBeenCalled();
    expect(addedRef).not.toHaveBeenCalled();

    const node = document.createElement('div');
    act(() => {
      result.current(node);
    });

    expect(removedRef).not.toHaveBeenCalled();
    expect(addedRef).toHaveBeenCalledWith(node);
  });

  it('does not emit a duplicate null when refs change after the node is detached', () => {
    const removedRef = vi.fn<(node: HTMLDivElement | null) => void>();
    const addedRef = vi.fn<(node: HTMLDivElement | null) => void>();

    const { result, rerender } = renderHook(
      ({ refs }: { refs: TestRef<HTMLDivElement>[] }) => useMergeRefs<HTMLDivElement>(...refs),
      { initialProps: { refs: [removedRef] } }
    );
    const node = document.createElement('div');

    act(() => {
      result.current(node);
    });
    expect(removedRef).toHaveBeenCalledWith(node);

    act(() => {
      result.current(null);
    });
    expect(removedRef).toHaveBeenLastCalledWith(null);
    removedRef.mockClear();

    rerender({ refs: [addedRef] });

    expect(removedRef).not.toHaveBeenCalled();
    expect(addedRef).not.toHaveBeenCalled();
  });

  it('detects multiset ref changes and attaches the newly added ref', () => {
    const callbackRef = vi.fn<(node: HTMLDivElement | null) => void>();
    const addedObjectRef: MutableRefObject<HTMLDivElement | null> = { current: null };

    const { getByTestId, rerender } = render(
      createElement(RefHost, { refs: [callbackRef, callbackRef] })
    );
    const node = getByTestId('ref-node');
    callbackRef.mockClear();

    rerender(createElement(RefHost, { refs: [callbackRef, addedObjectRef] }));

    expect(addedObjectRef.current).toBe(node);
    expect(callbackRef).not.toHaveBeenCalledWith(null);
  });

  it('reattaches a same-commit remounted node to new refs and clears old refs', () => {
    const oldRef: MutableRefObject<HTMLDivElement | null> = { current: null };
    const newRef: MutableRefObject<HTMLDivElement | null> = { current: null };

    const { getByTestId, rerender } = render(
      createElement(RemountHost, { refs: [oldRef], nodeKey: 'first' })
    );
    const firstNode = getByTestId('remount-node');
    expect(oldRef.current).toBe(firstNode);

    rerender(createElement(RemountHost, { refs: [newRef], nodeKey: 'second' }));
    const secondNode = getByTestId('remount-node');

    expect(secondNode).not.toBe(firstNode);
    expect(oldRef.current).toBeNull();
    expect(newRef.current).toBe(secondNode);
  });
});
