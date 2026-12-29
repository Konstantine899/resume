import { createRef, useState } from 'react';
import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { resolveCssModuleKey } from '@/shared/lib/utils';
import { COMBOBOX_CONSTANTS, Combobox } from '../index';
import type { ComboboxOption, ComboboxProps } from '../model/types';
import styles from './Combobox.module.scss';

vi.mock('@/shared/lib/i18n', () => ({
  useLanguage: () => ({
    t: (key: string, options?: { label?: string }) => {
      if (key === 'comboboxLabel') return 'Combobox';
      if (key === 'comboboxRemove') {
        return options?.label ? `Remove ${options.label}` : 'Remove';
      }
      if (key === 'comboboxNoOptions') return 'No options';
      return key;
    },
    language: 'en',
    setLanguage: vi.fn(),
    toggleLanguage: vi.fn(),
    isTransitioning: false,
  }),
}));

/** Fail loudly on missing CSS-module keys so class assertions can never be vacuous. */
const cls = (key: string): string => {
  const resolved = resolveCssModuleKey(styles, key);
  if (!resolved) {
    throw new Error(`Missing CSS-module class for key "${key}"`);
  }
  return resolved;
};

const DEFAULT_NAME = 'Combobox';

const REACT_OPTION: ComboboxOption = {
  value: 'react',
  label: 'React',
  description: 'UI library',
};

const OPTIONS: ComboboxOption[] = [REACT_OPTION, { value: 'vue', label: 'Vue' }];

const READONLY_OPTIONS = [
  { value: 'react', label: 'React', description: 'UI library' },
  { value: 'vue', label: 'Vue' },
] as const;

type ControlledProps = Partial<Omit<ComboboxProps, 'values' | 'options' | 'onChange'>> & {
  initialValues?: string[];
  options?: ComboboxOption[];
  onChange?: (values: string[]) => void;
};

