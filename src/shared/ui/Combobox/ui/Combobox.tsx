import React, { memo, useEffect, useId, useMemo, useRef, useState } from 'react';
import { Input } from '@/shared/ui/Input';
import { useLanguage } from '@/shared/lib/i18n';
import { classNames } from '@/shared/lib/utils/classNames';
import { useMergeRefs } from '@/shared/lib/utils/mergeRefs';
import { COMBOBOX_CONSTANTS } from '../model/constants';
import type { ComboboxOption, ComboboxProps } from '../model/types';
import styles from './Combobox.module.scss';

const clearTimer = (timer: ReturnType<typeof setTimeout> | null): void => {
  if (timer !== null) clearTimeout(timer);
};

const ComboboxImpl = (props: ComboboxProps) => {
  const {
    disabled,
    values,
    options,
    label,
    placeholder,
    onChange,
    className,
    ref,
    id,
    ariaLabel,
    emptyText,
    ...inputProps
  } = props;
  const { t } = useLanguage();
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [activeValue, setActiveValue] = useState<string | null>(null);
  const disabledFlag = Boolean(disabled);
  const [prevDisabled, setPrevDisabled] = useState(disabledFlag);

  const inputRef = useRef<HTMLInputElement | null>(null);
  const mergedRef = useMergeRefs<HTMLInputElement>(ref ?? null, inputRef);
  const blurTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const optionRefs = useRef<(HTMLLIElement | null)[]>([]);

  const generatedId = useId();
  const inputId = id || `${COMBOBOX_CONSTANTS.INPUT_ID_PREFIX}${generatedId}`;
  const listId = `${inputId}${COMBOBOX_CONSTANTS.LISTBOX_ID_SUFFIX}`;

  const isOpen = open && !disabled;
  // Доступное имя: label > ariaLabel > placeholder > перевод t('comboboxLabel').
  const accessibleName = label || ariaLabel || placeholder || t('comboboxLabel');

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
  const activeIndex =
    activeValue === null ? -1 : filteredOptions.findIndex((o) => o.value === activeValue);
  const activeOption = activeIndex >= 0 ? filteredOptions[activeIndex] : undefined;

  const clearBlurTimer = (): void => {
    clearTimer(blurTimerRef.current);
    blurTimerRef.current = null;
  };

  useEffect(() => () => clearTimer(blurTimerRef.current), []);

  useEffect(() => {
    if (!disabled) return;
    clearTimer(blurTimerRef.current);
    blurTimerRef.current = null;
  }, [disabled]);

  useEffect(() => {
    if (activeIndex < 0) return;
    optionRefs.current[activeIndex]?.scrollIntoView?.({ block: 'nearest' });
  }, [activeIndex]);

  if (disabledFlag !== prevDisabled) {
    setPrevDisabled(disabledFlag);
    if (disabledFlag) {
      setOpen(false);
      setActiveValue(null);
    }
  }

  if (activeValue !== null && activeIndex < 0) {
    setActiveValue(null);
  }

  const moveActive = (delta: number): void => {
    if (disabled || !count) return;
    clearBlurTimer();
    setOpen(true);
    const base = activeIndex < 0 ? (delta > 0 ? -1 : 0) : activeIndex;
    const nextIndex = (base + delta + count) % count;
    const nextOption = filteredOptions[nextIndex];
    if (!nextOption) return;
    setActiveValue(nextOption.value);
  };

  const selectOption = (option: ComboboxOption): void => {
    if (disabled) return;
    clearBlurTimer();
    const value = option.value;
    onChange(
      values.includes(value) ? values.filter((current) => current !== value) : [...values, value]
    );
    setQuery('');
    setActiveValue(null);
    inputRef.current?.focus();
    setOpen(false);
  };

  const openPanel = (): void => {
    if (disabled) return;
    clearBlurTimer();
    setOpen(true);
  };

  const handleQueryChange = (event: React.ChangeEvent<HTMLInputElement>): void => {
    if (disabled) return;
    clearBlurTimer();
    setQuery(event.currentTarget.value);
    setOpen(true);
    setActiveValue(null);
  };

  const handleBlur = (): void => {
    if (disabled) return;
    clearBlurTimer();
    blurTimerRef.current = setTimeout(() => {
      blurTimerRef.current = null;
      setOpen(false);
      setActiveValue(null);
    }, COMBOBOX_CONSTANTS.BLUR_DELAY_MS);
  };

  const onKeyDown = (event: React.KeyboardEvent<HTMLInputElement>): void => {
    if (disabled) return;
    switch (event.key) {
      case 'ArrowDown':
      case 'ArrowUp':
        event.preventDefault();
        moveActive(event.key === 'ArrowDown' ? 1 : -1);
        break;
      case 'Enter':
        if (activeOption) {
          event.preventDefault();
          selectOption(activeOption);
        }
        break;
      case 'Escape':
        if (isOpen) {
          event.preventDefault();
          event.stopPropagation();
          clearBlurTimer();
          setOpen(false);
          setActiveValue(null);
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
    <div className={classNames(styles.root, className)}>
      <Input
        {...inputProps}
        ref={mergedRef}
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
          isOpen && activeIndex >= 0
            ? `${listId}${COMBOBOX_CONSTANTS.OPTION_ID_SUFFIX}${activeIndex}`
            : undefined
        }
        aria-autocomplete="list"
        onChange={handleQueryChange}
        onKeyDown={onKeyDown}
        onClick={openPanel}
        onFocus={openPanel}
        onBlur={handleBlur}
      />

      <div className={styles.selectedList}>
        {values.map((value) => {
          const option = options.find((candidate) => candidate.value === value);
          const labelText = option?.label ?? value;
          return (
            <span key={value} className={styles.chip}>
              {labelText}
              <button
                type="button"
                className={styles.removeButton}
                disabled={disabled}
                aria-label={t('comboboxRemove') + ' ' + labelText}
                onClick={() => {
                  if (disabled) return;
                  onChange(values.filter((entry) => entry !== value));
                }}
              >
                ×
              </button>
            </span>
          );
        })}
      </div>

      {isOpen && !count && (
        <div className={classNames(styles.panel, styles.empty)} role="status" aria-live="polite">
          {emptyText ?? t('comboboxNoOptions')}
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
            const { value, description, iconUrl } = option;
            const id = `${listId}${COMBOBOX_CONSTANTS.OPTION_ID_SUFFIX}${index}`;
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
                className={classNames(index === activeIndex && styles.active)}
                onMouseDown={(event) => {
                  if (disabled) return;
                  event.preventDefault();
                }}
                onClick={() => {
                  if (disabled) return;
                  selectOption(option);
                }}
              >
                {iconUrl && <img src={iconUrl} alt="" className={styles.optionIcon} />}
                <span id={labelId}>{option.label}</span>
                {description && <small id={descriptionId}>{description}</small>}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
};

const ComboboxMemo = memo(ComboboxImpl);
ComboboxMemo.displayName = 'Combobox';

export const Combobox = ComboboxMemo;
