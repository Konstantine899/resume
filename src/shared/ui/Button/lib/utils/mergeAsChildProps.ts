// src/shared/ui/Button/lib/utils/mergeAsChildProps.ts

import { sanitizeHref } from '@/shared/lib/utils';
import { classNames } from '@/shared/lib/utils/classNames';
import type {
  KeyboardEvent as ReactKeyboardEvent,
  KeyboardEventHandler,
  MouseEvent as ReactMouseEvent,
  MouseEventHandler,
  ReactElement,
} from 'react';

/**
 * Intrinsic elements that already carry interactive semantics
 * (focusable + keyboard-activatable on their own).
 */
const INTERACTIVE_ELEMENTS = ['a', 'button', 'input', 'select', 'textarea'] as const;

/**
 * Returns true when `type` is an intrinsic element that must not receive an
 * explicit `role="button"`, `tabIndex` or an Enter/Space activation handler.
 *
 * @remarks
 * Custom components (functions/classes) are not recognised as interactive: we
 * cannot know what they render, so the composed element gets button semantics —
 * the safe default for a Button.
 *
 * When `props` is passed for an anchor, the anchor is only considered interactive
 * if it actually has an `href` (an `<a>` without `href` is not focusable or
 * keyboard-activatable). Calling with just the tag keeps the tag-only check.
 *
 * @param type - `element.type` of a React element (string tag or component)
 * @param props - Optional resolved props used to refine anchor interactivity
 */
export const isInteractiveElement = (type: unknown, props?: Record<string, unknown>): boolean => {
  if (typeof type !== 'string' || !(INTERACTIVE_ELEMENTS as readonly string[]).includes(type)) {
    return false;
  }

  if (type === 'a' && props !== undefined) {
    return typeof props.href === 'string';
  }

  return true;
};

/**
 * Options for {@link mergeAsChildProps}.
 */
export interface MergeAsChildPropsOptions {
  /** Single, already validated child of the Button component */
  child: ReactElement;
  /** Computed button className returned by `useButton` */
  buttonClassName: string;
  /** Optional disabled modifier class from the component's CSS module */
  disabledClassName?: string;
  /** `data-testid` of the composed element (caller can override via restProps) */
  dataTestId: string;
  /** Guarded click handler returned by `useButton` */
  handleClick: MouseEventHandler;
  /** Guarded Enter/Space activation handler returned by `useButton` */
  handleKeyDown: KeyboardEventHandler<HTMLElement>;
  /**
   * Raw Button `onKeyDown` for native interactive children.
   * @description Native interactive elements keep their own activation, so they
   * only receive the caller's handler (composed with the child's own handler),
   * never the synthetic Enter/Space activation in `handleKeyDown`.
   */
  buttonKeyDown?: KeyboardEventHandler<HTMLElement>;
  /** `disabled || loading` — drives `aria-disabled` and the disabled modifier */
  isDisabled: boolean;
  /** `loading` — drives `aria-busy` and `data-state` */
  loading: boolean;
  /**
   * `href` passed to the Button component itself.
   * @description Precedence: component `href` → child `href` → `extraProps.href` →
   * `restProps.href`; every source is sanitized.
   */
  href?: string;
  /** Component-owned attributes merged after `restProps` so they win (e.g. `aria-label`) */
  extraProps?: Record<string, unknown>;
  /** Remaining props passed to the Button component */
  restProps?: Record<string, unknown>;
}

