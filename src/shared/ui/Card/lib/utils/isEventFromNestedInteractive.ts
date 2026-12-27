export const NESTED_INTERACTIVE_SELECTOR =
  'a,button,input,select,textarea,label,summary,[role=button],[role=link],[role=checkbox],[role=radio],[role=switch],[role=menuitem],[contenteditable=true]';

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
