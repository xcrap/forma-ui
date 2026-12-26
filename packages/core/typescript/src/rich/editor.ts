import { formScope } from '../form-scope.js';
import { enhanceDropdown } from '../dropdown.js';
import { made, share, starting } from '../enhance.js';
import { placeBeside } from '../overlay-origin.js';
import { attachTips, keysOf } from '../tips.js';
import { clearProblem, hasWords, requireWords, showProblem, standFor } from '../validation.js';
import { word } from '../words.js';
import { bindSuggest, matching } from './suggest.js';

/** A name can start with the letters on the button: "H2 – Heading level 2". */
const labelOf = (button: HTMLElement) =>
  (button.getAttribute('aria-label') ?? button.textContent).trim().replace(/^\S.{0,7} – /, '');
/** What the engine needs of the library. The page has loaded all of it already. */
const library = {
  word,
  placeBeside,
  bindSuggest,
  matching,
  made,
  share,
  enhanceDropdown,
  keysOf,
  labelOf,
};

let count = 0;
/** Writes only a difference, because validation.js follows these attributes as well. */
function put(element: HTMLElement, name: string, value: string | null | undefined) {
  if (element.getAttribute(name) === value) return;
  if (value === null) element.removeAttribute(name);
  else element.setAttribute(name, value!);
}

/**
 * The textarea is the control of the form, so its label, its hint, its rules and `disabled` are
 * native. The text box is what people see of it: it takes the focus and says the same. That works
 * from the start, before the code of the editor is there.
 */
function connect(root: HTMLElement, content: HTMLElement, field: HTMLTextAreaElement | null) {
  const life = new AbortController();
  const { signal } = life;
  const wasReadOnly = field?.readOnly;
  let described: string[] = [];
  function sync() {
    const off = field
      ? field.matches(':disabled')
      : Boolean(root.closest<HTMLFieldSetElement>('fieldset:disabled'));
    put(content, 'aria-disabled', off ? 'true' : null);
    // From then on the editor sees to that itself.
    if (off && !root.hasAttribute('data-ready')) put(content, 'contenteditable', 'false');
    if (!field) return;
    // Markup has it read-only, so without a script no rule holds a form back that nobody can fix.
    const locked = root.hasAttribute('data-readonly');
    if (field.readOnly !== locked) field.readOnly = locked;
    put(content, 'aria-required', field.required ? 'true' : null);
    put(content, 'aria-invalid', field.getAttribute('aria-invalid'));
    // Leaves alone the message of a problem, which adds itself.
    const idsOf = (element: HTMLElement) =>
      element.getAttribute('aria-describedby')?.split(/\s+/) ?? [];
    const others = idsOf(content).filter((id) => !described.includes(id));
    described = idsOf(field);
    put(content, 'aria-describedby', [...new Set([...described, ...others])].join(' ') || null);
  }
  const scope = formScope(root, field ?? root, sync);
  signal.addEventListener('abort', scope.dispose);
  const observer = new MutationObserver(sync);
  observer.observe(root, { attributeFilter: ['data-readonly'] });
  signal.addEventListener('abort', () => observer.disconnect());
  if (!field) {
    sync();
    return { stop: () => life.abort() };
  }
  observer.observe(field, { attributeFilter: ['required', 'aria-invalid', 'aria-describedby'] });
  if (field.labels.length && !content.hasAttribute('aria-labelledby')) {
    for (const label of field.labels) label.id ||= 'fui-editor-label-' + ++count;
    content.setAttribute('aria-labelledby', Array.from(field.labels, ({ id }) => id).join(' '));
  }
  // A label presses its control, also one that is hidden.
  field.addEventListener('click', () => content.focus(), { signal });

  // A form that is sent before the editor has started has the text all the same, unless the text
  // box is still empty because the saved one is only in the textarea.
  const text = hasWords(content.innerHTML);
  if (text && !hasWords(field.value) && field.value === field.defaultValue)
    field.value = field.defaultValue = content.innerHTML.trim();
  if (text || !hasWords(field.value))
    content.addEventListener(
      'input',
      () => {
        if (!root.hasAttribute('data-ready')) field.value = content.innerHTML;
      },
      { signal },
    );
  sync();
  requireWords(root, field, signal);
  const release = standFor(field, content);
  return {
    /** The textarea itself is what people see from now on. */
    show() {
      const wrong = field.getAttribute('aria-invalid') === 'true' && !field.validity.valid;
      const focused = content.contains((root.getRootNode() as Document | ShadowRoot).activeElement);
      clearProblem(field);
      release();
      field.hidden = false;
      if (focused) field.focus();
      if (wrong) showProblem(field, { focus: false });
    },
    stop() {
      life.abort();
      release();
      field.readOnly = wasReadOnly!;
      field.hidden = true;
    },
  };
}

