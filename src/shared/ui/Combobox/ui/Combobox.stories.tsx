// src/shared/ui/Combobox/ui/Combobox.stories.tsx

import { useRef, useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';
import i18n from '@/shared/lib/i18n/config/i18n';
import { resolveCssModuleKey } from '@/shared/lib/utils';
import type { ComboboxOption, ComboboxProps } from '../model/types';
import { Combobox } from './Combobox';
import comboboxStyles from './Combobox.module.scss';

/** Fail loudly on missing CSS-module keys so class assertions can never be vacuous. */
const cls = (key: string): string => {
  const resolved = resolveCssModuleKey(comboboxStyles, key);
  if (!resolved) {
    throw new Error(`Missing CSS-module class for key "${key}"`);
  }
  return resolved;
};

const OPTIONS: ComboboxOption[] = [
  { value: 'react', label: 'React', description: 'UI library' },
  { value: 'vue', label: 'Vue', description: 'Progressive framework' },
  { value: 'svelte', label: 'Svelte', description: 'Compiler framework' },
];

type StatefulComboboxProps = ComboboxProps & {
  initialValues?: string[];
};

// Non-exported wrapper keeps react-refresh happy while letting stories toggle values.
function StatefulCombobox({ initialValues = [], onChange, ...props }: StatefulComboboxProps) {
  const [values, setValues] = useState<string[]>(initialValues);
  return (
    <Combobox
      {...props}
      values={values}
      onChange={(next) => {
        setValues(next);
        onChange(next);
      }}
    />
  );
}

// Non-exported wrapper keeps react-refresh happy while proving ref forwarding.
function RefFocusCombobox(props: ComboboxProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  return (
    <div style={{ display: 'grid', gap: 8, minWidth: 260 }}>
      <button type="button" onClick={() => inputRef.current?.focus()}>
        Focus combobox
      </button>
      <Combobox {...props} ref={inputRef} />
    </div>
  );
}

const meta = {
  title: 'Shared/Combobox',
  component: Combobox,
  parameters: {
    layout: 'centered',
  },
  tags: ['autodocs'],
  argTypes: {
    values: {
      control: 'object',
      description: 'Controlled selected values (source of truth)',
    },
    options: {
      control: 'object',
      description: 'Options list; values must be unique',
    },
    onChange: {
      description: 'Receives the next selected values array',
    },
    label: {
      control: 'text',
      description: 'Visible label with htmlFor association',
    },
    ariaLabel: {
      control: 'text',
      description: 'Accessible name used only when label is absent',
    },
    placeholder: {
      control: 'text',
      description: 'Input placeholder and fallback accessible name',
    },
    emptyText: {
      control: 'text',
      description: 'Overrides the translated empty-state text',
    },
    className: {
      control: 'text',
      description: 'Extra class appended to the root element',
    },
    disabled: {
      control: 'boolean',
      description: 'Blocks interaction and closes the open panel',
    },
    error: {
      control: 'text',
      description:
        'Forwarded to Input: role="alert", aria-invalid and aria-describedby (takes precedence over helperText)',
    },
    helperText: {
      control: 'text',
      description:
        'Forwarded to Input helper text wired via aria-describedby; hidden when error is set',
    },
    required: {
      control: 'boolean',
      description:
        'Marks required selection: forwarded to Input with nativeRequired=false, so aria-required="true" and label indicator only (no native required)',
    },
  },
  args: {
    values: [],
    options: OPTIONS,
    onChange: fn(),
    label: 'Technology',
    placeholder: 'Search technologies',
  },
} satisfies Meta<typeof Combobox>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Closed initially; clicking opens a named multiselect listbox. */
export const Default: Story = {
  play: async ({ canvasElement }) => {
    const user = userEvent.setup();
    const canvas = within(canvasElement);
    const input = canvas.getByRole('combobox', { name: 'Technology' });

    await expect(canvas.getByText('Technology')).toHaveAttribute('for', input.id);
    await expect(input).toBeVisible();
    await expect(input).toHaveAttribute('aria-expanded', 'false');
    await expect(canvas.queryByRole('listbox')).not.toBeInTheDocument();

    await user.click(input);
    const listbox = canvas.getByRole('listbox', { name: 'Technology' });
    await expect(listbox).toBeVisible();
    await expect(listbox).toHaveAttribute('aria-multiselectable', 'true');
    await expect(input).toHaveAttribute('aria-expanded', 'true');
  },
};

/** Typing filters the open panel by label/value. */
export const OpenAndFilter: Story = {
  play: async ({ canvasElement }) => {
    const user = userEvent.setup();
    const canvas = within(canvasElement);
    const input = canvas.getByRole('combobox', { name: 'Technology' });

    await user.click(input);
    await user.type(input, 'vue');

    await expect(canvas.getByRole('listbox', { name: 'Technology' })).toBeVisible();
    await expect(canvas.getByRole('option', { name: 'Vue' })).toBeVisible();
    await expect(canvas.queryByRole('option', { name: 'React' })).not.toBeInTheDocument();
  },
};

/** Arrow navigation + Enter selects, closes the panel, and returns focus. */
export const KeyboardSelect: Story = {
  args: {
    label: 'Keyboard technology',
    placeholder: 'Search technologies',
  },
  play: async ({ canvasElement, args }) => {
    const user = userEvent.setup();
    const canvas = within(canvasElement);
    const input = canvas.getByRole('combobox', { name: 'Keyboard technology' });

    await user.click(input);
    await user.keyboard('{ArrowDown}{ArrowDown}{Enter}');

    await expect(args.onChange).toHaveBeenCalledTimes(1);
    await expect(args.onChange).toHaveBeenCalledWith(['vue']);
    await expect(canvas.queryByRole('listbox')).not.toBeInTheDocument();
    await expect(input).toHaveFocus();
  },
};

/** Controlled wrapper: selecting and toggling a chip both update values. */
export const MultiSelectToggle: Story = {
  args: {
    label: 'Multi technology',
    placeholder: 'Search technologies',
  },
  render: (args) => <StatefulCombobox {...args} />,
  play: async ({ canvasElement, args }) => {
    const previousLanguage = i18n.language;
    await i18n.changeLanguage('en');
    try {
      const user = userEvent.setup();
      const canvas = within(canvasElement);
      const input = canvas.getByRole('combobox', { name: 'Multi technology' });

      await user.click(input);
      await user.click(canvas.getByRole('option', { name: 'React' }));
      await expect(args.onChange).toHaveBeenLastCalledWith(['react']);
      await expect(canvas.getByRole('button', { name: 'Remove React' })).toBeInTheDocument();

      await user.click(input);
      const reactOption = canvas.getByRole('option', { name: 'React' });
      await expect(reactOption).toHaveAttribute('aria-selected', 'true');
      await user.click(reactOption);
      await expect(args.onChange).toHaveBeenLastCalledWith([]);
      await expect(canvas.queryByRole('button', { name: 'Remove React' })).not.toBeInTheDocument();
    } finally {
      await i18n.changeLanguage(previousLanguage);
    }
  },
};

/** No matches renders the translated status message instead of options. */
export const EmptyState: Story = {
  args: {
    label: 'Empty technology',
    placeholder: 'Search technologies',
  },
  play: async ({ canvasElement }) => {
    const previousLanguage = i18n.language;
    await i18n.changeLanguage('en');
    try {
      const user = userEvent.setup();
      const canvas = within(canvasElement);
      const input = canvas.getByRole('combobox', { name: 'Empty technology' });

      await user.type(input, 'zzz');
      const status = canvas.getByRole('status');
      await expect(status).toHaveTextContent('No options');
      await expect(status).toHaveClass(cls('empty'));
      await expect(canvas.queryByRole('listbox')).not.toBeInTheDocument();
      await expect(canvas.queryByRole('option')).not.toBeInTheDocument();
    } finally {
      await i18n.changeLanguage(previousLanguage);
    }
  },
};

/** emptyText overrides the translated empty-state copy. */
export const CustomEmptyText: Story = {
  args: {
    label: 'Custom empty technology',
    placeholder: 'Search technologies',
    emptyText: 'Nothing matches',
  },
  play: async ({ canvasElement }) => {
    const user = userEvent.setup();
    const canvas = within(canvasElement);
    const input = canvas.getByRole('combobox', { name: 'Custom empty technology' });

    await user.type(input, 'zzz');
    const status = canvas.getByRole('status');
    await expect(status).toHaveTextContent('Nothing matches');
    await expect(status).toHaveClass(cls('empty'));
  },
};

/** Disabled input cannot open the panel. */
export const Disabled: Story = {
  args: {
    disabled: true,
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const input = canvas.getByRole('combobox', { name: 'Technology' });

    await expect(input).toBeDisabled();
    await expect(input).toHaveAttribute('aria-expanded', 'false');
    await expect(canvas.queryByRole('listbox')).not.toBeInTheDocument();
  },
};

/** Accessible-name precedence: label > ariaLabel > placeholder > t('comboboxLabel'). */
export const AccessibleNameFallback: Story = {
  render: () => (
    <div style={{ display: 'grid', gap: 16, minWidth: 260 }}>
      <Combobox values={[]} options={OPTIONS} onChange={fn()} placeholder="Search technologies" />
      <Combobox
        values={[]}
        options={OPTIONS}
        onChange={fn()}
        ariaLabel="Technology picker"
        placeholder="Search"
      />
      <Combobox values={[]} options={OPTIONS} onChange={fn()} />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const previousLanguage = i18n.language;
    await i18n.changeLanguage('en');
    try {
      const canvas = within(canvasElement);
      await expect(canvas.getByRole('combobox', { name: 'Search technologies' })).toBeVisible();
      await expect(canvas.getByRole('combobox', { name: 'Technology picker' })).toBeVisible();
      await expect(canvas.getByRole('combobox', { name: 'Combobox' })).toBeVisible();
    } finally {
      await i18n.changeLanguage(previousLanguage);
    }
  },
};

/**
 * Native input props are forwarded to the input and custom ids drive ARIA ids.
 * Controlled/component-owned props (`value`, `defaultValue`, `checked`,
 * `defaultChecked`, `onChange`, `onBlur`, `onFocus`, `onClick`, `onKeyDown`),
 * own-prop duplicates (`id`, `className`, `disabled`, `placeholder`,
 * `required`), managed role/ARIA attributes (`role`, `aria-label`,
 * `aria-labelledby`, `aria-describedby`, `aria-controls`, `aria-expanded`,
 * `aria-activedescendant`, `aria-autocomplete`, `aria-invalid`, `aria-busy`,
 * `aria-required`) and unsupported native attrs (`list`, `type`, `size`,
 * `readOnly`, `children`) are intentionally omitted. Use the own
 * `required`/`error`/`helperText` props wired through Input instead
 * (`required` means required selection: aria-required and label indicator,
 * no native required on the search input).
 */
export const NativeInputProps: Story = {
  args: {
    id: 'storybook-tech-picker',
    name: 'technologies',
    autoComplete: 'off',
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const input = canvas.getByRole('combobox', { name: 'Technology' });

    await expect(input).toHaveAttribute('id', 'storybook-tech-picker');
    await expect(input).toHaveAttribute('name', 'technologies');
    await expect(input).toHaveAttribute('autocomplete', 'off');
    await expect(canvas.getByText('Technology')).toHaveAttribute('for', 'storybook-tech-picker');
  },
};

/** The ref prop is forwarded to the native input element. */
export const RefForwarding: Story = {
  render: (args) => <RefFocusCombobox {...args} />,
  play: async ({ canvasElement }) => {
    const user = userEvent.setup();
    const canvas = within(canvasElement);
    const input = canvas.getByRole('combobox', { name: 'Technology' });

    await expect(input).not.toHaveFocus();
    await user.click(canvas.getByRole('button', { name: 'Focus combobox' }));
    await expect(input).toHaveFocus();
  },
};

/** Removing a chip focuses the input without reopening the panel or keeping the query. */
export const ChipRemoveFocus: Story = {
  args: {
    label: 'Chip remove technology',
    placeholder: 'Search technologies',
  },
  render: (args) => <StatefulCombobox {...args} initialValues={['react']} />,
  play: async ({ canvasElement, args }) => {
    const previousLanguage = i18n.language;
    await i18n.changeLanguage('en');
    try {
      const user = userEvent.setup();
      const canvas = within(canvasElement);
      const input = canvas.getByRole('combobox', { name: 'Chip remove technology' });

      await user.click(input);
      await user.type(input, 'vue');
      await user.click(canvas.getByRole('button', { name: 'Remove React' }));

      await expect(args.onChange).toHaveBeenLastCalledWith([]);
      await expect(canvas.queryByRole('button', { name: 'Remove React' })).not.toBeInTheDocument();
      await expect(input).toHaveFocus();
      await expect(input).toHaveValue('');
      await expect(input).toHaveAttribute('aria-expanded', 'false');
      await expect(canvas.queryByRole('listbox')).not.toBeInTheDocument();
    } finally {
      await i18n.changeLanguage(previousLanguage);
    }
  },
};

/** Escape closes the panel synchronously and clears the typed query. */
export const EscapeClearsQuery: Story = {
  args: {
    label: 'Escape technology',
    placeholder: 'Search technologies',
  },
  render: (args) => <StatefulCombobox {...args} />,
  play: async ({ canvasElement }) => {
    const user = userEvent.setup();
    const canvas = within(canvasElement);
    const input = canvas.getByRole('combobox', { name: 'Escape technology' });

    await user.click(input);
    await user.type(input, 'vue');
    await expect(canvas.getByRole('option', { name: 'Vue' })).toBeVisible();
    await user.keyboard('{Escape}');

    await expect(input).toHaveValue('');
    await expect(input).toHaveAttribute('aria-expanded', 'false');
    await expect(canvas.queryByRole('listbox')).not.toBeInTheDocument();
  },
};

/** Error is announced via role="alert" and takes precedence over helperText. */
export const ErrorAndHelper: Story = {
  args: {
    label: 'Error technology',
    values: ['react'],
    error: 'Technology is required',
    helperText: 'Pick at least one technology',
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const input = canvas.getByRole('combobox', { name: 'Error technology' });
    const alert = canvas.getByRole('alert');

    await expect(canvas.getByText('Error technology')).toHaveAttribute('for', input.id);
    await expect(alert).toHaveTextContent('Technology is required');
    await expect(alert).toHaveAttribute('id', `${input.id}-error`);
    await expect(input).toHaveAttribute('aria-invalid', 'true');
    await expect(input).toHaveAttribute('aria-describedby', `${input.id}-error`);
    await expect(canvas.queryByText('Pick at least one technology')).not.toBeInTheDocument();
  },
};

/** Required marks required selection: aria-required and label indicator via Input, no native required. */
export const Required: Story = {
  args: {
    label: 'Required technology',
    required: true,
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const input = canvas.getByRole('combobox', { name: 'Required technology' });

    await expect(input).not.toHaveAttribute('required');
    await expect(input).toHaveProperty('required', false);
    await expect(input).toHaveAttribute('aria-required', 'true');
    await expect(canvas.getByText('Required technology')).toHaveAttribute('for', input.id);
  },
};
