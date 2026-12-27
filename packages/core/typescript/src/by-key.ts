/*
  What a key does is there at once: the next key is often already on its way. This holds for the task
  of a key press, in which the browser also clicks, sends a form, opens and closes.
*/
let keyed = false;
let repeats = false;
let pointed = false;
let unkeying: number;
function noteKey(event: Event) {
  keyed = true;
  repeats = (event as KeyboardEvent).repeat;
  pointed = false;
  clearTimeout(unkeying);
  unkeying = setTimeout(() => (keyed = false));
}

const notePress = () => {
  keyed = false;
  pointed = true;
};
/** Whether the last thing somebody did was a press with a mouse or a finger. */
export const byPointer = () => pointed;

/**
 * Hears the keys of a document, on its window: a drag keeps Escape for itself there. It takes the
 * same listener only once.
 */
export function hearKeys({ defaultView: win }: Document) {
  for (const type of ['keydown', 'keyup'] as const) win!.addEventListener(type, noteKey, true);
  win!.addEventListener('pointerdown', notePress, true);
}
if (typeof document !== 'undefined') hearKeys(document);

/** Whether a key is behind what happens now. Then nothing moves. */
export const byKey = () => keyed;
/** Whether that key was not pressed now, and is only still down. */
export const byHeldKey = () => keyed && repeats;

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
