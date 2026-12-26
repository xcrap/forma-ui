import { bindSuggestions } from './suggestions.js';
import { updateInput } from './shared.js';

export function enhanceAutocomplete(root: HTMLElement) {
  const input = root.querySelector<HTMLInputElement>('input[list], input[data-list]');
  // The browser must not offer the list as well, so its name waits here. A page that was saved and
  // shown again only has it here.
  if (input?.dataset.list) input.setAttribute('list', input.dataset.list);
  const nativeList = input?.list;
  if (!nativeList) return () => {};
  input.dataset.list = nativeList.id;
  const controller = new AbortController();
  const managed = [
    'role',
    'list',
    'aria-expanded',
    'aria-autocomplete',
    'aria-controls',
    'aria-activedescendant',
  ];
  const original = managed.map((attr) => [attr, input.getAttribute(attr)] as const);
  input.removeAttribute('list');
  const suggestions = bindSuggestions(root, input, {
    nativeList,
    label: () => input.labels![0],
    signal: controller.signal,
    // Firefox leaves the ones that cannot be chosen out of `options`.
    options: () => Array.from(nativeList.querySelectorAll('option')),
    isKnown: (text, all) => all.some((option) => option.value === text),
    isCurrent: (option) => option.value === input.value,
    create: (text) => (root.hasAttribute('data-create') ? text : ''),
    pick(option, value) {
      // A page that does something else with a choice keeps it out of the input.
      const event = new CustomEvent(option ? 'fui:autocomplete-select' : 'fui:create', {
        bubbles: true,
        cancelable: true,
        detail: option ? { value, label: option.label || value } : { value },
      });
      if (root.dispatchEvent(event)) updateInput(input, value);
      suggestions.close();
    },
  });
  return () => {
    suggestions.dispose();
    controller.abort();
    for (const [attr, value] of original) {
      // The page has given its list another id by now.
      if (attr === 'list' && input.hasAttribute(attr)) continue;
      if (value === null) input.removeAttribute(attr);
      else input.setAttribute(attr, value);
    }
    delete input.dataset.list;
  };
}
