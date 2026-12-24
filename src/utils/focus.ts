/** Tells whether an element takes the keys for itself, as a text field does. */
export function isEditing(target: EventTarget | null): boolean {
  return target instanceof Element && target.closest('input, select, textarea') !== null;
}
