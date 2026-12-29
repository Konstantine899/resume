import { createRef, useState } from 'react';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { resolveCssModuleKey } from '@/shared/lib/utils';
import { COMBOBOX_CONSTANTS, Combobox } from '../index';
import type { ComboboxOption, ComboboxProps } from '../model/types';
import styles from './Combobox.module.scss';

vi.mock('@/shared/lib/i18n', () => ({
  useLanguage: () => ({
    t: (key: string) => {
      if (key === 'comboboxLabel') return 'Combobox';
      if (key === 'comboboxRemove') return 'Remove';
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
  vi.useRealTimers();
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

  it('selects once on click and does not select on mousedown alone', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Combobox values={[]} options={OPTIONS} onChange={onChange} label="Tech" />);
    const input = screen.getByRole('combobox', { name: 'Tech' });

    await user.click(input);
    const option = screen.getByRole('option', { name: 'React' });

    fireEvent.mouseDown(option);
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

  it('clears a pending blur timer on disable and does not reopen after re-enable', () => {
    vi.useFakeTimers();
    const onChange = vi.fn();
    const { rerender } = render(
      <Combobox values={[]} options={OPTIONS} onChange={onChange} label="Tech" />
    );
    const input = screen.getByRole('combobox', { name: 'Tech' });
    fireEvent.click(input);
    expect(screen.getByRole('listbox')).toBeInTheDocument();
    fireEvent.blur(input);
    expect(vi.getTimerCount()).toBe(1);

    rerender(<Combobox values={[]} options={OPTIONS} onChange={onChange} label="Tech" disabled />);
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    expect(vi.getTimerCount()).toBe(0);

    rerender(<Combobox values={[]} options={OPTIONS} onChange={onChange} label="Tech" />);
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: 'Tech' })).toHaveAttribute(
      'aria-expanded',
      'false'
    );
    act(() => {
      vi.advanceTimersByTime(200);
    });
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
  });

  it('closes the panel after the blur delay', () => {
    vi.useFakeTimers();
    render(<Combobox values={[]} options={OPTIONS} onChange={vi.fn()} />);
    const input = screen.getByRole('combobox', { name: DEFAULT_NAME });
    fireEvent.focus(input);
    expect(screen.getByRole('listbox')).toBeInTheDocument();

    fireEvent.blur(input);
    expect(screen.getByRole('listbox')).toBeInTheDocument();
    act(() => {
      vi.advanceTimersByTime(COMBOBOX_CONSTANTS.BLUR_DELAY_MS);
    });
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
  });

  it('cancels a pending blur timer when the input is focused again', () => {
    vi.useFakeTimers();
    render(<Combobox values={[]} options={OPTIONS} onChange={vi.fn()} />);
    const input = screen.getByRole('combobox', { name: DEFAULT_NAME });
    fireEvent.focus(input);
    fireEvent.blur(input);
    fireEvent.focus(input);
    act(() => {
      vi.advanceTimersByTime(200);
    });
    expect(screen.getByRole('listbox')).toBeInTheDocument();
  });

  it('cancels a pending blur timer when the panel is reopened by click', () => {
    vi.useFakeTimers();
    render(<Combobox values={[]} options={OPTIONS} onChange={vi.fn()} />);
    const input = screen.getByRole('combobox', { name: DEFAULT_NAME });
    fireEvent.focus(input);
    fireEvent.blur(input);
    act(() => {
      vi.advanceTimersByTime(60);
    });
    fireEvent.click(input);
    act(() => {
      vi.advanceTimersByTime(200);
    });
    expect(screen.getByRole('listbox')).toBeInTheDocument();
  });

  it('cancels a pending blur timer when the query changes', () => {
    vi.useFakeTimers();
    render(<Combobox values={[]} options={OPTIONS} onChange={vi.fn()} />);
    const input = screen.getByRole('combobox', { name: DEFAULT_NAME });
    fireEvent.focus(input);
    fireEvent.blur(input);
    act(() => {
      vi.advanceTimersByTime(60);
    });
    fireEvent.change(input, { target: { value: 're' } });
    act(() => {
      vi.advanceTimersByTime(200);
    });
    expect(screen.getByRole('listbox')).toBeInTheDocument();
    expect(input).toHaveValue('re');
  });

  it('does not update state after unmount when a blur timer is pending', () => {
    vi.useFakeTimers();
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { unmount } = render(<Combobox values={[]} options={OPTIONS} onChange={vi.fn()} />);
    const input = screen.getByRole('combobox', { name: DEFAULT_NAME });
    fireEvent.focus(input);
    fireEvent.blur(input);
    expect(vi.getTimerCount()).toBe(1);

    unmount();
    expect(vi.getTimerCount()).toBe(0);
    act(() => {
      vi.advanceTimersByTime(200);
    });
    expect(errorSpy).not.toHaveBeenCalled();
    expect(warnSpy).not.toHaveBeenCalled();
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
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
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
});
