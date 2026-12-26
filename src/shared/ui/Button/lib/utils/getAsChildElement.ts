// ============================================
// getAsChildElement — validates an asChild element
// ============================================

import { Children, isValidElement } from 'react';
import type { ReactElement, ReactNode } from 'react';

/**
 * Returns the single valid React element required by `asChild`, or `null`.
 *
 * @remarks
 * Non-throwing replacement for `React.Children.only`: text, multiple children
 * and empty children return `null` and emit a development-only warning.
 *
 * @param children - The `children` prop passed to the polymorphic component
 * @param componentName - Component name used in the development warning
 * @returns The single valid child element, or `null`
 */
export const getAsChildElement = (
  children: ReactNode,
  componentName: string
): ReactElement | null => {
  const count = Children.count(children);
  if (count === 1 && isValidElement(children)) {
    return children as ReactElement;
  }

  if (process.env.NODE_ENV === 'development') {
    const reason =
      count === 0 ? 'no children' : count > 1 ? 'multiple children' : 'a non-element child';
    // eslint-disable-next-line no-console
    console.warn(
      `[${componentName}] asChild requires exactly one React element child (received ${reason}).`
    );
  }

  return null;
};
