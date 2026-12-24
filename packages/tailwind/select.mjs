import postcss from 'postcss';
import selectorParser from 'postcss-selector-parser';

// Some rules target generated parts without a component selector. Only narrow parts
// unique to a family. Shared parts, such as a tooltip or an error, always survive.
const dateParts = new Set([
  'calendar-trigger',
  'date-surface',
  'day-notes',
  'days',
  'month',
  'month-header',
  'month-title',
  'pane',
  'picker-body',
  'picker-footer',
  'presets',
  'times',
]);

/**
 * Remove only impossible branches. :where has zero specificity, whereas :is, :has
 * and CSS nesting inherit the strongest branch, even one that never matches.
 * Never reason about a negative or structural condition such as :not or :nth-child.
 */
function selectors(names) {
  const dates = ['date-picker', 'datetime-picker', 'calendar', 'time-picker'].some((name) =>
    names.has(name),
  );
  function possible(node) {
    if (node.type === 'attribute') {
      if (node.attribute === 'data-chart-value') return names.has('chart');
      if (node.operator !== '=') return true;
      if (node.attribute === 'data-fui') return names.has(node.value);
      if (node.attribute === 'data-part' && dateParts.has(node.value)) return dates;
    }
    if (node.type === 'pseudo' && [':where', ':is', ':has'].includes(node.value))
      return keep(node, node.value === ':where');
    return true;
  }
  function keep(list, prune) {
    const unused = list.nodes.filter((selector) => !selector.nodes.every(possible));
    // A parent may still need this whole branch for specificity. Never leave :where() empty.
    if (unused.length === list.nodes.length) return false;
    if (prune) for (const selector of unused) selector.remove();
    return true;
  }
  return (rule) => {
    if (!/data-(?:fui|part|chart-value)/.test(rule.selector)) return;
    const tree = selectorParser().astSync(rule.selector);
    const nested = rule.nodes.some((child) => child.nodes);
    if (!keep(tree, !nested)) rule.remove();
    else rule.selector = tree.toString();
  };
}

/** Keep original source order, including nested states and @apply, for Tailwind to compile. */
export function select(css, names) {
  const root = postcss.parse(css);
  root.walkComments((comment) => {
    if (!comment.text.startsWith('!')) comment.remove();
  });
  root.walkRules(selectors(names));
  function clean(parent) {
    for (const child of [...parent.nodes]) {
      if (!child.nodes) continue;
      clean(child);
      if (child.nodes.length === 0) child.remove();
    }
  }
  clean(root);
  return root.toString();
}
