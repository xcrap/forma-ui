/**
 * Copies a text, or the promise of one, and says so at the button. Without a text it takes the one
 * of the element `from`, given as itself or by its id, or else of the field beside the button. That
 * element is selected where the browser refuses. Returns whether it was copied.
 */
export function copyText(
  button: HTMLElement,
  text?: string | Promise<string>,
  from?: Element | string | null,
): Promise<boolean>;
