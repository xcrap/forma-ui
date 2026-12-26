/**
 * Put a node before another one, or at the end. What is open, running or focused in it stays so in
 * browsers that can move a node without taking it out of the page.
 */
export function moveNode(parent: Element, node: Node, before: Node | null = null) {
  if (
    parent.moveBefore &&
    node.isConnected &&
    parent.isConnected &&
    node.ownerDocument === parent.ownerDocument
  )
    parent.moveBefore(node, before);
  else parent.insertBefore(node, before);
}
