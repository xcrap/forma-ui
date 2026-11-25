// A page containing only other components never requests the editor engine.
export function enhanceEditor(root) {
  let disposed = false;
  let unmount;
  const content = root.querySelector('[data-part="document"]');
  if (!content) return () => {};

  function editSource() {
    const existing = root.querySelector('textarea[data-part="value"]');
    const source = existing ?? root.ownerDocument.createElement('textarea');
    if (!existing) {
      source.dataset.part = 'value';
      root.append(source);
    }
    if (!source.value) source.value = content.innerHTML;
    source.setAttribute(
      'aria-label',
      (content.getAttribute('aria-label') || 'Rich text') + ' · HTML source',
    );
    source.readOnly = false;
    source.hidden = false;
    root.setAttribute('data-editor-unavailable', '');
    root.dispatchEvent(new CustomEvent('ui:editor-error', { bubbles: true }));
    unmount = () => {
      source.defaultValue = source.value;
      source.readOnly = true;
      source.hidden = true;
      root.removeAttribute('data-editor-unavailable');
    };
  }
  import('./editor-engine.js')
    .then(({ mountEditor }) => {
      if (!disposed) unmount = mountEditor(root);
    })
    .catch(() => {
      if (!disposed) editSource();
    });
  return () => {
    disposed = true;
    unmount?.();
  };
}