function ControlledCombobox({
  initialValues = [],
  options = OPTIONS,
  onChange,
  ...props
}: ControlledProps) {
  const [values, setValues] = useState(initialValues);
  return (
    <Combobox
      {...props}
      values={values}
      options={options}
      onChange={(next) => {
        setValues(next);
        onChange?.(next);
      }}
    />
  );
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('Combobox', () => {
  it('renders an openable option list', () => {
    const onChange = vi.fn();
    render(
      <Combobox
        values={[]}
        options={[{ value: 'react', label: 'React', description: 'Library' }]}
        onChange={onChange}
        label="Technology"
        placeholder="Search technologies"
      />
    );
    fireEvent.click(screen.getByRole('combobox', { name: 'Technology' }));
    expect(screen.getByRole('option', { name: 'React' })).toBeInTheDocument();
  });

  it('filters options by query', () => {
    const onChange = vi.fn();
    render(<Combobox values={[]} options={OPTIONS} onChange={onChange} />);
    fireEvent.change(screen.getByRole('combobox', { name: DEFAULT_NAME }), {
      target: { value: 're' },
    });
    expect(screen.getByRole('option', { name: 'React' })).toBeInTheDocument();
    expect(screen.queryByRole('option', { name: 'Vue' })).not.toBeInTheDocument();
  });

  it('wires ARIA attributes and generated ids', () => {
    render(<Combobox values={[]} options={OPTIONS} onChange={vi.fn()} label="Technology" />);
    const input = screen.getByRole('combobox', { name: 'Technology' });
    expect(input.id).toMatch(/^combobox-input-/);
    expect(screen.getByText('Technology')).toHaveAttribute('for', input.id);
    expect(input).not.toHaveAttribute('aria-label');
    expect(input).toHaveAttribute('aria-expanded', 'false');
    expect(input).toHaveAttribute('aria-autocomplete', 'list');
    expect(input).not.toHaveAttribute('aria-controls');
    expect(input).not.toHaveAttribute('aria-activedescendant');

    fireEvent.click(input);
    const listbox = screen.getByRole('listbox', { name: 'Technology' });
    expect(input).toHaveAttribute('aria-expanded', 'true');
    expect(input).toHaveAttribute('aria-controls', listbox.id);
    expect(listbox.id).toBe(`${input.id}-listbox`);
    expect(listbox).toHaveAttribute('aria-multiselectable', 'true');

    const options = within(listbox).getAllByRole('option');
    expect(options[0]).toHaveAttribute('id', `${listbox.id}-o-0`);
    expect(options[0]).toHaveAttribute('aria-selected', 'false');
    expect(options[0]).toHaveAttribute('aria-labelledby', `${listbox.id}-o-0-l`);
    expect(options[0]).toHaveAttribute('aria-describedby', `${listbox.id}-o-0-d`);
    expect(options[0]).toHaveAccessibleName('React');
    expect(options[0]).toHaveAccessibleDescription('UI library');
    expect(options[1]).toHaveAttribute('id', `${listbox.id}-o-1`);
    expect(options[1]).not.toHaveAttribute('aria-describedby');

    fireEvent.keyDown(input, { key: 'ArrowDown' });
    expect(input).toHaveAttribute('aria-activedescendant', `${listbox.id}-o-0`);
    expect(options[0]).toHaveClass(cls('active'));
    expect(options[1]).not.toHaveClass(cls('active'));
    fireEvent.keyDown(input, { key: 'ArrowDown' });
    expect(input).toHaveAttribute('aria-activedescendant', `${listbox.id}-o-1`);
    expect(options[0]).not.toHaveClass(cls('active'));
    expect(options[1]).toHaveClass(cls('active'));
  });

  it('uses unique ids for multiple instances', () => {
    render(
      <>
        <Combobox values={[]} options={OPTIONS} onChange={vi.fn()} label="First" />
        <Combobox values={[]} options={OPTIONS} onChange={vi.fn()} label="Second" />
      </>
    );
    const firstInput = screen.getByRole('combobox', { name: 'First' });
    const secondInput = screen.getByRole('combobox', { name: 'Second' });
    expect(firstInput.id).not.toBe(secondInput.id);

    fireEvent.click(firstInput);
    fireEvent.click(secondInput);
    const firstListboxId = firstInput.getAttribute('aria-controls');
    const secondListboxId = secondInput.getAttribute('aria-controls');
    expect(firstListboxId).toBeTruthy();
    expect(secondListboxId).toBeTruthy();
    if (!firstListboxId || !secondListboxId) {
      throw new Error('Both comboboxes must expose aria-controls while open');
    }
    expect(document.getElementById(firstListboxId)).toBeInTheDocument();
    expect(document.getElementById(secondListboxId)).toBeInTheDocument();
    expect(
      document.getElementById(`${firstListboxId}${COMBOBOX_CONSTANTS.OPTION_ID_SUFFIX}0`)
    ).toBeInTheDocument();
    expect(
      document.getElementById(`${secondListboxId}${COMBOBOX_CONSTANTS.OPTION_ID_SUFFIX}0`)
    ).toBeInTheDocument();
  });

  it('clears the active descendant when options shrink while open', () => {
    const { rerender } = render(
      <Combobox values={[]} options={OPTIONS} onChange={vi.fn()} label="Tech" />
    );
    const input = screen.getByRole('combobox', { name: 'Tech' });
    fireEvent.click(input);
    fireEvent.keyDown(input, { key: 'ArrowDown' });
    fireEvent.keyDown(input, { key: 'ArrowDown' });
    expect(input).toHaveAttribute('aria-activedescendant', expect.stringMatching(/-o-1$/));

    rerender(<Combobox values={[]} options={[REACT_OPTION]} onChange={vi.fn()} label="Tech" />);
    expect(input).not.toHaveAttribute('aria-activedescendant');
    expect(screen.getAllByRole('option')).toHaveLength(1);
  });

  it('does not reactivate a stale option when options shrink and then grow again', () => {
    const { rerender } = render(
      <Combobox values={[]} options={OPTIONS} onChange={vi.fn()} label="Tech" />
    );
    const input = screen.getByRole('combobox', { name: 'Tech' });
    fireEvent.click(input);
    fireEvent.keyDown(input, { key: 'ArrowDown' });
    fireEvent.keyDown(input, { key: 'ArrowDown' });
    expect(input).toHaveAttribute('aria-activedescendant', expect.stringMatching(/-o-1$/));

    rerender(<Combobox values={[]} options={[REACT_OPTION]} onChange={vi.fn()} label="Tech" />);
    expect(input).not.toHaveAttribute('aria-activedescendant');

    rerender(<Combobox values={[]} options={OPTIONS} onChange={vi.fn()} label="Tech" />);
    expect(input).not.toHaveAttribute('aria-activedescendant');
    for (const option of screen.getAllByRole('option')) {
      expect(option).not.toHaveClass(cls('active'));
    }
  });

  it('keeps the active option when a parent rerenders with a cloned options array', () => {
    const { rerender } = render(
      <Combobox values={[]} options={OPTIONS} onChange={vi.fn()} label="Tech" />
    );
    const input = screen.getByRole('combobox', { name: 'Tech' });
    fireEvent.click(input);
    fireEvent.keyDown(input, { key: 'ArrowDown' });
    fireEvent.keyDown(input, { key: 'ArrowDown' });
    expect(input).toHaveAttribute('aria-activedescendant', expect.stringMatching(/-o-1$/));

    const clonedOptions = OPTIONS.map((option) => ({ ...option }));
    rerender(<Combobox values={[]} options={clonedOptions} onChange={vi.fn()} label="Tech" />);

    expect(input).toHaveAttribute('aria-activedescendant', expect.stringMatching(/-o-1$/));
    const options = screen.getAllByRole('option');
    expect(options[0]).not.toHaveClass(cls('active'));
    expect(options[1]).toHaveClass(cls('active'));
  });

  it('selects values, reflects selection, and toggles them off', () => {
    const onChange = vi.fn();
    render(<ControlledCombobox initialValues={[]} options={OPTIONS} onChange={onChange} />);
    const input = screen.getByRole('combobox', { name: DEFAULT_NAME });

    fireEvent.click(input);
    fireEvent.click(screen.getByRole('option', { name: 'React' }));
    expect(onChange).toHaveBeenLastCalledWith(['react']);
    expect(screen.getByRole('button', { name: 'Remove React' })).toBeInTheDocument();
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();

    fireEvent.click(input);
    const reactOption = screen.getByRole('option', { name: 'React' });
    expect(reactOption).toHaveAttribute('aria-selected', 'true');
    fireEvent.click(reactOption);
    expect(onChange).toHaveBeenLastCalledWith([]);
    expect(screen.queryByRole('button', { name: 'Remove React' })).not.toBeInTheDocument();
  });

  it('prevents mousedown default on options only and selects once on click', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Combobox values={[]} options={OPTIONS} onChange={onChange} label="Tech" />);
    const input = screen.getByRole('combobox', { name: 'Tech' });

    await user.click(input);
    const listbox = screen.getByRole('listbox');
    const option = screen.getByRole('option', { name: 'React' });
    const optionLabel = within(option).getByText('React');

    expect(fireEvent.mouseDown(listbox)).toBe(true);
    expect(onChange).not.toHaveBeenCalled();
    expect(screen.getByRole('listbox')).toBeInTheDocument();

    expect(fireEvent.mouseDown(option)).toBe(false);
    expect(fireEvent.mouseDown(optionLabel)).toBe(false);
    expect(onChange).not.toHaveBeenCalled();
    expect(screen.getByRole('listbox')).toBeInTheDocument();

    await user.click(option);
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith(['react']);
    expect(input).toHaveFocus();
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
  });

  it('keyboard navigates and selects an option', () => {
    const onChange = vi.fn();
    render(<ControlledCombobox initialValues={[]} options={OPTIONS} onChange={onChange} />);
    const input = screen.getByRole('combobox', { name: DEFAULT_NAME });
    fireEvent.click(input);
    fireEvent.keyDown(input, { key: 'ArrowDown' });
    fireEvent.keyDown(input, { key: 'ArrowDown' });
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(onChange).toHaveBeenCalledWith(['vue']);
    expect(screen.getByRole('button', { name: 'Remove Vue' })).toBeInTheDocument();
  });

  it('wraps arrow navigation in both directions', () => {
    render(<Combobox values={[]} options={OPTIONS} onChange={vi.fn()} label="Tech" />);
    const input = screen.getByRole('combobox', { name: 'Tech' });
    fireEvent.click(input);

    fireEvent.keyDown(input, { key: 'ArrowUp' });
    expect(input).toHaveAttribute('aria-activedescendant', expect.stringMatching(/-o-1$/));

    fireEvent.keyDown(input, { key: 'ArrowDown' });
    expect(input).toHaveAttribute('aria-activedescendant', expect.stringMatching(/-o-0$/));

    fireEvent.keyDown(input, { key: 'ArrowUp' });
    expect(input).toHaveAttribute('aria-activedescendant', expect.stringMatching(/-o-1$/));
  });

  it('only prevents Enter when an active option can be selected', () => {
    const onChange = vi.fn();
    render(<Combobox values={[]} options={OPTIONS} onChange={onChange} />);
    const input = screen.getByRole('combobox', { name: DEFAULT_NAME });

    expect(fireEvent.keyDown(input, { key: 'Enter' })).toBe(true);
    fireEvent.click(input);
    expect(fireEvent.keyDown(input, { key: 'Enter' })).toBe(true);
    expect(onChange).not.toHaveBeenCalled();

    fireEvent.keyDown(input, { key: 'ArrowDown' });
    expect(fireEvent.keyDown(input, { key: 'Enter' })).toBe(false);
    expect(onChange).toHaveBeenCalledWith(['react']);
  });

  it('closes and stops Escape when open, but lets Escape propagate when closed', () => {
    const parentKeyDown = vi.fn();
    render(
      <div onKeyDown={parentKeyDown}>
        <Combobox values={[]} options={OPTIONS} onChange={vi.fn()} />
      </div>
    );
    const input = screen.getByRole('combobox', { name: DEFAULT_NAME });
    fireEvent.click(input);
    fireEvent.change(input, { target: { value: 're' } });
    expect(screen.getByRole('listbox')).toBeInTheDocument();

    fireEvent.keyDown(input, { key: 'ArrowDown' });
    expect(input).toHaveAttribute('aria-activedescendant', expect.stringMatching(/-o-0$/));
    parentKeyDown.mockClear();

    expect(fireEvent.keyDown(input, { key: 'Escape' })).toBe(false);
    expect(parentKeyDown).not.toHaveBeenCalled();
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    expect(input).toHaveAttribute('aria-expanded', 'false');
    expect(input).not.toHaveAttribute('aria-controls');
    expect(input).not.toHaveAttribute('aria-activedescendant');
    expect(input).toHaveValue('');

    expect(fireEvent.keyDown(input, { key: 'Escape' })).toBe(true);
    expect(parentKeyDown).toHaveBeenCalledTimes(1);
  });

  it('removes the last selected value on Backspace when the query is empty', () => {
    const onChange = vi.fn();
    render(<Combobox values={['vue']} options={OPTIONS} onChange={onChange} />);
    const input = screen.getByRole('combobox', { name: DEFAULT_NAME });
    fireEvent.keyDown(input, { key: 'Backspace' });
    expect(onChange).toHaveBeenCalledWith([]);
  });

  it('removes a selected chip', () => {
    const onChange = vi.fn();
    render(
      <Combobox
        values={['react']}
        options={[{ value: 'react', label: 'React' }]}
        onChange={onChange}
      />
    );
    expect(screen.getByText('React')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Remove React' }));
    expect(onChange).toHaveBeenCalledWith([]);
  });

  it('blocks interaction and hides the panel when disabled', () => {
    const onChange = vi.fn();
    render(<Combobox values={['react']} options={OPTIONS} onChange={onChange} disabled />);
    const input = screen.getByRole('combobox', { name: DEFAULT_NAME });
    expect(input).toBeDisabled();
    const remove = screen.getByRole('button', { name: 'Remove React' });
    expect(remove).toBeDisabled();

    fireEvent.change(input, { target: { value: 'vu' } });
    fireEvent.click(input);
    fireEvent.focus(input);
    fireEvent.keyDown(input, { key: 'ArrowDown' });
    fireEvent.keyDown(input, { key: 'Backspace' });
    fireEvent.click(remove);
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    expect(onChange).not.toHaveBeenCalled();
  });

  it('hides an open panel when disabled becomes true', () => {
    const onChange = vi.fn();
    const { rerender } = render(
      <Combobox values={[]} options={OPTIONS} onChange={onChange} label="Tech" />
    );
    const input = screen.getByRole('combobox', { name: 'Tech' });
    fireEvent.click(input);
    expect(screen.getByRole('listbox')).toBeInTheDocument();

    rerender(<Combobox values={[]} options={OPTIONS} onChange={onChange} label="Tech" disabled />);
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: 'Tech' })).toBeDisabled();
  });

  it('drops aria-controls and aria-activedescendant while disabled with an active option', () => {
    const onChange = vi.fn();
    const { rerender } = render(
      <Combobox values={[]} options={OPTIONS} onChange={onChange} label="Tech" />
    );
    const input = screen.getByRole('combobox', { name: 'Tech' });
    fireEvent.click(input);
    fireEvent.keyDown(input, { key: 'ArrowDown' });
    expect(input).toHaveAttribute('aria-activedescendant', expect.stringMatching(/-o-0$/));

    rerender(<Combobox values={[]} options={OPTIONS} onChange={onChange} label="Tech" disabled />);
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    expect(input).not.toHaveAttribute('aria-controls');
    expect(input).not.toHaveAttribute('aria-activedescendant');
  });

  it('clears the query when disabled becomes true', () => {
    const onChange = vi.fn();
    const { rerender } = render(
      <Combobox values={[]} options={OPTIONS} onChange={onChange} label="Tech" />
    );
    const input = screen.getByRole('combobox', { name: 'Tech' });
    fireEvent.change(input, { target: { value: 're' } });
    expect(input).toHaveValue('re');

    rerender(<Combobox values={[]} options={OPTIONS} onChange={onChange} label="Tech" disabled />);
    expect(screen.getByRole('combobox', { name: 'Tech' })).toHaveValue('');
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();

    rerender(<Combobox values={[]} options={OPTIONS} onChange={onChange} label="Tech" />);
    expect(screen.getByRole('combobox', { name: 'Tech' })).toHaveValue('');
    expect(screen.getByRole('combobox', { name: 'Tech' })).toHaveAttribute(
      'aria-expanded',
      'false'
    );
  });

  it('closes synchronously on blur to an outside target and clears query', () => {
    render(
      <>
        <Combobox values={[]} options={OPTIONS} onChange={vi.fn()} label="Tech" />
        <button type="button">outside</button>
      </>
    );
    const input = screen.getByRole('combobox', { name: 'Tech' });
    fireEvent.click(input);
    fireEvent.change(input, { target: { value: 're' } });
    expect(screen.getByRole('listbox')).toBeInTheDocument();

    fireEvent.blur(input, { relatedTarget: screen.getByRole('button', { name: 'outside' }) });
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    expect(input).toHaveAttribute('aria-expanded', 'false');
    expect(input).toHaveValue('');

    fireEvent.click(input);
    expect(screen.getByRole('listbox')).toBeInTheDocument();
    fireEvent.blur(input);
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
  });

  it('keeps the panel open when blur moves focus inside the panel', () => {
    render(<Combobox values={[]} options={OPTIONS} onChange={vi.fn()} label="Tech" />);
    const input = screen.getByRole('combobox', { name: 'Tech' });
    fireEvent.click(input);
    fireEvent.change(input, { target: { value: 're' } });
    const option = screen.getByRole('option', { name: 'React' });

    fireEvent.blur(input, { relatedTarget: option });

    expect(screen.getByRole('listbox')).toBeInTheDocument();
    expect(input).toHaveAttribute('aria-expanded', 'true');
    expect(input).toHaveValue('re');
  });

  it('ignores blur while a pointer is down inside the panel until pointerup', async () => {
    const onChange = vi.fn();
    render(<Combobox values={[]} options={OPTIONS} onChange={onChange} label="Tech" />);
    const input = screen.getByRole('combobox', { name: 'Tech' });
    fireEvent.focus(input);
    const option = screen.getByRole('option', { name: 'React' });

    fireEvent.pointerDown(option);
    fireEvent.blur(input);
    expect(screen.getByRole('listbox')).toBeInTheDocument();
    expect(input).toHaveAttribute('aria-expanded', 'true');

    fireEvent.pointerUp(document);
    await new Promise((resolve) => setTimeout(resolve, 0));
    fireEvent.blur(input);
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    expect(input).toHaveAttribute('aria-expanded', 'false');

    fireEvent.focus(input);
    const reopenedOption = screen.getByRole('option', { name: 'React' });
    fireEvent.pointerDown(reopenedOption);
    fireEvent.pointerUp(document);
    fireEvent.click(reopenedOption);
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith(['react']);
    expect(input).toHaveFocus();
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
  });

  it('keeps the panel open when blur happens after pointerup but before option click', () => {
    const onChange = vi.fn();
    render(<Combobox values={[]} options={OPTIONS} onChange={onChange} label="Tech" />);
    const input = screen.getByRole('combobox', { name: 'Tech' });
    fireEvent.focus(input);
    const option = screen.getByRole('option', { name: 'React' });

    fireEvent.pointerDown(option);
    fireEvent.pointerUp(option);
    fireEvent.blur(input);
    expect(screen.getByRole('listbox')).toBeInTheDocument();
    expect(input).toHaveAttribute('aria-expanded', 'true');

    fireEvent.click(screen.getByRole('option', { name: 'React' }));
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith(['react']);
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
  });

  it('resets the pointer flag on pointercancel so the next blur closes the panel', () => {
    render(<Combobox values={[]} options={OPTIONS} onChange={vi.fn()} label="Tech" />);
    const input = screen.getByRole('combobox', { name: 'Tech' });
    fireEvent.focus(input);
    const option = screen.getByRole('option', { name: 'React' });

    fireEvent.pointerDown(option);
    fireEvent.pointerCancel(option);
    expect(input).toHaveFocus();
    fireEvent.blur(input);

    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    expect(input).toHaveAttribute('aria-expanded', 'false');
  });

  it('keeps the listbox open during a scrollbar/padding drag and restores input focus on pointerup', async () => {
    const onChange = vi.fn();
    render(<Combobox values={[]} options={OPTIONS} onChange={onChange} label="Tech" />);
    const input = screen.getByRole('combobox', { name: 'Tech' });
    fireEvent.change(input, { target: { value: 're' } });
    const listbox = screen.getByRole('listbox');
    expect(input).toHaveValue('re');

    fireEvent.pointerDown(listbox);
    fireEvent.blur(input);
    expect(screen.getByRole('listbox')).toBeInTheDocument();
    expect(input).toHaveAttribute('aria-expanded', 'true');
    expect(input).toHaveValue('re');

    fireEvent.pointerUp(document);
    expect(input).toHaveFocus();
    expect(screen.getByRole('listbox')).toBeInTheDocument();

    await new Promise((resolve) => setTimeout(resolve, 0));
    fireEvent.blur(input);
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    expect(input).toHaveAttribute('aria-expanded', 'false');
    expect(input).toHaveValue('');
    expect(onChange).not.toHaveBeenCalled();
  });

  it('removes document pointer listeners after closing and unmounting', () => {
    const addSpy = vi.spyOn(document, 'addEventListener');
    const removeSpy = vi.spyOn(document, 'removeEventListener');
    const { unmount } = render(
      <Combobox values={[]} options={OPTIONS} onChange={vi.fn()} label="Tech" />
    );
    const input = screen.getByRole('combobox', { name: 'Tech' });
    const trackedEvents = new Set(['pointerdown', 'pointerup', 'pointercancel']);
    const trackedCalls = () =>
      addSpy.mock.calls.filter(([type, , options]) => trackedEvents.has(type) && options === true);

    fireEvent.click(input);
    expect(screen.getByRole('listbox')).toBeInTheDocument();
    const openedCalls = trackedCalls();
    expect(openedCalls).toHaveLength(3);

    fireEvent.keyDown(input, { key: 'Escape' });
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    for (const [type, listener, options] of openedCalls) {
      expect(removeSpy).toHaveBeenCalledWith(type, listener, options);
    }

    fireEvent.click(input);
    unmount();
    for (const [type, listener, options] of trackedCalls()) {
      expect(removeSpy).toHaveBeenCalledWith(type, listener, options);
    }
  });

  it('keeps the panel open when blur moves focus into the empty-status panel', () => {
    render(<Combobox values={[]} options={OPTIONS} onChange={vi.fn()} label="Tech" />);
    const input = screen.getByRole('combobox', { name: 'Tech' });
    fireEvent.click(input);
    fireEvent.change(input, { target: { value: 'zzz' } });
    const status = screen.getByRole('status');
    expect(status).toHaveTextContent('No options');

    fireEvent.blur(input, { relatedTarget: status });

    expect(screen.getByRole('status')).toHaveTextContent('No options');
    expect(input).toHaveAttribute('aria-expanded', 'true');
    expect(input).toHaveValue('zzz');
  });

  it('closes on outside pointerdown but not on pointerdown inside the panel', () => {
    render(
      <>
        <Combobox values={[]} options={OPTIONS} onChange={vi.fn()} label="Tech" />
        <button type="button">outside</button>
      </>
    );
    const input = screen.getByRole('combobox', { name: 'Tech' });
    fireEvent.click(input);
    fireEvent.change(input, { target: { value: 're' } });
    const option = screen.getByRole('option', { name: 'React' });

    fireEvent.pointerDown(option);
    expect(screen.getByRole('listbox')).toBeInTheDocument();
    expect(input).toHaveAttribute('aria-expanded', 'true');
    expect(input).toHaveValue('re');

    fireEvent.pointerDown(screen.getByRole('button', { name: 'outside' }));
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    expect(input).toHaveAttribute('aria-expanded', 'false');
    expect(input).toHaveValue('');
  });

  it('moves the active option to the edge only while the listbox is displayed', () => {
    const onChange = vi.fn();
    render(<Combobox values={[]} options={OPTIONS} onChange={onChange} label="Tech" />);
    const input = screen.getByRole('combobox', { name: 'Tech' });

    // Closed panel: Home/End keep native caret behavior and do not open it.
    expect(fireEvent.keyDown(input, { key: 'Home' })).toBe(true);
    expect(fireEvent.keyDown(input, { key: 'End' })).toBe(true);
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    expect(input).toHaveAttribute('aria-expanded', 'false');
    expect(input).not.toHaveAttribute('aria-activedescendant');
    expect(onChange).not.toHaveBeenCalled();

    // Open panel with options: End activates last, Home activates first.
    fireEvent.click(input);
    expect(input).toHaveAttribute('aria-expanded', 'true');
    expect(fireEvent.keyDown(input, { key: 'End' })).toBe(false);
    expect(screen.getByRole('option', { name: 'Vue' })).toHaveClass(cls('active'));

    expect(fireEvent.keyDown(input, { key: 'Home' })).toBe(false);
    expect(screen.getByRole('option', { name: 'React' })).toHaveClass(cls('active'));
    expect(onChange).not.toHaveBeenCalled();

    // Closed via Escape: Home/End neither reopen nor activate.
    fireEvent.keyDown(input, { key: 'Escape' });
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    expect(fireEvent.keyDown(input, { key: 'Home' })).toBe(true);
    expect(fireEvent.keyDown(input, { key: 'End' })).toBe(true);
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    expect(input).toHaveAttribute('aria-expanded', 'false');
    expect(input).not.toHaveAttribute('aria-activedescendant');
    expect(onChange).not.toHaveBeenCalled();

    // Open panel with zero matches: keys are not prevented, status stays.
    fireEvent.change(input, { target: { value: 'zzz' } });
    expect(screen.queryByRole('option')).not.toBeInTheDocument();
    expect(fireEvent.keyDown(input, { key: 'Home' })).toBe(true);
    expect(fireEvent.keyDown(input, { key: 'End' })).toBe(true);
    expect(fireEvent.keyDown(input, { key: 'ArrowDown' })).toBe(true);
    expect(fireEvent.keyDown(input, { key: 'ArrowUp' })).toBe(true);
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('No options');
  });

  it('ignores keys while an IME composition is active', () => {
    const onChange = vi.fn();
    render(<Combobox values={[]} options={OPTIONS} onChange={onChange} label="Tech" />);
    const input = screen.getByRole('combobox', { name: 'Tech' });

    expect(fireEvent.keyDown(input, { key: 'ArrowDown', keyCode: 229 })).toBe(true);
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    expect(input).not.toHaveAttribute('aria-activedescendant');

    const composingEvent = new KeyboardEvent('keydown', {
      key: 'ArrowDown',
      bubbles: true,
      cancelable: true,
      isComposing: true,
    });
    fireEvent(input, composingEvent);
    expect(composingEvent.defaultPrevented).toBe(false);
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();

    fireEvent.keyDown(input, { key: 'ArrowDown' });
    expect(input).toHaveAttribute('aria-activedescendant', expect.stringMatching(/-o-0$/));

    expect(fireEvent.keyDown(input, { key: 'Enter', keyCode: 229 })).toBe(true);
    expect(onChange).not.toHaveBeenCalled();
    expect(screen.getByRole('listbox')).toBeInTheDocument();

    expect(fireEvent.keyDown(input, { key: 'Escape', keyCode: 229 })).toBe(true);
    expect(screen.getByRole('listbox')).toBeInTheDocument();
  });

  it('closes synchronously on Tab without preventing default', () => {
    render(<Combobox values={[]} options={OPTIONS} onChange={vi.fn()} label="Tech" />);
    const input = screen.getByRole('combobox', { name: 'Tech' });
    fireEvent.click(input);
    fireEvent.change(input, { target: { value: 're' } });
    expect(screen.getByRole('listbox')).toBeInTheDocument();

    const tabEvent = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true });
    fireEvent(input, tabEvent);

    expect(tabEvent.defaultPrevented).toBe(false);
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    expect(input).toHaveAttribute('aria-expanded', 'false');
    expect(input).toHaveValue('');
  });

  it('selects on touch tap sequence without preventing pointerdown default', () => {
    const onChange = vi.fn();
    render(<Combobox values={[]} options={OPTIONS} onChange={onChange} label="Tech" />);
    const input = screen.getByRole('combobox', { name: 'Tech' });
    fireEvent.focus(input);
    const option = screen.getByRole('option', { name: 'React' });

    expect(fireEvent.pointerDown(option)).toBe(true);
    expect(fireEvent.pointerUp(option)).toBe(true);
    fireEvent.click(option);

    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith(['react']);
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
  });

  it('keeps a persistent status region and shows the empty message on no matches', () => {
    render(<Combobox values={[]} options={OPTIONS} onChange={vi.fn()} label="Tech" />);
    const input = screen.getByRole('combobox', { name: 'Tech' });

    let status = screen.getByRole('status');
    expect(status).toHaveAttribute('aria-live', 'polite');
    expect(status).toBeEmptyDOMElement();
    expect(status).toHaveClass(cls('srOnly'));

    fireEvent.click(input);
    expect(screen.getByRole('listbox')).toBeInTheDocument();
    status = screen.getByRole('status');
    expect(status).toBeEmptyDOMElement();
    expect(status).toHaveClass(cls('srOnly'));

    fireEvent.change(input, { target: { value: 'zzz' } });
    status = screen.getByRole('status');
    expect(status).toHaveTextContent('No options');
    expect(status).toHaveClass(cls('panel'));
    expect(status).toHaveClass(cls('empty'));
    expect(status).not.toHaveClass(cls('srOnly'));
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
  });

  it('keeps the empty status panel open across interaction and closes on blur', () => {
    try {
      vi.useFakeTimers();
      const onChange = vi.fn();
      render(<Combobox values={[]} options={[]} onChange={onChange} label="Tech" />);
      const input = screen.getByRole('combobox', { name: 'Tech' });
      fireEvent.click(input);

      expect(input).toHaveAttribute('aria-expanded', 'true');
      expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
      expect(input).not.toHaveAttribute('aria-controls');
      let status = screen.getByRole('status');
      expect(status).toHaveClass(cls('panel'));
      expect(status).toHaveClass(cls('empty'));
      expect(status).not.toHaveClass(cls('srOnly'));
      expect(status).toHaveTextContent('No options');

      expect(fireEvent.mouseDown(status)).toBe(true);
      expect(fireEvent.click(status)).toBe(true);
      expect(screen.getByRole('status')).toHaveTextContent('No options');
      expect(input).toHaveAttribute('aria-expanded', 'true');
      expect(onChange).not.toHaveBeenCalled();

      fireEvent.pointerDown(status);
      fireEvent.blur(input);
      expect(input).toHaveAttribute('aria-expanded', 'true');
      expect(screen.getByRole('status')).toHaveTextContent('No options');

      fireEvent.pointerUp(document);
      expect(input).toHaveFocus();
      vi.advanceTimersByTime(0);
      fireEvent.blur(input);
      expect(input).toHaveAttribute('aria-expanded', 'false');
      status = screen.getByRole('status');
      expect(status).toHaveClass(cls('srOnly'));
      expect(status).toBeEmptyDOMElement();
    } finally {
      vi.useRealTimers();
    }
  });

  it('focuses the input without reopening the panel when a chip is removed', () => {
    const onChange = vi.fn();
    render(<ControlledCombobox initialValues={['react']} options={OPTIONS} onChange={onChange} />);
    const input = screen.getByRole('combobox', { name: DEFAULT_NAME });
    fireEvent.click(input);
    fireEvent.change(input, { target: { value: 're' } });
    expect(screen.getByRole('listbox')).toBeInTheDocument();

    const remove = screen.getByRole('button', { name: 'Remove React' });
    fireEvent.blur(input, { relatedTarget: remove });
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();

    fireEvent.click(remove);
    expect(onChange).toHaveBeenCalledWith([]);
    expect(input).toHaveFocus();
    expect(input).toHaveValue('');
    expect(input).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Remove React' })).not.toBeInTheDocument();
  });

  it('returns focus to the input after selection without reopening the panel', () => {
    const onChange = vi.fn();
    render(<Combobox values={[]} options={OPTIONS} onChange={onChange} />);
    const input = screen.getByRole('combobox', { name: DEFAULT_NAME });
    fireEvent.click(input);
    fireEvent.click(screen.getByRole('option', { name: 'React' }));

    expect(onChange).toHaveBeenCalledWith(['react']);
    expect(input).toHaveFocus();
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    expect(input).toHaveAttribute('aria-expanded', 'false');
    expect(input).not.toHaveAttribute('aria-controls');
  });

  it('provides accessible-name fallbacks when no visible label is given', () => {
    const first = render(
      <Combobox
        values={[]}
        options={OPTIONS}
        onChange={vi.fn()}
        placeholder="Search technologies"
      />
    );
    const input = screen.getByRole('combobox', { name: 'Search technologies' });
    expect(input).toHaveAccessibleName('Search technologies');
    fireEvent.click(input);
    expect(screen.getByRole('listbox', { name: 'Search technologies' })).toBeInTheDocument();
    first.unmount();

    const second = render(
      <Combobox
        values={[]}
        options={OPTIONS}
        onChange={vi.fn()}
        ariaLabel="Technology picker"
        placeholder="Search"
      />
    );
    const labelled = screen.getByRole('combobox', { name: 'Technology picker' });
    expect(labelled).toHaveAccessibleName('Technology picker');
    fireEvent.click(labelled);
    expect(screen.getByRole('listbox', { name: 'Technology picker' })).toBeInTheDocument();
    second.unmount();

    render(<Combobox values={[]} options={OPTIONS} onChange={vi.fn()} />);
    const anonymous = screen.getByRole('combobox', { name: DEFAULT_NAME });
    expect(anonymous).toHaveAccessibleName(DEFAULT_NAME);
    fireEvent.click(anonymous);
    expect(screen.getByRole('listbox', { name: DEFAULT_NAME })).toBeInTheDocument();
  });

  it('renders a status message instead of a fake option when nothing matches', () => {
    render(<Combobox values={[]} options={OPTIONS} onChange={vi.fn()} />);
    const input = screen.getByRole('combobox', { name: DEFAULT_NAME });
    fireEvent.change(input, { target: { value: 'zzz' } });

    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    expect(screen.queryByRole('option')).not.toBeInTheDocument();
    expect(input).not.toHaveAttribute('aria-controls');
    const status = screen.getByRole('status');
    expect(status).toHaveTextContent('No options');
    expect(status).toHaveAttribute('aria-live', 'polite');
  });

  it('filters case-insensitively and trimmed by label and value, ignoring description', () => {
    const options: ComboboxOption[] = [
      { value: 'js', label: 'JavaScript', description: 'Language' },
      { value: 'ts', label: 'TypeScript', description: 'Typed superset' },
    ];
    render(<Combobox values={[]} options={options} onChange={vi.fn()} label="Tech" />);
    const input = screen.getByRole('combobox', { name: 'Tech' });
    fireEvent.click(input);

    fireEvent.change(input, { target: { value: 'JAVASCRIPT' } });
    expect(screen.getByRole('option', { name: 'JavaScript' })).toBeInTheDocument();
    expect(screen.queryByRole('option', { name: 'TypeScript' })).not.toBeInTheDocument();

    fireEvent.change(input, { target: { value: '  js  ' } });
    expect(screen.getByRole('option', { name: 'JavaScript' })).toBeInTheDocument();
    expect(screen.queryByRole('option', { name: 'TypeScript' })).not.toBeInTheDocument();

    fireEvent.change(input, { target: { value: 'Language' } });
    expect(screen.queryByRole('option')).not.toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('No options');

    fireEvent.change(input, { target: { value: '   ' } });
    expect(screen.getAllByRole('option')).toHaveLength(2);
    expect(screen.getByRole('status')).toBeEmptyDOMElement();
    expect(screen.getByRole('status')).toHaveClass(cls('srOnly'));
  });

  it('renders iconUrl as a decorative image and keeps the label accessible name', () => {
    render(
      <Combobox
        values={[]}
        options={[{ value: 'react', label: 'React', iconUrl: 'https://example.com/react.svg' }]}
        onChange={vi.fn()}
        label="Tech"
      />
    );
    const input = screen.getByRole('combobox', { name: 'Tech' });
    fireEvent.click(input);
    const option = screen.getByRole('option', { name: 'React' });
    const icon = option.querySelector('img');
    if (!(icon instanceof HTMLImageElement)) {
      throw new Error('Option icon image was not found');
    }
    expect(icon).toHaveAttribute('alt', '');
    expect(icon).toHaveAttribute('src', 'https://example.com/react.svg');
    expect(icon).toHaveClass(cls('optionIcon'));
    expect(option).toHaveAccessibleName('React');
  });

  it('uses emptyText for the empty state', () => {
    render(
      <Combobox values={[]} options={OPTIONS} onChange={vi.fn()} emptyText="Nothing matches" />
    );
    fireEvent.change(screen.getByRole('combobox', { name: DEFAULT_NAME }), {
      target: { value: 'zzz' },
    });
    expect(screen.getByRole('status')).toHaveTextContent('Nothing matches');
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    expect(screen.queryByRole('option')).not.toBeInTheDocument();
  });

  it('applies a custom className without dropping the root styles', () => {
    const { container } = render(
      <Combobox values={[]} options={OPTIONS} onChange={vi.fn()} className="custom-combobox" />
    );
    const root = container.firstElementChild;
    if (!(root instanceof HTMLElement)) {
      throw new Error('Combobox root element was not found');
    }
    expect(root).toHaveClass(cls('root'));
    expect(root).toHaveClass('custom-combobox');
  });

  it('scrolls the active option into view as keyboard navigation moves', () => {
    render(<Combobox values={[]} options={OPTIONS} onChange={vi.fn()} />);
    const input = screen.getByRole('combobox', { name: DEFAULT_NAME });
    fireEvent.click(input);
    const reactOption = screen.getByRole('option', { name: 'React' });
    const scrollSpy = vi.spyOn(reactOption, 'scrollIntoView');

    fireEvent.keyDown(input, { key: 'ArrowDown' });
    expect(scrollSpy).toHaveBeenCalledWith({ block: 'nearest' });
  });

  it('ignores an unhandled key without side effects', () => {
    const onChange = vi.fn();
    render(<Combobox values={[]} options={OPTIONS} onChange={onChange} />);
    const input = screen.getByRole('combobox', { name: DEFAULT_NAME });
    fireEvent.click(input);
    fireEvent.keyDown(input, { key: 'ArrowDown' });
    const activeDescendant = input.getAttribute('aria-activedescendant');
    expect(activeDescendant).toBeTruthy();

    fireEvent.keyDown(input, { key: 'x' });
    expect(onChange).not.toHaveBeenCalled();
    expect(input).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('listbox')).toBeInTheDocument();
    expect(input).toHaveAttribute('aria-activedescendant', activeDescendant);
  });

  it('prefers label over ariaLabel for the accessible name', () => {
    render(
      <Combobox
        values={[]}
        options={OPTIONS}
        onChange={vi.fn()}
        label="Visible label"
        ariaLabel="Aria label"
      />
    );
    const input = screen.getByRole('combobox', { name: 'Visible label' });
    expect(input).toHaveAccessibleName('Visible label');
    expect(input).not.toHaveAttribute('aria-label');
  });

  it('forwards an object ref to the input element', () => {
    const ref = createRef<HTMLInputElement>();
    render(<Combobox ref={ref} values={[]} options={OPTIONS} onChange={vi.fn()} label="Tech" />);
    const input = screen.getByRole('combobox', { name: 'Tech' });
    expect(ref.current).toBe(input);
  });

  it('forwards a callback ref to the input element', () => {
    const ref = vi.fn();
    render(<Combobox ref={ref} values={[]} options={OPTIONS} onChange={vi.fn()} label="Tech" />);
    const input = screen.getByRole('combobox', { name: 'Tech' });
    expect(ref).toHaveBeenLastCalledWith(input);
  });

  it('forwards native input props and derives ids from a custom id', () => {
    render(
      <Combobox
        id="tech-picker"
        name="technologies"
        autoComplete="off"
        data-testid="tech-input"
        values={[]}
        options={OPTIONS}
        onChange={vi.fn()}
        label="Technology"
      />
    );
    const input = screen.getByTestId('tech-input');
    expect(input).toHaveAttribute('id', 'tech-picker');
    expect(input).toHaveAttribute('name', 'technologies');
    expect(input).toHaveAttribute('autocomplete', 'off');
    expect(screen.getByText('Technology')).toHaveAttribute('for', 'tech-picker');
    expect(input).toHaveAttribute('role', 'combobox');
    expect(input).toHaveAttribute('aria-expanded', 'false');
    expect(input).toHaveAttribute('aria-autocomplete', 'list');

    fireEvent.click(input);
    const listbox = screen.getByRole('listbox', { name: 'Technology' });
    expect(listbox).toHaveAttribute('id', 'tech-picker-listbox');
    expect(input).toHaveAttribute('aria-controls', 'tech-picker-listbox');
    const options = within(listbox).getAllByRole('option');
    expect(options[0]).toHaveAttribute('id', 'tech-picker-listbox-o-0');
    expect(options[1]).toHaveAttribute('id', 'tech-picker-listbox-o-1');

    fireEvent.keyDown(input, { key: 'ArrowDown' });
    expect(input).toHaveAttribute('aria-activedescendant', 'tech-picker-listbox-o-0');
  });

  it('exposes displayName "Combobox"', () => {
    expect(Combobox.displayName).toBe('Combobox');
  });

  it('renders error text with role alert, aria-invalid and aria-describedby', () => {
    render(
      <Combobox
        id="tech"
        values={[]}
        options={OPTIONS}
        onChange={vi.fn()}
        label="Technology"
        error="Technology is required"
      />
    );
    const input = screen.getByRole('combobox', { name: 'Technology' });
    const alert = screen.getByRole('alert');
    expect(alert).toHaveTextContent('Technology is required');
    expect(alert).toHaveAttribute('id', 'tech-error');
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(input).toHaveAttribute('aria-describedby', 'tech-error');
  });

  it('keeps aria-invalid false and no describedby without error or helperText', () => {
    render(<Combobox values={[]} options={OPTIONS} onChange={vi.fn()} label="Technology" />);
    const input = screen.getByRole('combobox', { name: 'Technology' });
    expect(input).toHaveAttribute('aria-invalid', 'false');
    expect(input).not.toHaveAttribute('aria-describedby');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('renders helperText and references it from aria-describedby', () => {
    render(
      <Combobox
        id="tech"
        values={[]}
        options={OPTIONS}
        onChange={vi.fn()}
        label="Technology"
        helperText="Pick at least one technology"
      />
    );
    const input = screen.getByRole('combobox', { name: 'Technology' });
    const helper = screen.getByText('Pick at least one technology');
    expect(helper).toHaveAttribute('id', 'tech-helper');
    expect(input).toHaveAttribute('aria-describedby', 'tech-helper');
    expect(input).toHaveAttribute('aria-invalid', 'false');
  });

  it('gives error precedence over helperText, matching Input semantics', () => {
    render(
      <Combobox
        id="tech"
        values={[]}
        options={OPTIONS}
        onChange={vi.fn()}
        label="Technology"
        error="Technology is required"
        helperText="Pick at least one technology"
      />
    );
    const input = screen.getByRole('combobox', { name: 'Technology' });
    expect(screen.getByRole('alert')).toHaveTextContent('Technology is required');
    expect(screen.queryByText('Pick at least one technology')).not.toBeInTheDocument();
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(input).toHaveAttribute('aria-describedby', 'tech-error');
  });

  it('marks required selection with aria-required and label indicator but no native required', () => {
    render(
      <>
        <Combobox
          id="plain-tech"
          values={[]}
          options={OPTIONS}
          onChange={vi.fn()}
          label="Plain technology"
        />
        <Combobox
          id="required-tech"
          values={[]}
          options={OPTIONS}
          onChange={vi.fn()}
          label="Required technology"
          required
        />
      </>
    );
    const plainInput = screen.getByRole('combobox', { name: 'Plain technology' });
    const requiredInput = screen.getByRole('combobox', { name: 'Required technology' });
    expect(plainInput).not.toBeRequired();
    expect(plainInput).not.toHaveAttribute('required');
    expect(plainInput).not.toHaveAttribute('aria-required');
    expect(requiredInput).not.toHaveAttribute('required');
    expect(requiredInput).toHaveProperty('required', false);
    expect(requiredInput).toHaveAttribute('aria-required', 'true');

    const plainLabel = document.querySelector('label[for="plain-tech"]');
    const requiredLabel = document.querySelector('label[for="required-tech"]');
    if (!(plainLabel instanceof HTMLLabelElement) || !(requiredLabel instanceof HTMLLabelElement)) {
      throw new Error('Combobox labels were not found');
    }
    const labelTokens = (label: HTMLLabelElement): Set<string> =>
      new Set(label.className.split(/\s+/).filter(Boolean));
    const plainTokens = labelTokens(plainLabel);
    const requiredTokens = labelTokens(requiredLabel);
    for (const token of plainTokens) {
      expect(requiredTokens.has(token)).toBe(true);
    }
    const extraTokens = [...requiredTokens].filter((token) => !plainTokens.has(token));
    expect(extraTokens).toHaveLength(1);
    expect(requiredTokens.size).toBe(plainTokens.size + 1);
  });

  it('does not mark the field required by default', () => {
    render(<Combobox values={[]} options={OPTIONS} onChange={vi.fn()} label="Technology" />);
    const input = screen.getByRole('combobox', { name: 'Technology' });
    expect(input).not.toBeRequired();
    expect(input).not.toHaveAttribute('aria-required');
  });

  it('accepts readonly values and options without mutating them', () => {
    const onChange = vi.fn();
    const readonlyValues: readonly string[] = ['react'];
    render(
      <Combobox
        values={readonlyValues}
        options={READONLY_OPTIONS}
        onChange={onChange}
        label="Technology"
      />
    );
    const input = screen.getByRole('combobox', { name: 'Technology' });
    expect(screen.getByRole('button', { name: 'Remove React' })).toBeInTheDocument();
    expect(readonlyValues).toEqual(['react']);

    fireEvent.change(input, { target: { value: 'vu' } });
    expect(screen.getByRole('option', { name: 'Vue' })).toBeInTheDocument();
    expect(screen.queryByRole('option', { name: 'React' })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('option', { name: 'Vue' }));
    expect(onChange).toHaveBeenCalledWith(['react', 'vue']);
    expect(READONLY_OPTIONS).toHaveLength(2);
  });

  it('uses interpolated remove labels for selected chips', () => {
    render(<Combobox values={['react', 'vue']} options={OPTIONS} onChange={vi.fn()} />);
    expect(screen.getByRole('button', { name: 'Remove React' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Remove Vue' })).toBeInTheDocument();
  });

  it('exposes only the documented constants in COMBOBOX_CONSTANTS', () => {
    expect(Object.keys(COMBOBOX_CONSTANTS).sort()).toEqual([
      'INPUT_ID_PREFIX',
      'LISTBOX_ID_SUFFIX',
      'OPTION_ID_SUFFIX',
    ]);
    expect(COMBOBOX_CONSTANTS.INPUT_ID_PREFIX).toBe('combobox-input-');
    expect(COMBOBOX_CONSTANTS.LISTBOX_ID_SUFFIX).toBe('-listbox');
    expect(COMBOBOX_CONSTANTS.OPTION_ID_SUFFIX).toBe('-o-');
  });
});