// A page containing only other components never requests the editor engine.
export function enhanceEditor(root: HTMLElement) {
  let disposed = false;
  let unmount: (() => void) | undefined;
  const content = root.querySelector<HTMLElement>('[data-part="document"]')!;
  if (!content) return () => {};
  const field = root.querySelector<HTMLTextAreaElement>('textarea[data-part="value"]');
  const bound = connect(root, content, field);

  /** Whether there is only the placeholder to read. */
  function describe() {
    content.toggleAttribute(
      'data-empty',
      content.children.length <= 1 &&
        !content.textContent.trim() &&
        !content.querySelector<HTMLElement>('li, blockquote, hr'),
    );
  }

  function watchText() {
    const life = new AbortController();
    const { signal } = life;
    root.ownerDocument.addEventListener('selectionchange', describe, { signal });
    root.addEventListener('fui:editor-change', describe, { signal });
    describe();
    return () => {
      life.abort();
      content.removeAttribute('data-empty');
    };
  }

  function editSource() {
    const source = field ?? made(root.ownerDocument.createElement('textarea'));
    if (!field) {
      source.dataset.part = 'value';
      root.append(source);
    }
    if (!source.value) source.value = content.innerHTML;
    const label = field?.labels[0]?.textContent.replace(/\s*\*\s*$/, '').trim();
    const named = label || content.getAttribute('aria-label');
    source.setAttribute(
      'aria-label',
      word(root, 'sourceLabel', { field: named || word(root, 'documentLabel') }),
    );
    root.setAttribute('data-editor-unavailable', '');
    bound.show?.();
    root.dispatchEvent(new CustomEvent('fui:editor-error', { bubbles: true }));
    unmount = () => {
      source.defaultValue = source.value;
      if (!field) source.hidden = source.readOnly = true;
      root.removeAttribute('data-editor-unavailable');
    };
  }
  const engine = import('./editor-engine.js')
    .then(({ mountEditor }) => {
      if (disposed) return;
      function run() {
        const unmountEngine = mountEditor(root, library);
        const stopWatching = watchText();
        const toolbar = root.querySelector<HTMLElement>('[data-part="toolbar"]');
        const stopTips = toolbar && attachTips(toolbar, { label: labelOf });
        return () => {
          stopTips?.();
          stopWatching();
          unmountEngine();
        };
      }
      let stop = run();
      // What an editor can hold is settled when it starts, so other formats need another start.
      const formats = new MutationObserver(() => {
        stop();
        stop = run();
      });
      const list = root.querySelector<HTMLElement>(':scope > [data-part="formats"]');
      const whole = { attributes: true, childList: true, characterData: true, subtree: true };
      if (list) formats.observe(list, whole);
      unmount = () => {
        formats.disconnect();
        stop();
      };
    })
    .catch(() => {
      if (!disposed) editSource();
    });
  starting(engine);
  return () => {
    disposed = true;
    unmount?.();
    bound.stop();
  };
}
