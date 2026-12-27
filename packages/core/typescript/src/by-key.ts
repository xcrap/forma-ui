/*
  What a key does is there at once: the next key is often already on its way. This holds for the task
  of a key press, in which the browser also clicks, sends a form, opens and closes.
*/
let keyed = false;
let unkeying: number;
function noteKey() {
  keyed = true;
  clearTimeout(unkeying);
  unkeying = setTimeout(() => (keyed = false));
}

const notePress = () => (keyed = false);

/** Hears the keys of a document. It takes the same listener only once. */
export function hearKeys(doc: Document) {
  for (const type of ['keydown', 'keyup'] as const) doc.addEventListener(type, noteKey, true);
  doc.addEventListener('pointerdown', notePress, true);
}
if (typeof document !== 'undefined') hearKeys(document);

/** Whether a key is behind what happens now. Then nothing moves. */
export const byKey = () => keyed;

/** Does what was asked a task ago, as if the key that asked for it, if one did, were still down. */
export function asAsked(wasKey: boolean, run: () => void) {
  const now = keyed;
  keyed ||= wasKey;
  try {
    run();
  } finally {
    keyed = now;
  }
}

/** Skip the transition of something that is about to open, close or change, if a key asked for it. */
export const followInput = (surface: Element) => surface.toggleAttribute('data-instant', byKey());
