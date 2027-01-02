// Keep in sync with Card's native interactive classification
// (NATIVE_INTERACTIVE_TAGS + a[href]/area[href] in ui/Card.tsx).
export const NESTED_INTERACTIVE_SELECTOR =
  'a,area[href],button,input,select,textarea,label,summary,option,[role=button],[role=link],[role=checkbox],[role=radio],[role=switch],[role=menuitem],[contenteditable=true]';

export const isEventFromNestedInteractive = (
  target: EventTarget | null,
  currentTarget: EventTarget | null
): boolean => {
  const interactive =
    target instanceof Element ? target.closest(NESTED_INTERACTIVE_SELECTOR) : null;
  return interactive != null && interactive !== currentTarget;
};

export const isNestedEvent = (event: {
  target: EventTarget | null;
  currentTarget: EventTarget | null;
}): boolean => isEventFromNestedInteractive(event.target, event.currentTarget);
