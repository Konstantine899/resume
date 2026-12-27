export const NESTED_INTERACTIVE_SELECTOR =
  'a, button, input, select, textarea, label, summary, [role="button"], [role="link"], [role="checkbox"], [role="radio"], [role="switch"], [role="menuitem"], [contenteditable="true"]';

export const isEventFromNestedInteractive = (
  target: EventTarget | null,
  currentTarget: EventTarget | null
): boolean => {
  if (!(target instanceof Element)) return false;
  const interactive = target.closest(NESTED_INTERACTIVE_SELECTOR);
  return interactive !== null && interactive !== currentTarget;
};
