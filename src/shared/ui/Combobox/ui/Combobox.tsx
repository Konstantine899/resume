import React, { memo, useEffect, useId, useMemo, useRef, useState } from 'react';
import { Input } from '@/shared/ui/Input';
import { useLanguage } from '@/shared/lib/i18n';
import type { ComboboxOption, ComboboxProps } from '../model/types';
import styles from './Combobox.module.scss';

const BLUR_DELAY_MS = 120;

function toggleValue(values: string[], value: string): string[] {
  return values.includes(value)
    ? values.filter((current) => current !== value)
    : [...values, value];
}

type ActiveState = {
  options: ComboboxOption[];
  index: number;
};

type ComboboxInnerProps = ComboboxProps & {
  query: string;
  onQueryChange: (query: string) => void;
};

const ComboboxInner = memo((props: ComboboxInnerProps) => {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  const [activeState, setActiveState] = useState<ActiveState | null>(null);

  const inputRef = useRef<HTMLInputElement | null>(null);
  const blurTimerRef = useRef<number | null>(null);
  const suppressFocusOpenRef = useRef(false);
  const optionRefs = useRef<(HTMLLIElement | null)[]>([]);

  const generatedId = useId();
  const inputId = `combobox-input-${generatedId}`;
  const listId = `${inputId}-listbox`;
  const optionId = (index: number) => `${listId}-option-${index}`;

  const isOpen = open && !props.disabled;
  const accessibleName = props.label || props.ariaLabel || props.placeholder || 'Combobox';

  const selectedSet = useMemo(() => new Set(props.values), [props.values]);
  const filteredOptions = useMemo<ComboboxOption[]>(() => {
    return props.options.filter((option) => {
      const needle = props.query.trim().toLowerCase();
      if (needle === '') return true;
      return (
        option.label.toLowerCase().includes(needle) || option.value.toLowerCase().includes(needle)
      );
    });
  }, [props.options, props.query]);

  const hasListbox = isOpen && filteredOptions.length > 0;
  const safeActiveIndex =
    activeState !== null &&
    activeState.options === filteredOptions &&
    activeState.index >= 0 &&
    activeState.index < filteredOptions.length
      ? activeState.index
      : -1;

  const clearBlurTimer = (): void => {
    if (blurTimerRef.current !== null) {
      window.clearTimeout(blurTimerRef.current);
      blurTimerRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      if (blurTimerRef.current !== null) {
        window.clearTimeout(blurTimerRef.current);
        blurTimerRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (!isOpen || safeActiveIndex < 0) return;
    optionRefs.current[safeActiveIndex]?.scrollIntoView?.({ block: 'nearest' });
  }, [isOpen, safeActiveIndex]);

  const resetActive = (): void => {
    setActiveState({ options: filteredOptions, index: -1 });
  };

  const moveActive = (delta: number): void => {
    if (props.disabled || filteredOptions.length === 0) return;
    clearBlurTimer();
    setOpen(true);
    const base = safeActiveIndex;
    const next = base === -1 ? (delta === 1 ? 0 : filteredOptions.length - 1) : base + delta;
    setActiveState({
      options: filteredOptions,
      index: (next + filteredOptions.length) % filteredOptions.length,
    });
  };

  const selectOption = (option: ComboboxOption): void => {
    if (props.disabled) return;
    clearBlurTimer();
    props.onChange(toggleValue(props.values, option.value));
    props.onQueryChange('');
    resetActive();
    setOpen(false);
    suppressFocusOpenRef.current = true;
    inputRef.current?.focus();
    suppressFocusOpenRef.current = false;
  };

  const onKeyDown = (event: React.KeyboardEvent<HTMLInputElement>): void => {
    if (props.disabled) return;
    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault();
        moveActive(1);
        break;
      case 'ArrowUp':
        event.preventDefault();
        moveActive(-1);
        break;
      case 'Enter': {
        const selected =
          isOpen && safeActiveIndex >= 0 ? filteredOptions[safeActiveIndex] : undefined;
        if (selected) {
          event.preventDefault();
          selectOption(selected);
        }
        break;
      }
      case 'Escape':
        if (isOpen) {
          event.preventDefault();
          event.stopPropagation();
          clearBlurTimer();
          setOpen(false);
          resetActive();
        }
        break;
      case 'Backspace':
        if (!props.query && props.values.length > 0) {
          props.onChange(props.values.slice(0, -1));
        }
        break;
      default:
        break;
    }
  };

  return (
    <div className={[styles.root, props.className].filter(Boolean).join(' ')}>
      <Input
        ref={inputRef}
        label={props.label}
        value={props.query}
        role="combobox"
        placeholder={props.placeholder}
        disabled={props.disabled}
        fullWidth
        id={inputId}
        aria-label={props.label ? undefined : accessibleName}
        aria-controls={hasListbox ? listId : undefined}
        aria-expanded={isOpen}
        aria-activedescendant={
          hasListbox && safeActiveIndex >= 0 ? optionId(safeActiveIndex) : undefined
        }
        aria-autocomplete="list"
        onChange={(event) => {
          if (props.disabled) return;
          clearBlurTimer();
          props.onQueryChange((event.target as HTMLInputElement).value);
          setOpen(true);
          resetActive();
        }}
        onKeyDown={onKeyDown}
        onClick={() => {
          if (props.disabled) return;
          clearBlurTimer();
          setOpen(true);
        }}
        onFocus={() => {
          if (props.disabled) return;
          clearBlurTimer();
          if (suppressFocusOpenRef.current) return;
          setOpen(true);
        }}
        onBlur={() => {
          if (props.disabled) return;
          clearBlurTimer();
          blurTimerRef.current = window.setTimeout(() => {
            blurTimerRef.current = null;
            setOpen(false);
            setActiveState({ options: filteredOptions, index: -1 });
          }, BLUR_DELAY_MS);
        }}
      />

      <div className={styles.selected}>
        {props.values.map((value) => {
          const option = props.options.find((candidate) => candidate.value === value);
          const label = option?.label ?? value;
          return (
            <span key={value} className={styles.chip}>
              <span>{label}</span>
              <button
                type="button"
                className={styles.remove}
                disabled={props.disabled}
                aria-label={t('comboboxRemove') + ' ' + label}
                onClick={() => {
                  if (props.disabled) return;
                  props.onChange(props.values.filter((entry) => entry !== value));
                }}
              >
                ×
              </button>
            </span>
          );
        })}
      </div>

      {isOpen && filteredOptions.length === 0 && (
        <div className={styles.panel}>
          <div className={styles.emptyOption} role="status" aria-live="polite">
            {props.emptyText ?? t('comboboxNoOptions')}
          </div>
        </div>
      )}

      {hasListbox && (
        <ul
          id={listId}
          role="listbox"
          aria-label={accessibleName}
          aria-multiselectable="true"
          className={styles.panel}
        >
          {filteredOptions.map((option, index) => {
            const id = optionId(index);
            const labelId = `${id}-label`;
            const descriptionId = `${id}-description`;
            return (
              <li
                key={option.value}
                ref={(element) => {
                  optionRefs.current[index] = element;
                }}
                id={id}
                role="option"
                aria-labelledby={labelId}
                aria-selected={selectedSet.has(option.value)}
                aria-describedby={option.description ? descriptionId : undefined}
                className={index === safeActiveIndex ? styles.active : ''}
                onMouseDown={(event) => {
                  if (props.disabled) return;
                  event.preventDefault();
                  selectOption(option);
                }}
              >
                {option.iconUrl ? (
                  <img src={option.iconUrl} alt="" className={styles.optionIcon} />
                ) : null}
                <span id={labelId}>{option.label}</span>
                {option.description ? <small id={descriptionId}>{option.description}</small> : null}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
});

ComboboxInner.displayName = 'ComboboxInner';

export const Combobox = memo((props: ComboboxProps) => {
  const [query, setQuery] = useState('');
  return (
    <ComboboxInner
      key={props.disabled ? 'disabled' : 'enabled'}
      {...props}
      query={query}
      onQueryChange={setQuery}
    />
  );
});

Combobox.displayName = 'Combobox';
