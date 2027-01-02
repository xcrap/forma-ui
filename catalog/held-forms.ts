/*
  The samples have no server behind them. A form that its sample does not answer would be sent to the
  page of the docs, which can only be read, and the reader would stand before an error. So it stays
  here. One that asks another page for something, such as a search, still goes there.
*/
type Held = (button: HTMLElement, value: string) => void;
const listeners = new Set<Held>();
/** Hears about each form that was held, with the button that was pressed. Gives back how to stop. */
export function onHeld(listener: Held) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

/** Holds the forms of this window. It hears of them last, after everything in the sample. */
export function holdForms(view: Window) {
  view.addEventListener('submit', (event) => {
    if (event.defaultPrevented) return;
    const form = event.target as HTMLFormElement;
    const button = event.submitter as HTMLButtonElement | null;
    const method = (button?.getAttribute('formmethod') || form.method).toLowerCase();
    const isAsking = button?.hasAttribute('formaction') || form.hasAttribute('action');
    if (method === 'dialog' || (method === 'get' && isAsking)) return;
    event.preventDefault();
    for (const listener of [...listeners]) listener(button ?? form, button?.value ?? '');
  });
}
