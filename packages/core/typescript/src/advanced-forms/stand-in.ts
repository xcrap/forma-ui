import { partId } from './flyout.js';
import { standFor } from '../validation.js';

/** What the field that people type in takes over from the one of the page. */
const passedOn = [
  'autocapitalize',
  'autocorrect',
  'dir',
  'form',
  'inputmode',
  'lang',
  'spellcheck',
];

export const describe = (node: Element, name: string, text: string | null | undefined) => {
  if ((node.getAttribute(name) ?? '') === (text ?? '')) return;
  if (text) node.setAttribute(name, text);
  else node.removeAttribute(name);
};

/**
 * The input of the page keeps its name, its value and its rules, and a field of our own stands in
 * front of it, where people type. That one has the name of the field, its state and what is said
 * about it, and problems with the value show there.
 */
export function standIn(holder: HTMLInputElement, draft: HTMLInputElement, more: string[] = []) {
  const named: HTMLElement[] = [];
  let described: string[] = [];
  holder.tabIndex = -1;
  holder.setAttribute('aria-hidden', 'true');
  const stop = standFor(holder, draft);
  return {
    /** `about` is the id of more words about the value. */
    update(about?: string | false) {
      for (const name of [...passedOn, ...more]) describe(draft, name, holder.getAttribute(name));
      if (draft.disabled !== holder.matches(':disabled')) draft.disabled = !draft.disabled;
      describe(draft, 'aria-required', holder.required ? 'true' : '');
      describe(draft, 'aria-invalid', String(holder.getAttribute('aria-invalid') === 'true'));
      const own = ['aria-labelledby', 'aria-label'].find((name) =>
        holder.getAttribute(name)?.trim(),
      );
      const labels = Array.from(holder.labels!);
      for (const one of labels)
        if (!one.id) {
          one.id = partId('draft-label');
          named.push(one);
        }
      describe(draft, 'aria-label', own === 'aria-label' ? holder.ariaLabel : '');
      describe(
        draft,
        'aria-labelledby',
        own === 'aria-labelledby'
          ? holder.getAttribute(own)
          : own
            ? ''
            : labels.map(({ id }) => id).join(' '),
      );
      // Leaves alone the message of a problem, which adds itself.
      const others = (draft.getAttribute('aria-describedby') ?? '')
        .split(' ')
        .filter((id) => id && !described.includes(id));
      described = (holder.getAttribute('aria-describedby') ?? '').split(' ').filter(Boolean);
      if (about) described.push(about);
      describe(draft, 'aria-describedby', [...new Set([...described, ...others])].join(' '));
    },
    dispose() {
      stop();
      for (const one of named) one.removeAttribute('id');
      holder.removeAttribute('tabindex');
      holder.removeAttribute('aria-hidden');
    },
  };
}
