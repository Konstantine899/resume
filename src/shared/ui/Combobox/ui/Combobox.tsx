import { memo, useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import type { ChangeEvent, FocusEvent, KeyboardEvent } from 'react';
import { Input } from '@/shared/ui/Input';
import { useLanguage } from '@/shared/lib/i18n';
import { classNames } from '@/shared/lib/utils/classNames';
import { useMergeRefs } from '@/shared/lib/utils/mergeRefs';
import { COMBOBOX_CONSTANTS } from '../model/constants';
import type { ComboboxOption, ComboboxProps } from '../model/types';
import styles from './Combobox.module.scss';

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
    required,
    error,
    helperText,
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
  const rootRef = useRef<HTMLDivElement | null>(null);
  const listRef = useRef<HTMLUListElement | null>(null);
  const statusRef = useRef<HTMLDivElement | null>(null);
  const pointerDownInPanelRef = useRef(false);
  const suppressFocusOpenRef = useRef(false);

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

  const closePanel = useCallback((): void => {
    setOpen(false);
    setActiveValue(null);
    setQuery('');
  }, []);

  const focusInputWithoutOpening = useCallback((): void => {
    suppressFocusOpenRef.current = true;
    inputRef.current?.focus();
    suppressFocusOpenRef.current = false;
  }, []);

  useEffect(() => {
    if (activeIndex < 0) return;
    const child = listRef.current?.children[activeIndex];
    if (child instanceof HTMLElement) {
      child.scrollIntoView?.({ block: 'nearest' });
    }
  }, [activeIndex]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const handlePointerDown = (event: PointerEvent): void => {
      const target = event.target;
      if (!(target instanceof Node)) return;
      if (rootRef.current?.contains(target)) return;
      closePanel();
    };
    document.addEventListener('pointerdown', handlePointerDown, true);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown, true);
    };
  }, [isOpen, closePanel]);

  useEffect(() => {
    if (!isOpen) return undefined;
    let resetTimer: ReturnType<typeof setTimeout> | undefined;
    const clearResetTimer = (): void => {
      if (resetTimer !== undefined) {
        clearTimeout(resetTimer);
        resetTimer = undefined;
      }
    };
    // Reset only after the current task so pointerup -> blur -> click ordering
    // cannot close the panel before the option click selects it.
    const schedulePointerDownReset = (): void => {
      clearResetTimer();
      resetTimer = setTimeout(() => {
        resetTimer = undefined;
        pointerDownInPanelRef.current = false;
      }, 0);
    };
    const handlePointerUp = (): void => {
      if (pointerDownInPanelRef.current) {
        focusInputWithoutOpening();
      }
      schedulePointerDownReset();
    };
    const handlePointerCancel = (): void => {
      clearResetTimer();
      if (pointerDownInPanelRef.current) {
        focusInputWithoutOpening();
      }
      pointerDownInPanelRef.current = false;
    };
    document.addEventListener('pointerup', handlePointerUp, true);
    document.addEventListener('pointercancel', handlePointerCancel, true);
    return () => {
      clearResetTimer();
      pointerDownInPanelRef.current = false;
      document.removeEventListener('pointerup', handlePointerUp, true);
      document.removeEventListener('pointercancel', handlePointerCancel, true);
    };
  }, [isOpen, focusInputWithoutOpening]);

  // Render-time state adjustments (avoids setState inside effects, as required
  // by react-hooks/set-state-in-effect).
  if (disabledFlag !== prevDisabled) {
    setPrevDisabled(disabledFlag);
    if (disabledFlag) {
      setOpen(false);
      setActiveValue(null);
      setQuery('');
    }
  }

  if (activeValue !== null && activeIndex < 0) {
    setActiveValue(null);
  }

  const isInsidePanel = (node: Node): boolean =>
    Boolean(listRef.current?.contains(node)) || Boolean(statusRef.current?.contains(node));

  const moveActive = (delta: number): void => {
    if (disabled || !count) return;
    setOpen(true);
    const base = activeIndex < 0 ? (delta > 0 ? -1 : 0) : activeIndex;
    const nextIndex = (base + delta + count) % count;
    const nextOption = filteredOptions[nextIndex];
    if (!nextOption) return;
    setActiveValue(nextOption.value);
  };

  const selectOption = (option: ComboboxOption): void => {
    if (disabled) return;
    const value = option.value;
    onChange(
      values.includes(value) ? values.filter((current) => current !== value) : [...values, value]
    );
    focusInputWithoutOpening();
    closePanel();
  };

  const openPanel = (): void => {
    if (disabled) return;
    setOpen(true);
  };

  const handleQueryChange = (event: ChangeEvent<HTMLInputElement>): void => {
    if (disabled) return;
    setQuery(event.currentTarget.value);
    setOpen(true);
    setActiveValue(null);
  };

  const handleFocus = (): void => {
    if (suppressFocusOpenRef.current) return;
    openPanel();
  };

  const handleBlur = (event: FocusEvent<HTMLInputElement>): void => {
    if (disabled) return;
    if (pointerDownInPanelRef.current) return;
    const { relatedTarget } = event;
    if (relatedTarget instanceof Node && isInsidePanel(relatedTarget)) return;
    closePanel();
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>): void => {
    // keyCode 229 is reported for IME composition keydowns in Safari.
    if (event.nativeEvent.isComposing || event.keyCode === 229) return;
    if (disabled) return;
    switch (event.key) {
      case 'ArrowDown':
      case 'ArrowUp':
        if (!count) break;
        event.preventDefault();
        moveActive(event.key === 'ArrowDown' ? 1 : -1);
        break;
      case 'Home':
      case 'End': {
        if (!hasListbox) break;
        event.preventDefault();
        const edgeIndex = event.key === 'Home' ? 0 : count - 1;
        const edgeOption = filteredOptions[edgeIndex];
        if (edgeOption) setActiveValue(edgeOption.value);
        break;
      }
      case 'Tab':
        closePanel();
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
          closePanel();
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
    <div ref={rootRef} className={classNames(styles.root, className)}>
      <div className={styles.field}>
        <Input
          {...inputProps}
          ref={mergedRef}
          label={label}
          value={query}
          role="combobox"
          placeholder={placeholder}
          disabled={disabled}
          required={required}
          nativeRequired={false}
          error={error}
          helperText={helperText}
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
          onFocus={handleFocus}
          onBlur={handleBlur}
        />

        {isOpen && count === 0 ? (
          <div
            ref={statusRef}
            className={classNames(styles.panel, styles.empty)}
            role="status"
            aria-live="polite"
            onPointerDown={() => {
              pointerDownInPanelRef.current = true;
            }}
          >
            {emptyText ?? t('comboboxNoOptions')}
          </div>
        ) : (
          <div ref={statusRef} className={styles.srOnly} role="status" aria-live="polite" />
        )}

        {hasListbox && (
          <ul
            ref={listRef}
            id={listId}
            role="listbox"
            aria-label={accessibleName}
            aria-multiselectable="true"
            className={styles.panel}
            onPointerDown={() => {
              pointerDownInPanelRef.current = true;
            }}
            onMouseDown={(event) => {
              if (disabled) return;
              // Only option targets suppress focus loss; listbox scrollbar and
              // padding must keep native mousedown behavior.
              if (event.target instanceof Element && event.target.closest('[role="option"]')) {
                event.preventDefault();
              }
            }}
          >
            {filteredOptions.map((option, index) => {
              const { value, description, iconUrl } = option;
              const id = `${listId}${COMBOBOX_CONSTANTS.OPTION_ID_SUFFIX}${index}`;
              const labelId = `${id}-l`;
              const descriptionId = `${id}-d`;
              return (
                <li
                  key={value}
                  id={id}
                  role="option"
                  aria-labelledby={labelId}
                  aria-selected={values.includes(value)}
                  aria-describedby={description ? descriptionId : undefined}
                  className={classNames(index === activeIndex && styles.active)}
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
                aria-label={t('comboboxRemove', { label: labelText })}
                onClick={() => {
                  if (disabled) return;
                  onChange(values.filter((entry) => entry !== value));
                  focusInputWithoutOpening();
                  closePanel();
                }}
              >
                ×
              </button>
            </span>
          );
        })}
      </div>
    </div>
  );
};

const ComboboxMemo = memo(ComboboxImpl);
ComboboxMemo.displayName = 'Combobox';

export const Combobox = ComboboxMemo;
