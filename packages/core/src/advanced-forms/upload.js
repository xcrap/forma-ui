import { bindFiles } from './files.js';

export function enhanceUpload(root) {
  const input = root.querySelector('input[type="file"]');
  const zone = root.querySelector('[data-part="dropzone"]');
  const list = root.querySelector('[data-part="files"]');
  if (!input || !zone || !list) return () => {};
  root.setAttribute('data-enhanced', '');
  const stop = bindFiles(root, {
    input,
    zone,
    list,
    status: root.querySelector('[data-part="status"]'),
  });
  return () => {
    stop();
    root.removeAttribute('data-enhanced');
  };
}
