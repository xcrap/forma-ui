interface TextField {
  face: HTMLInputElement;
  trouble(input: HTMLInputElement): string;
  clear(): void;
}

/*
  A native date or time field can have a text field in front of it, see date-text.js. The parts that
  work with the native one ask here for what a person sees.
*/
const texts = new WeakMap<HTMLInputElement, TextField>();
const behind = new WeakMap<HTMLInputElement, HTMLInputElement[]>();

/** The native fields of a component, without the texts in front of them. */
export const nativeFields =
  'input:is([type="date"], [type="time"], [type="datetime-local"]):not([data-part="date-text"])';

export function putInFront(text: TextField, inputs: HTMLInputElement[]) {
  behind.set(text.face, inputs);
  for (const input of inputs) texts.set(input, text);
  return () => {
    behind.delete(text.face);
    for (const input of inputs) texts.delete(input);
  };
}
/** The text of a native field: its `face`, its `trouble` in words, and how to `clear` it. */
export const textOf = (input: HTMLInputElement) => texts.get(input);
/** The field that a person sees and types in. */
export const faceOf = (input: HTMLInputElement) => texts.get(input)?.face ?? input;
/** The native fields that a field on the page writes to. It can be one of them itself. */
export const nativesOf = (field: HTMLInputElement) => behind.get(field) ?? [field];
