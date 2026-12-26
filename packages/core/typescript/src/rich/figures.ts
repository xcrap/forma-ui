// The element, its text and what a chart wrote over it. Shared, because two charts can fill the same.
const filled = new WeakMap<HTMLElement, { node: Text; own: string; text: string }>();

/** The words of an element: its first text, so that a unit or an icon beside it stays. */
function textOf(element: HTMLElement) {
  const { NodeFilter } = element.ownerDocument.defaultView!;
  const walker = element.ownerDocument.createTreeWalker(element, NodeFilter.SHOW_TEXT);
  while (walker.nextNode())
    if ((walker.currentNode as Text).data.trim()) return walker.currentNode as Text;
  return element.appendChild(element.ownerDocument.createTextNode(''));
}

/**
 * Elements of the page that say the point which is read: `data-chart-label` its name, and
 * `data-chart-value` its number, or that of the series it names. They stand in the figure of the
 * chart or in the element that `data-readout-target` names, and have their own text back afterwards.
 *
 * Only the letters of a text are changed and never the elements, so React and other scripts can go
 * on writing there. What they write in the meantime is the text that comes back.
 */
export function figuresOf(root: HTMLElement) {
  const used = new Set<HTMLElement>();
  function put(element: HTMLElement, text: string) {
    const node = textOf(element);
    const before = filled.get(element);
    const own = before?.node === node && node.data === before.text ? before.own : node.data;
    // The spaces around the words keep it apart from what stands beside it.
    node.data = own.replace(/^(\s*)[^]*?(\s*)$/, (_, before, after) => before + text + after);
    filled.set(element, { node, own, text: node.data });
    used.add(element);
  }
  function restore() {
    for (const element of used) {
      const { node, own, text } = filled.get(element)!;
      if (node.data === text) node.data = own;
    }
    used.clear();
  }
  function fill(label: string, valueOf: (name: string) => string | undefined) {
    const { readoutTarget } = root.dataset;
    const other =
      readoutTarget &&
      (root.getRootNode() as Document | ShadowRoot).getElementById?.(readoutTarget);
    for (const holder of [root, other]) {
      if (!holder) continue;
      const wanted = '[data-chart-label], [data-chart-value]';
      for (const element of [holder, ...holder.querySelectorAll<HTMLElement>(wanted)]) {
        const { chartLabel, chartValue } = element.dataset;
        if (chartLabel !== undefined) put(element, label);
        // React writes an attribute without a value as "true".
        else if (chartValue !== undefined)
          put(element, valueOf(chartValue === 'true' ? '' : chartValue) ?? '\u2013');
      }
    }
  }
  return { fill, restore };
}
