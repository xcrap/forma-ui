import { made, starting } from '../enhance.js';
import { placeBeside } from '../overlay-origin.js';
import { attachTips } from '../tips.js';
import { word } from '../words.js';
import { bindSuggest, matching } from './suggest.js';

// A page containing only other components never requests the editor engine.
export function enhanceEditor(root) {
  let disposed = false;
  let unmount;
  const content = root.querySelector('[data-part="document"]');
  if (!content) return () => {};

  /** Show which kind of block holds the cursor; the engine only reports inline marks. */
  function describe() {
    const selection = root.ownerDocument.getSelection();
    const start = selection?.anchorNode;
    const inside = start && start !== content && content.contains(start);
    const element = inside
      ? start.nodeType === Node.ELEMENT_NODE
        ? start
        : start.parentElement
      : content.firstElementChild;
    const within = (selector) => {
      const match = element?.closest(selector);
      return Boolean(match && content.contains(match) && match !== content);
    };
    const nearest = element?.closest('ul, ol');
    const blocks = {
      heading: within('h1, h2, h3, h4, h5, h6'),
      paragraph: within('p'),
      list: within('ul') && nearest.localName === 'ul',
      ordered: within('ol') && nearest.localName === 'ol',
      quote: within('blockquote'),
    };
    for (const [format, pressed] of Object.entries(blocks))
      root
        .querySelector('[data-format="' + format + '"]')
        ?.setAttribute('aria-pressed', String(pressed));
    content.toggleAttribute(
      'data-empty',
      content.children.length <= 1 &&
        !content.textContent.trim() &&
        !content.querySelector('li, blockquote, hr'),
    );
  }

  function watchBlocks() {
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
    const existing = root.querySelector('textarea[data-part="value"]');
    const source = existing ?? made(root.ownerDocument.createElement('textarea'));
    if (!existing) {
      source.dataset.part = 'value';
      root.append(source);
    }
    if (!source.value) source.value = content.innerHTML;
    source.setAttribute(
      'aria-label',
      word(root, 'sourceLabel', {
        field: content.getAttribute('aria-label') || word(root, 'documentLabel'),
      }),
    );
    source.readOnly = false;
    source.hidden = false;
    root.setAttribute('data-editor-unavailable', '');
    root.dispatchEvent(new CustomEvent('fui:editor-error', { bubbles: true }));
    unmount = () => {
      source.defaultValue = source.value;
      source.readOnly = true;
      source.hidden = true;
      root.removeAttribute('data-editor-unavailable');
    };
  }
  const engine = import('./editor-engine.js')
    .then(({ mountEditor }) => {
      if (disposed) return;
      const unmountEngine = mountEditor(root, {
        word,
        placeBeside,
        bindSuggest,
        matching,
        made,
      });
      const stopWatching = watchBlocks();
      const toolbar = root.querySelector('[data-part="toolbar"]');
      // A name can start with the letters on the button: "H2 – Heading level 2".
      const label = (button) => button.getAttribute('aria-label').replace(/^\S.{0,7} – /, '');
      const stopTips = toolbar && attachTips(toolbar, { label });
      unmount = () => {
        stopTips?.();
        stopWatching();
        unmountEngine();
      };
    })
    .catch(() => {
      if (!disposed) editSource();
    });
  starting(engine);
  return () => {
    disposed = true;
    unmount?.();
  };
}
