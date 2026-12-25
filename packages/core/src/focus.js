/** The focused element as the tree around `node` sees it. A document only knows a shadow host. */
export const focusedIn = (node) => node.getRootNode().activeElement;

/** A node and all that contains it, also outside its shadow root. */
export function around(node) {
  const path = [];
  for (; node; node = node.parentElement ?? node.getRootNode().host) path.push(node);
  return path;
}
