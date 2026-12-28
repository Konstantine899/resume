import React, { memo, useEffect, useId, useMemo, useRef, useState } from 'react';
import { Input } from '@/shared/ui/Input';
import { useLanguage } from '@/shared/lib/i18n';
import type { ComboboxOption, ComboboxProps } from '../model/types';
import styles from './Combobox.module.scss';

const clearTimer = (timer: ReturnType<typeof setTimeout> | null): void => clearTimeout(timer || 0);

type ActiveState = [options: ComboboxOption[], index: number];

export const Combobox = memo((props: ComboboxProps) => {
  const { disabled, values, options, label, placeholder, onChange, className } = props;
  const { t } = useLanguage();
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [activeState, setActiveState] = useState<ActiveState | null>(null);

  const inputRef = useRef<HTMLInputElement | null>(null);
  const blurTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const optionRefs = useRef<(HTMLLIElement | null)[]>([]);

  const inputId = `combobox-input-${useId()}`;
  const listId = `${inputId}-listbox`;

  const isOpen = open && !disabled;
  const accessibleName = label || props.ariaLabel || placeholder || 'Combobox';

  const needle = query.trim().toLowerCase();
  const filteredOptions = useMemo<ComboboxOption[]>(
    () =>
      options.filter(
        (option) =>
          !needle ||
          [option.label, option.value].some((field) => field.toLowerCase().includes(needle))
      ),
    [options, needle]
  );
  const count = filteredOptions.length;

  const hasListbox = isOpen && count > 0;
  const safeActiveIndex =
    activeState && activeState[0] === filteredOptions && activeState[1] < count
      ? activeState[1]
      : -1;

  const clearBlurTimer = (): void => clearTimer(blurTimerRef.current);

  useEffect(() => () => clearTimer(blurTimerRef.current), []);

  useEffect(() => {
    if (!disabled) return;
    clearTimer(blurTimerRef.current);
    setOpen(false);
    setActiveState(null);
  }, [disabled]);

  useEffect(() => {
    if (safeActiveIndex < 0) return;
    optionRefs.current[safeActiveIndex]?.scrollIntoView?.({ block: 'nearest' });
  }, [safeActiveIndex]);

  const resetActive = () => setActiveState(null);

  const moveActive = (delta: number): void => {
    if (disabled || !count) return;
    clearBlurTimer();
    setOpen(true);
    const base = safeActiveIndex < 0 ? (delta > 0 ? -1 : 0) : safeActiveIndex;
    setActiveState([filteredOptions, (base + delta + count) % count]);
  };

  const selectOption = (option: ComboboxOption): void => {
    if (disabled) return;
    clearBlurTimer();
    const value = option.value;
    onChange(
      values.includes(value) ? values.filter((current) => current !== value) : [...values, value]
    );
    setQuery('');
    resetActive();
    inputRef.current?.focus();
    setOpen(false);
  };

  const openPanel = () => disabled || (clearBlurTimer(), setOpen(true));

  const onKeyDown = (event: React.KeyboardEvent<HTMLInputElement>): void => {
    if (disabled) return;
    switch (event.key) {
      case 'ArrowDown':
      case 'ArrowUp':
        event.preventDefault();
        moveActive(event.key === 'ArrowDown' ? 1 : -1);
        break;
      case 'Enter':
        if (safeActiveIndex >= 0 && filteredOptions[safeActiveIndex]) {
          event.preventDefault();
          selectOption(filteredOptions[safeActiveIndex] as ComboboxOption);
        }
        break;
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
        if (!query && values.length) {
          onChange(values.slice(0, -1));
        }
        break;
      default:
        break;
    }
  };

  return (
    <div className={styles.r + (className ? ' ' + className : '')}>
      <Input
        ref={inputRef}
        label={label}
        value={query}
        role="combobox"
        placeholder={placeholder}
        disabled={disabled}
        fullWidth
        id={inputId}
        aria-label={label ? undefined : accessibleName}
        aria-controls={hasListbox ? listId : undefined}
        aria-expanded={isOpen}
        aria-activedescendant={
          isOpen && safeActiveIndex >= 0 ? `${listId}-o-${safeActiveIndex}` : undefined
        }
        aria-autocomplete="list"
        onChange={(event) =>
          disabled ||
          (clearBlurTimer(),
          setQuery((event.target as HTMLInputElement).value),
          setOpen(true),
          resetActive())
        }
        onKeyDown={onKeyDown}
        onClick={openPanel}
        onFocus={openPanel}
        onBlur={() =>
          disabled ||
          (clearBlurTimer(),
          (blurTimerRef.current = setTimeout(() => {
            setOpen(false);
            resetActive();
          }, 120)))
        }
      />

      <div className={styles.s}>
        {values.map((value) => {
          const option = options.find((candidate) => candidate.value === value);
          const labelText = option?.label ?? value;
          return (
            <span key={value} className={styles.c}>
              {labelText}
              <button
                type="button"
                className={styles.x}
                disabled={disabled}
                aria-label={t('comboboxRemove') + ' ' + labelText}
                onClick={() => disabled || onChange(values.filter((entry) => entry !== value))}
              >
                ×
              </button>
            </span>
          );
        })}
      </div>

      {isOpen && !count && (
        <div className={styles.p + ' ' + styles.e} role="status" aria-live="polite">
          {props.emptyText ?? t('comboboxNoOptions')}
        </div>
      )}

      {hasListbox && (
        <ul
          id={listId}
          role="listbox"
          aria-label={accessibleName}
          aria-multiselectable="true"
          className={styles.p}
        >
          {filteredOptions.map((option, index) => {
            const { value, description, iconUrl } = option;
            const id = `${listId}-o-${index}`;
            const labelId = `${id}-l`;
            const descriptionId = `${id}-d`;
            return (
              <li
                key={value}
                ref={(element) => {
                  optionRefs.current[index] = element;
                }}
                id={id}
                role="option"
                aria-labelledby={labelId}
                aria-selected={values.includes(value)}
                aria-describedby={description ? descriptionId : undefined}
                className={index === safeActiveIndex ? styles.active : ''}
                onMouseDown={(event) => disabled || (event.preventDefault(), selectOption(option))}
              >
                {iconUrl && <img src={iconUrl} alt="" className={styles.o} />}
                <span id={labelId}>{option.label}</span>
                {description && <small id={descriptionId}>{description}</small>}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
});