/**
 * Builds the props that `asChild` merges into the Button's single child.
 *
 * @remarks
 * Centralizes the three things every `asChild` implementation must get right so
 * they cannot drift between Button, IconButton and ButtonWithIcon:
 *
 * 1. **Security** — any `href` from the Button, child, `extraProps` or `restProps`
 *    goes through `sanitizeHref`, so `javascript:`/`data:` values are dropped instead
 *    of rendered. Precedence: component → child → `extraProps` → `restProps`.
 * 2. **Semantics** — only non-interactive children get `role="button"`,
 *    `tabIndex={0}` and an Enter/Space activation handler; a real `<a href>` /
 *    `<button>` keeps its native semantics and native activation.
 * 3. **State** — `aria-disabled`, `aria-busy`, `data-state`, `data-testid`,
 *    className merge and the composed `onClick`/`onKeyDown` are authoritative
 *    over Button `restProps`; `data-testid` stays caller-overridable.
 *
 * Handlers are composed with child handlers: a child `onClick` runs first and a
 * child `preventDefault()` stops the Button handler; when disabled/loading the
 * activation is blocked before either handler runs. Child and Button `onKeyDown`
 * are both preserved.
 *
 * The returned object does not add `ref` itself: React 19 delivers `ref` inside the
 * Button's props (the legacy second-arg `ref` is `undefined` for non-forwardRef
 * components), so `restProps` already carries it and it remains in the merged props.
 * Re-adding `ref` from the second argument would mask the real value with `undefined`.
 *
 * @returns Props to pass to `cloneElement`
 */
export const mergeAsChildProps = ({
  child,
  buttonClassName,
  disabledClassName,
  dataTestId,
  handleClick,
  handleKeyDown,
  buttonKeyDown,
  isDisabled,
  loading,
  href,
  extraProps,
  restProps,
}: MergeAsChildPropsOptions): Record<string, unknown> => {
  const childProps = child.props as Record<string, unknown>;
  const childHref = typeof childProps.href === 'string' ? childProps.href : undefined;
  const extraHref = typeof extraProps?.href === 'string' ? extraProps.href : undefined;
  const restHref = typeof restProps?.href === 'string' ? restProps.href : undefined;
  const mergedHref = href ?? childHref ?? extraHref ?? restHref;
  const sanitizedHref = mergedHref !== undefined ? sanitizeHref(mergedHref) : undefined;
  const interactive = isInteractiveElement(child.type, { href: sanitizedHref });
  const childKeyDown = childProps.onKeyDown as KeyboardEventHandler<HTMLElement> | undefined;
  const childClick = childProps.onClick as MouseEventHandler<HTMLElement> | undefined;

  const composedClick = (event: ReactMouseEvent<HTMLElement>): void => {
    if (isDisabled) {
      event.preventDefault();
      return;
    }
    childClick?.(event);
    if (event.defaultPrevented) {
      return;
    }
    handleClick(event);
  };

  const interactiveKeyDown = (event: ReactKeyboardEvent<HTMLElement>): void => {
    childKeyDown?.(event);
    buttonKeyDown?.(event);
  };

  const composedKeyDown = (event: ReactKeyboardEvent<HTMLElement>): void => {
    childKeyDown?.(event);
    handleKeyDown(event);
  };

  const restTestId = restProps?.['data-testid'];
  const effectiveDataTestId = typeof restTestId === 'string' ? restTestId : dataTestId;

  const merged: Record<string, unknown> = {
    ...restProps,
    ...extraProps,
    className: classNames(
      buttonClassName,
      typeof childProps.className === 'string' ? childProps.className : undefined,
      isDisabled && disabledClassName
    ),
    onClick: composedClick,
    'aria-disabled': isDisabled || undefined,
    'aria-busy': loading || undefined,
    'data-state': loading ? 'loading' : 'idle',
    'data-testid': effectiveDataTestId,
  };

  if (interactive) {
    // Preserve the child's own role/tabIndex, but drop any Button rest-prop override.
    if (childProps.role !== undefined) {
      merged.role = childProps.role;
    } else {
      delete merged.role;
    }
    if (childProps.tabIndex !== undefined) {
      merged.tabIndex = childProps.tabIndex;
    } else {
      delete merged.tabIndex;
    }
    if (childKeyDown || buttonKeyDown) {
      merged.onKeyDown = interactiveKeyDown;
    } else {
      delete merged.onKeyDown;
    }
  } else {
    merged.role = childProps.role ?? 'button';
    merged.tabIndex = childProps.tabIndex ?? 0;
    merged.onKeyDown = composedKeyDown;
  }

  // Never let `href` from restProps/extraProps bypass sanitization (or stay non-string).
  delete merged.href;
  if (mergedHref !== undefined) {
    merged.href = sanitizedHref;
  }

  return merged;
};
