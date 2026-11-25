export function enhanceSlider(root) {
  const range = root.querySelector('input[type="range"]');
  if (!range) return () => {};
  const output = root.querySelector('output');
  const tree = root.getRootNode();
  const originalText = range.getAttribute('aria-valuetext');
  let suppliesText = false;
  function update() {
    const min = Number(range.min || 0);
    const max = Number(range.max || 100);
    const fraction = max > min ? (range.valueAsNumber - min) / (max - min) : 0;
    range.style.setProperty('--ui-slider-fill', Math.max(0, Math.min(1, fraction)) * 100 + '%');
    const text = range.value + (root.dataset.unit || '');
    if (output && output.value !== text) output.value = text;
    if (root.dataset.unit) {
      range.setAttribute('aria-valuetext', text);
      suppliesText = true;
    } else if (suppliesText) {
      if (originalText == null) range.removeAttribute('aria-valuetext');
      else range.setAttribute('aria-valuetext', originalText);
      suppliesText = false;
    }
  }
  function reset(event) {
    if (event.target === range.form) queueMicrotask(update);
  }
  const observer = new MutationObserver(update);
  observer.observe(range, { attributes: true, attributeFilter: ['min', 'max', 'step', 'value'] });
  observer.observe(root, { attributes: true, attributeFilter: ['data-unit'] });
  range.addEventListener('input', update);
  root.addEventListener('ui:refresh', update);
  tree.addEventListener('reset', reset, true);
  update();
  return () => {
    observer.disconnect();
    range.removeEventListener('input', update);
    root.removeEventListener('ui:refresh', update);
    tree.removeEventListener('reset', reset, true);
  };
}
