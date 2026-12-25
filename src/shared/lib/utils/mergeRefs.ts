import {
  useCallback,
  useLayoutEffect,
  useRef,
  type MutableRefObject,
  type Ref,
  type RefObject,
} from 'react';

type ReactRef<T> = Ref<T> | RefObject<T | null> | MutableRefObject<T | null>;

const sameRefs = <T>(a: ReactRef<T>[], b: ReactRef<T>[]): boolean => {
  if (a.length !== b.length) return false;
  const counts = new Map<ReactRef<T>, number>();
  a.forEach((ref) => counts.set(ref, (counts.get(ref) ?? 0) + 1));
  return b.every((ref) => {
    const count = counts.get(ref);
    if (!count) return false;
    counts.set(ref, count - 1);
    return true;
  });
};

const uniqueRefs = <T>(refs: ReactRef<T>[]): ReactRef<T>[] => [...new Set(refs)].filter(Boolean);

const assignRef = <T>(ref: ReactRef<T>, node: T | null): void => {
  if (!ref) return;
  if (typeof ref === 'function') {
    ref(node);
  } else if ('current' in ref) {
    // eslint-disable-next-line no-param-reassign
    (ref as MutableRefObject<T | null>).current = node;
  }
};

/**
 * Merges multiple React refs into a single callback ref.
 * Supports callback refs, RefObject, and MutableRefObject.
 *
 * @param refs - The refs to merge
 * @returns A callback ref that sets all provided refs
 *
 * @example
 * ```tsx
 * const Component = forwardRef<HTMLDivElement, Props>((props, ref) => {
 *   const internalRef = useRef<HTMLDivElement>(null);
 *   const mergedRef = mergeRefs(ref, internalRef);
 *   return <div ref={mergedRef} />;
 * });
 * ```
 */
export function mergeRefs<T>(...refs: ReactRef<T>[]): (node: T | null) => void {
  return (node: T | null) => {
    refs.forEach((ref) => assignRef(ref, node));
  };
}

/**
 * React hook version of mergeRefs.
 * Returns a stable callback ref that updates all provided refs.
 * Latest refs are kept in a ref so the callback identity never changes.
 *
 * @param refs - The refs to merge
 * @returns A stable callback ref
 */
export function useMergeRefs<T>(...refs: ReactRef<T>[]): (node: T | null) => void {
  const refsRef = useRef<ReactRef<T>[]>(refs);
  const nodeRef = useRef<T | null>(null);

  const callback = useCallback((node: T | null) => {
    nodeRef.current = node;
    refsRef.current.forEach((ref) => assignRef(ref, node));
  }, []);

  useLayoutEffect(() => {
    const previousRefs = refsRef.current;
    const nextRefs = refs;
    refsRef.current = nextRefs;

    if (sameRefs(previousRefs, nextRefs)) {
      return;
    }

    const node = nodeRef.current;
    if (node === null) {
      return;
    }

    const uniquePreviousRefs = uniqueRefs(previousRefs);
    const uniqueNextRefs = uniqueRefs(nextRefs);
    const removedRefs = uniquePreviousRefs.filter((ref) => !nextRefs.includes(ref));
    const addedRefs = uniqueNextRefs.filter((ref) => !previousRefs.includes(ref));

    removedRefs.forEach((ref) => assignRef(ref, null));
    addedRefs.forEach((ref) => assignRef(ref, node));
  }, [refs]);

  return callback;
}
