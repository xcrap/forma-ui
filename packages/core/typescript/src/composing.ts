/** Whether a key belongs to an input method, which people use to write Japanese for example. */
export const composing = (event: Pick<KeyboardEvent, 'isComposing' | 'keyCode'>) =>
  // Safari ends the text before the Enter that confirms it, and only the old key code tells.
  event.isComposing || event.keyCode === 229;
