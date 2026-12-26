/** An element that is a part of a component. */
export function part<K extends keyof HTMLElementTagNameMap>(
  doc: Document,
  tag: K,
  name: string,
  text = '',
) {
  const element = doc.createElement(tag);
  element.dataset.part = name;
  element.textContent = text;
  return element;
}
