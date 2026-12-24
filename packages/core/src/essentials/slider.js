import { formScope } from '../advanced-forms/shared.js';

export function enhanceSlider(root) {
  const range = root.querySelector('input[type="range"]');
  if (!range) return () => {};
  const output = root.querySelector('output');
  const originalText = range.getAttribute('aria-valuetext');
  let suppliesText = false;
  function update() {
    const min = Number(range.min || 0);
    const max = Number(range.max || 100);
    const fraction = max > min ? (range.valueAsNumber - min) / (max - min) : 0;
    range.style.setProperty('--ui-slider-fill', Math.max(0, Math.min(1, fraction)) * 100 + '%');
    // A page that knows the value as a time or a price puts its own words in `detail.text`.
    const detail = { value: range.valueAsNumber, text: range.value + (root.dataset.unit || '') };
    root.dispatchEvent(new CustomEvent('ui:format', { bubbles: true, detail }));
    const text = String(detail.text);
    if (output && output.value !== text) output.value = text;
    if (root.dataset.unit || text !== range.value) {
      range.setAttribute('aria-valuetext', text);
      suppliesText = true;
    } else if (suppliesText) {
      if (originalText == null) range.removeAttribute('aria-valuetext');
      else range.setAttribute('aria-valuetext', originalText);
      suppliesText = false;
    }
  }
  const observer = new MutationObserver(update);
  observer.observe(range, { attributes: true, attributeFilter: ['min', 'max', 'step', 'value'] });
  observer.observe(root, { attributes: true, attributeFilter: ['data-unit'] });
  const scope = formScope(root, range, update);
  range.addEventListener('input', update, scope.options);
  update();
  return () => {
    observer.disconnect();
    scope.dispose();
  };
}
