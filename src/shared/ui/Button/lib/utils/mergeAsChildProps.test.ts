// src/shared/ui/Button/lib/utils/mergeAsChildProps.test.ts

// Disable no-script-url: dangerous javascript: values are intentional
// test fixtures for sanitizeHref — asserting they are REJECTED.
/* eslint-disable no-script-url */

import { createElement } from 'react';
import type {
  KeyboardEventHandler,
  MouseEvent as ReactMouseEvent,
  MouseEventHandler,
  ReactElement,
} from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { isInteractiveElement, mergeAsChildProps } from './mergeAsChildProps';
import type { MergeAsChildPropsOptions } from './mergeAsChildProps';

describe('isInteractiveElement', () => {
  it('returns true for native interactive tags', () => {
    expect(isInteractiveElement('a')).toBe(true);
    expect(isInteractiveElement('button')).toBe(true);
    expect(isInteractiveElement('input')).toBe(true);
    expect(isInteractiveElement('select')).toBe(true);
    expect(isInteractiveElement('textarea')).toBe(true);
  });

  it('treats an anchor as interactive only when it has an href', () => {
    expect(isInteractiveElement('a', { href: '/about' })).toBe(true);
    expect(isInteractiveElement('a', { href: '' })).toBe(true);
    expect(isInteractiveElement('a', {})).toBe(false);
    expect(isInteractiveElement('a', { href: undefined })).toBe(false);
  });

  it('returns false for non-interactive tags', () => {
    expect(isInteractiveElement('div')).toBe(false);
    expect(isInteractiveElement('span')).toBe(false);
    expect(isInteractiveElement('p')).toBe(false);
  });

  it('returns false for composite components', () => {
    const Component = (): null => null;

    expect(isInteractiveElement(Component)).toBe(false);
    expect(isInteractiveElement(undefined)).toBe(false);
  });
});

