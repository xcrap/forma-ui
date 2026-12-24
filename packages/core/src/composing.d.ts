/** Whether a key belongs to an input method, which people use to write Japanese for example. */
export function composing(event: Pick<KeyboardEvent, 'isComposing' | 'keyCode'>): boolean;
