import type { ValidatedControl } from './validation.js';

/**
 * Bind derived views to form reset, React prop updates, values that the browser brings back, a
 * control or a fieldset around it that is switched on or off, and the widget's lifecycle. `others`
 * are more controls to watch, like the end of a range. After a reset, refresh gets true.
 */
export function formScope(
  root: Element,
  control: HTMLElement & { readonly form?: HTMLFormElement | null },
  refresh: (reset?: boolean) => void,
  others: readonly ValidatedControl[] = [],
) {
  const controller = new AbortController();
  const options = { signal: controller.signal };
  root.addEventListener(
    'fui:refresh',
    (event) => {
      if (event.target === root) refresh();
    },
    options,
  );
  root.getRootNode().addEventListener(
    'reset',
    (event) => {
      if (event.target !== control.form) return;
      // The values are restored after this event, and a click runs microtasks before that.
      setTimeout(() => {
        if (!controller.signal.aborted && !event.defaultPrevented) refresh(true);
      });
    },
    { ...options, capture: true },
  );
  // After the Back button Chrome fills a form in without an event, when the page has loaded.
  root.ownerDocument.defaultView!.addEventListener('pageshow', () => refresh(), options);
  const observer = new MutationObserver(() => refresh());
  for (const node of new Set([control, ...others])) {
    observer.observe(node, { attributeFilter: ['disabled', 'readonly'] });
    for (
      let set: HTMLFieldSetElement | null | undefined = node.closest('fieldset');
      set;
      set = set.parentElement?.closest('fieldset')
    )
      observer.observe(set, { attributeFilter: ['disabled'] });
  }
  controller.signal.addEventListener('abort', () => observer.disconnect());
  return { options, dispose: () => controller.abort() };
}

/** Run now and once more after the page, which can put the old text back when it refuses this one. */
export const onInput = (
  input: ValidatedControl,
  render: () => void,
  options: { signal: AbortSignal },
) =>
  input.addEventListener(
    'input',
    () => {
      render();
      setTimeout(() => options.signal.aborted || render());
    },
    options,
  );