describe('mergeAsChildProps', () => {
  let handleClick: ReturnType<typeof vi.fn>;
  let handleKeyDown: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    vi.clearAllMocks();
    handleClick = vi.fn();
    handleKeyDown = vi.fn();
  });

  const buildOptions = (
    child: ReactElement,
    overrides: Partial<MergeAsChildPropsOptions> = {}
  ): MergeAsChildPropsOptions => ({
    child,
    buttonClassName: 'button primary md',
    disabledClassName: 'disabled',
    dataTestId: 'button',
    handleClick: handleClick as unknown as MouseEventHandler,
    handleKeyDown: handleKeyDown as unknown as KeyboardEventHandler<HTMLElement>,
    isDisabled: false,
    loading: false,
    ...overrides,
  });

  const createMouseEvent = (): ReactMouseEvent<HTMLElement> & { defaultPrevented: boolean } => {
    const event = {
      defaultPrevented: false,
      preventDefault: vi.fn(() => {
        event.defaultPrevented = true;
      }),
      stopPropagation: vi.fn(),
    };
    return event as unknown as ReactMouseEvent<HTMLElement> & { defaultPrevented: boolean };
  };

  it('merges the button className with the child className', () => {
    const child = createElement('div', { className: 'child-class' });

    const merged = mergeAsChildProps(buildOptions(child));

    expect(merged.className).toBe('button primary md child-class');
  });

  it('adds the disabled modifier class only when disabled', () => {
    const child = createElement('div');

    const enabled = mergeAsChildProps(buildOptions(child));
    const disabled = mergeAsChildProps(buildOptions(child, { isDisabled: true }));

    expect(enabled.className).not.toContain('disabled');
    expect(disabled.className).toContain('disabled');
  });

  it('sets the state attributes from isDisabled and loading', () => {
    const child = createElement('div');

    const idle = mergeAsChildProps(buildOptions(child));
    const busy = mergeAsChildProps(buildOptions(child, { isDisabled: true, loading: true }));

    expect(idle['aria-disabled']).toBeUndefined();
    expect(idle['aria-busy']).toBeUndefined();
    expect(idle['data-state']).toBe('idle');
    expect(busy['aria-disabled']).toBe(true);
    expect(busy['aria-busy']).toBe(true);
    expect(busy['data-state']).toBe('loading');
    expect(busy['data-testid']).toBe('button');
  });

  it('adds role, tabIndex and an activation handler for a non-interactive child', () => {
    const child = createElement('div');

    const merged = mergeAsChildProps(buildOptions(child));

    expect(merged.role).toBe('button');
    expect(merged.tabIndex).toBe(0);
    expect(merged.onKeyDown).toBeTypeOf('function');
  });

  it('treats an anchor without href as non-interactive', () => {
    const child = createElement('a');

    const merged = mergeAsChildProps(buildOptions(child));

    expect(merged.role).toBe('button');
    expect(merged.tabIndex).toBe(0);
    expect(merged.onKeyDown).toBeTypeOf('function');
  });

  it('keeps native semantics for an interactive child', () => {
    const child = createElement('a', { href: '/about' });

    const merged = mergeAsChildProps(buildOptions(child));

    expect(merged).not.toHaveProperty('role');
    expect(merged).not.toHaveProperty('tabIndex');
    expect(merged).not.toHaveProperty('onKeyDown');
  });

  it('composes the child click handler before the button click handler', () => {
    const callOrder: string[] = [];
    const childClick = vi.fn(() => {
      callOrder.push('child');
    });
    handleClick = vi.fn(() => {
      callOrder.push('button');
    });
    const child = createElement('div', { onClick: childClick });

    const merged = mergeAsChildProps(buildOptions(child));
    const onClick = merged.onClick as MouseEventHandler<HTMLElement>;
    onClick(createMouseEvent());

    expect(childClick).toHaveBeenCalledTimes(1);
    expect(handleClick).toHaveBeenCalledTimes(1);
    expect(callOrder).toEqual(['child', 'button']);
  });

  it('respects child preventDefault and skips the button click handler', () => {
    const event = createMouseEvent();
    const childClick = vi.fn((e: ReactMouseEvent<HTMLElement>) => e.preventDefault());
    const child = createElement('div', { onClick: childClick });

    const merged = mergeAsChildProps(buildOptions(child));
    (merged.onClick as MouseEventHandler<HTMLElement>)(event);

    expect(childClick).toHaveBeenCalledTimes(1);
    expect(handleClick).not.toHaveBeenCalled();
  });

  it('blocks both child and button click handlers when disabled or loading', () => {
    const event = createMouseEvent();
    const childClick = vi.fn();
    const child = createElement('a', { href: '/about', onClick: childClick });

    const merged = mergeAsChildProps(buildOptions(child, { isDisabled: true }));
    (merged.onClick as MouseEventHandler<HTMLElement>)(event);

    expect(event.preventDefault).toHaveBeenCalledTimes(1);
    expect(childClick).not.toHaveBeenCalled();
    expect(handleClick).not.toHaveBeenCalled();
  });

  it('calls the guarded click handler when enabled', () => {
    const child = createElement('div');

    const merged = mergeAsChildProps(buildOptions(child));
    (merged.onClick as MouseEventHandler<HTMLElement>)(createMouseEvent());

    expect(handleClick).toHaveBeenCalledTimes(1);
  });

  it('composes child and Button keydown handlers for an interactive child without synthetic activation', () => {
    const callOrder: string[] = [];
    const childKeyDown = vi.fn(() => {
      callOrder.push('child');
    });
    const buttonKeyDown = vi.fn(() => {
      callOrder.push('button');
    });
    const child = createElement('a', { href: '/about', onKeyDown: childKeyDown });

    const merged = mergeAsChildProps(buildOptions(child, { buttonKeyDown }));
    const onKeyDown = merged.onKeyDown as KeyboardEventHandler<HTMLElement>;
    onKeyDown({
      key: 'Enter',
      defaultPrevented: false,
      preventDefault: vi.fn(),
      currentTarget: { click: vi.fn() },
    } as unknown as Parameters<KeyboardEventHandler<HTMLElement>>[0]);

    expect(childKeyDown).toHaveBeenCalledTimes(1);
    expect(buttonKeyDown).toHaveBeenCalledTimes(1);
    expect(callOrder).toEqual(['child', 'button']);
    expect(handleKeyDown).not.toHaveBeenCalled();
  });

  it('merges extraProps after restProps so component-owned props win', () => {
    const child = createElement('div');

    const merged = mergeAsChildProps(
      buildOptions(child, {
        extraProps: { 'aria-label': 'from component' },
        restProps: { 'aria-label': 'from caller' },
      })
    );

    expect(merged['aria-label']).toBe('from component');
  });

  it('ignores a non-string data-testid from restProps', () => {
    const child = createElement('div');

    const merged = mergeAsChildProps(buildOptions(child, { restProps: { 'data-testid': 123 } }));

    expect(merged['data-testid']).toBe('button');
  });

  it('keeps component-owned state and handlers authoritative over restProps while data-testid stays overridable', () => {
    const child = createElement('div');
    const restClick = vi.fn();
    const restKeyDown = vi.fn();

    const merged = mergeAsChildProps(
      buildOptions(child, {
        restProps: {
          role: 'presentation',
          tabIndex: 7,
          'aria-disabled': false,
          'aria-busy': false,
          'data-state': 'fake',
          'data-testid': 'custom-test-id',
          onClick: restClick,
          onKeyDown: restKeyDown,
        },
      })
    );

    expect(merged.role).toBe('button');
    expect(merged.tabIndex).toBe(0);
    expect(merged['aria-disabled']).toBeUndefined();
    expect(merged['aria-busy']).toBeUndefined();
    expect(merged['data-state']).toBe('idle');
    expect(merged['data-testid']).toBe('custom-test-id');
    expect(merged.onClick).not.toBe(restClick);
    expect(merged.onKeyDown).not.toBe(restKeyDown);
  });

  it('drops a dangerous child href', () => {
    const child = createElement('a', { href: 'javascript:alert(1)' });

    const merged = mergeAsChildProps(buildOptions(child));

    expect(merged.href).toBeUndefined();
  });

  it('sanitizes a restProps href when no component or child href is present', () => {
    const child = createElement('a');

    const merged = mergeAsChildProps(
      buildOptions(child, { restProps: { href: 'javascript:alert(1)' } })
    );

    expect(merged.href).toBeUndefined();
  });

  it('prefers the component href over the child href and sanitizes it', () => {
    const child = createElement('a', { href: '/child' });

    const merged = mergeAsChildProps(buildOptions(child, { href: 'javascript:alert(1)' }));

    expect(merged.href).toBeUndefined();
  });

  it('sanitizes extraProps.href and never lets it bypass sanitizeHref', () => {
    const dangerous = mergeAsChildProps(
      buildOptions(createElement('a'), {
        extraProps: { href: 'javascript:alert(1)' },
      })
    );
    expect(dangerous.href).toBeUndefined();
    expect(dangerous.role).toBe('button');

    const safe = mergeAsChildProps(
      buildOptions(createElement('a'), {
        extraProps: { href: '/safe-extra' },
      })
    );
    expect(safe.href).toBe('/safe-extra');
    expect(safe.role).toBeUndefined();
  });

  it('keeps extraProps precedence for aria-label after href sanitization', () => {
    const merged = mergeAsChildProps(
      buildOptions(createElement('a'), {
        extraProps: { 'aria-label': 'component label', href: '/safe-extra' },
        restProps: { 'aria-label': 'caller label', href: 'javascript:alert(1)' },
      })
    );

    expect(merged['aria-label']).toBe('component label');
    expect(merged.href).toBe('/safe-extra');
  });

  it('keeps a safe child href when the component has none', () => {
    const child = createElement('a', { href: '/child' });

    const merged = mergeAsChildProps(buildOptions(child));

    expect(merged.href).toBe('/child');
  });

  it('composes the child keydown handler before the guard', () => {
    const callOrder: string[] = [];
    const childKeyDown = vi.fn(() => {
      callOrder.push('child');
    });
    handleKeyDown = vi.fn(() => {
      callOrder.push('guard');
    });
    const child = createElement('div', { onKeyDown: childKeyDown });

    const merged = mergeAsChildProps(buildOptions(child));
    const onKeyDown = merged.onKeyDown as KeyboardEventHandler<HTMLElement>;
    const event = {
      key: 'Enter',
      defaultPrevented: false,
      preventDefault: vi.fn(),
      currentTarget: { click: vi.fn() },
    };

    onKeyDown(event as unknown as Parameters<KeyboardEventHandler<HTMLElement>>[0]);

    expect(childKeyDown).toHaveBeenCalledTimes(1);
    expect(callOrder).toEqual(['child', 'guard']);
  });
});
