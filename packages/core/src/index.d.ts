/** Enhance every component under a root. To load only some of them, see `@forma-ui/core/behaviors`. */
export function enhance(root?: Document | Element | ShadowRoot): () => void;

export { notify, type NotifyOptions, type NotifyTone } from './toast.js';
