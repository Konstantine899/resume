import { useState } from 'react';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { resolveCssModuleKey } from '@/shared/lib/utils';
import type { ComboboxOption, ComboboxProps } from '../model/types';
import { Combobox } from './Combobox';
import styles from './Combobox.module.scss';

vi.mock('@/shared/lib/i18n/hooks', () => ({
  useLanguage: () => ({
    t: (key: string) =>
      key === 'comboboxRemove' ? 'Remove' : key === 'comboboxNoOptions' ? 'No options' : key,
    language: 'en',
    setLanguage: vi.fn(),
    toggleLanguage: vi.fn(),
    isTransitioning: false,
  }),
}));

const OPTIONS: ComboboxOption[] = [
  { value: 'react', label: 'React', description: 'UI library' },
  { value: 'vue', label: 'Vue' },
];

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
    fireEvent.click(screen.getByPlaceholderText('Search technologies'));
    expect(screen.getByRole('option', { name: 'React' })).toBeInTheDocument();
  });

  it('filters options by query', () => {
    const onChange = vi.fn();
    render(<Combobox values={[]} options={OPTIONS} onChange={onChange} />);
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 're' } });
    expect(screen.getByRole('option', { name: 'React' })).toBeInTheDocument();
    expect(screen.queryByRole('option', { name: 'Vue' })).not.toBeInTheDocument();
  });

  it('wires ARIA attributes and generated ids', () => {
    render(<Combobox values={[]} options={OPTIONS} onChange={vi.fn()} label="Technology" />);
    const input = screen.getByRole('combobox', { name: 'Technology' }) as HTMLInputElement;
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
    expect(options[0]).toHaveClass(resolveCssModuleKey(styles, 'active'));
    expect(options[1]).not.toHaveClass(resolveCssModuleKey(styles, 'active'));
    fireEvent.keyDown(input, { key: 'ArrowDown' });
    expect(input).toHaveAttribute('aria-activedescendant', `${listbox.id}-o-1`);
    expect(options[0]).not.toHaveClass(resolveCssModuleKey(styles, 'active'));
    expect(options[1]).toHaveClass(resolveCssModuleKey(styles, 'active'));
  });

  it('uses unique ids for multiple instances', () => {
    render(
      <>
        <Combobox values={[]} options={OPTIONS} onChange={vi.fn()} label="First" />
        <Combobox values={[]} options={OPTIONS} onChange={vi.fn()} label="Second" />
      </>
    );
    const inputs = screen.getAllByRole('combobox');
    expect(inputs[0]?.id).not.toBe(inputs[1]?.id);

    fireEvent.click(inputs[0] as HTMLElement);
    fireEvent.click(inputs[1] as HTMLElement);
    const firstListboxId = inputs[0]?.getAttribute('aria-controls');
    const secondListboxId = inputs[1]?.getAttribute('aria-controls');
    expect(firstListboxId).toBeTruthy();
    expect(secondListboxId).toBeTruthy();
    expect(firstListboxId).not.toBe(secondListboxId);
    expect(document.getElementById(firstListboxId as string)).toBeInTheDocument();
    expect(document.getElementById(secondListboxId as string)).toBeInTheDocument();
    expect(document.getElementById(`${firstListboxId}-o-0`)).toBeInTheDocument();
    expect(document.getElementById(`${secondListboxId}-o-0`)).toBeInTheDocument();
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

    rerender(
      <Combobox
        values={[]}
        options={[OPTIONS[0] as ComboboxOption]}
        onChange={vi.fn()}
        label="Tech"
      />
    );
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

    rerender(
      <Combobox
        values={[]}
        options={[OPTIONS[0] as ComboboxOption]}
        onChange={vi.fn()}
        label="Tech"
      />
    );
    expect(input).not.toHaveAttribute('aria-activedescendant');

    rerender(<Combobox values={[]} options={OPTIONS} onChange={vi.fn()} label="Tech" />);
    expect(input).not.toHaveAttribute('aria-activedescendant');
    const activeClass = resolveCssModuleKey(styles, 'active');
    for (const option of screen.getAllByRole('option')) {
      expect(option).not.toHaveClass(activeClass);
    }
  });

  it('selects values, reflects selection, and toggles them off', () => {
    const onChange = vi.fn();
    render(<ControlledCombobox initialValues={[]} options={OPTIONS} onChange={onChange} />);
    const input = screen.getByRole('combobox');

    fireEvent.click(input);
    fireEvent.mouseDown(screen.getByRole('option', { name: 'React' }));
    expect(onChange).toHaveBeenLastCalledWith(['react']);
    expect(screen.getByRole('button', { name: 'Remove React' })).toBeInTheDocument();
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();

    fireEvent.click(input);
    const reactOption = screen.getByRole('option', { name: 'React' });
    expect(reactOption).toHaveAttribute('aria-selected', 'true');
    fireEvent.mouseDown(reactOption);
    expect(onChange).toHaveBeenLastCalledWith([]);
    expect(screen.queryByRole('button', { name: 'Remove React' })).not.toBeInTheDocument();
  });

  it('keyboard navigates and selects an option', () => {
    const onChange = vi.fn();
    render(<ControlledCombobox initialValues={[]} options={OPTIONS} onChange={onChange} />);
    const input = screen.getByRole('combobox') as HTMLInputElement;
    fireEvent.click(input);
    fireEvent.keyDown(input, { key: 'ArrowDown' });
    fireEvent.keyDown(input, { key: 'ArrowDown' });
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(onChange).toHaveBeenCalledWith(['vue']);
    expect(screen.getByRole('button', { name: 'Remove Vue' })).toBeInTheDocument();
  });

  it('only prevents Enter when an active option can be selected', () => {
    const onChange = vi.fn();
    render(<Combobox values={[]} options={OPTIONS} onChange={onChange} />);
    const input = screen.getByRole('combobox') as HTMLInputElement;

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
    const input = screen.getByRole('combobox');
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
    const input = screen.getByRole('combobox') as HTMLInputElement;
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
    const input = screen.getByRole('combobox') as HTMLInputElement;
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
    const input = screen.getByRole('combobox') as HTMLInputElement;
    fireEvent.focus(input);
    expect(screen.getByRole('listbox')).toBeInTheDocument();

    fireEvent.blur(input);
    expect(screen.getByRole('listbox')).toBeInTheDocument();
    act(() => {
      vi.advanceTimersByTime(120);
    });
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
  });

  it('cancels a pending blur timer when the input is focused again', () => {
    vi.useFakeTimers();
    render(<Combobox values={[]} options={OPTIONS} onChange={vi.fn()} />);
    const input = screen.getByRole('combobox') as HTMLInputElement;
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
    const input = screen.getByRole('combobox') as HTMLInputElement;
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
    const input = screen.getByRole('combobox') as HTMLInputElement;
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
    const input = screen.getByRole('combobox') as HTMLInputElement;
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
    const input = screen.getByRole('combobox') as HTMLInputElement;
    fireEvent.click(input);
    fireEvent.mouseDown(screen.getByRole('option', { name: 'React' }));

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
    const anonymous = screen.getByRole('combobox', { name: 'Combobox' });
    expect(anonymous).toHaveAccessibleName('Combobox');
    fireEvent.click(anonymous);
    expect(screen.getByRole('listbox', { name: 'Combobox' })).toBeInTheDocument();
  });

  it('renders a status message instead of a fake option when nothing matches', () => {
    render(<Combobox values={[]} options={OPTIONS} onChange={vi.fn()} />);
    const input = screen.getByRole('combobox');
    fireEvent.change(input, { target: { value: 'zzz' } });

    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    expect(screen.queryByRole('option')).not.toBeInTheDocument();
    expect(input).not.toHaveAttribute('aria-controls');
    const status = screen.getByRole('status');
    expect(status).toHaveTextContent('No options');
    expect(status).toHaveAttribute('aria-live', 'polite');
  });

  it('uses emptyText for the empty state', () => {
    render(
      <Combobox values={[]} options={OPTIONS} onChange={vi.fn()} emptyText="Nothing matches" />
    );
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'zzz' } });
    expect(screen.getByRole('status')).toHaveTextContent('Nothing matches');
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    expect(screen.queryByRole('option')).not.toBeInTheDocument();
  });

  it('applies a custom className without dropping the root styles', () => {
    const { container } = render(
      <Combobox values={[]} options={OPTIONS} onChange={vi.fn()} className="custom-combobox" />
    );
    const root = container.firstElementChild as HTMLElement;
    expect(root).toHaveClass('custom-combobox');
    expect(root.className.split(' ').length).toBeGreaterThan(1);
  });

  it('scrolls the active option into view as keyboard navigation moves', () => {
    render(<Combobox values={[]} options={OPTIONS} onChange={vi.fn()} />);
    const input = screen.getByRole('combobox');
    fireEvent.click(input);
    const reactOption = screen.getByRole('option', { name: 'React' });
    const scrollSpy = vi.spyOn(reactOption, 'scrollIntoView');

    fireEvent.keyDown(input, { key: 'ArrowDown' });
    expect(scrollSpy).toHaveBeenCalledWith({ block: 'nearest' });
  });

  it('ignores an unhandled key without side effects', () => {
    const onChange = vi.fn();
    render(<Combobox values={[]} options={OPTIONS} onChange={onChange} />);
    const input = screen.getByRole('combobox') as HTMLInputElement;
    fireEvent.keyDown(input, { key: 'x' });
    expect(onChange).not.toHaveBeenCalled();
  });
});
