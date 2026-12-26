/** An element that is a part of a component. */
export function part(doc, tag, name, text = '') {
  const element = doc.createElement(tag);
  element.dataset.part = name;
  element.textContent = text;
  return element;
}
