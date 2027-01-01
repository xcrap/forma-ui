import postcss from 'postcss';
import selectorParser from 'postcss-selector-parser';

// Some rules target generated parts without a component selector. Only narrow parts
// unique to a family. Shared parts, such as a tooltip or an error, always survive.
const dateParts = new Set([
  'calendar-trigger',
  'date-surface',
  'date-text',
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

// The native compiler uses the same conditions when preparing its embedded styles.
export const groups = {
  // The tick and its spoken words. A button also shows them after its work, with data-done-tick.
  // Both scanners request tooltip for copy buttons. Input groups also create copy feedback at
  // runtime, even without an explicit copy button.
  $copy: ['button', 'hold-button', 'tooltip', 'input-group'],
  $dates: ['date-picker', 'datetime-picker', 'calendar', 'time-picker'],
  $directions: ['calendar', 'carousel', 'kanban'],
  $floating: [
    'autocomplete',
    'color-picker',
    'date-picker',
    'resizable',
    'select-menu',
    'table',
    'tags-input',
    'time-picker',
  ],
  $tips: [
    'tooltip',
    'hold-button',
    'input-group',
    'composer',
    'segmented',
    'editor',
    'sidebar',
    'swipe-list',
  ],
  $menus: ['dropdown', 'context'],
  // Whatever rolls its text to the next one, with roll.ts.
  $rolls: ['chart', 'knob', 'rolling-number', 'rolling-text', 'timer'],
  $steps: ['table', 'resizable'],
  $uploads: ['composer', 'file-upload'],
  $surfaces: ['popover', 'hover-card', 'context', 'composer'],
};
const owners = new Map(
  Object.entries({
    submenu: '$menus',
    'direction-icon': '$directions',
    roll: '$rolls',
    steps: '$steps',
    'count-words': 'field',
    reveal: 'password-input',
    dropzone: 'file-upload',
    files: 'file-upload',
    file: '$uploads',
    surface: '$surfaces',
    'rail-tip': 'sidebar',
    viewer: 'gallery',
  }),
);
export function requiredComponent(node) {
  if (node.type !== 'attribute') return;
  if (node.attribute === 'data-away') return 'gallery';
  if (node.attribute === 'data-chart-value') return 'chart';
  if (node.attribute === 'data-file-list') return 'file-picker';
  if (node.attribute === 'data-clear-files') return 'composer';
  if (node.attribute === 'data-rolling') return '$rolls';
  if (node.attribute === 'data-hide-below') return 'table';
  if (node.attribute === 'data-sticky') return 'table';
  if (node.attribute === 'data-tick') return '$copy';
  if (['data-typed', 'data-typed-ready', 'data-range'].includes(node.attribute)) return '$dates';
  if (node.operator !== '=') return;
  if (node.attribute === 'role' && node.value === 'tooltip') return 'tooltip';
  if (node.attribute === 'data-placement' && node.value === 'floating') return '$floating';
  if (node.attribute === 'data-format' && ['iso', 'system'].includes(node.value)) return '$dates';
  if (node.attribute === 'data-for' && node.value === 'action-bar') return 'action-bar';
  if (node.attribute === 'data-for' && node.value === 'copy') return '$copy';
  if (node.attribute === 'data-fui') return node.value;
  if (node.attribute === 'data-part')
    return dateParts.has(node.value) ? '$dates' : owners.get(node.value);
}

/**
 * Remove only impossible branches. :where has zero specificity, whereas :is, :has
 * and CSS nesting inherit the strongest branch, even one that never matches.
 * Never reason about a negative or structural condition such as :not or :nth-child.
 */
function selectors(names) {
  const keys = new Set(names);
  for (const [key, owners] of Object.entries(groups)) {
    if (owners.some((owner) => names.has(owner))) keys.add(key);
  }
  function possible(node) {
    const required = requiredComponent(node);
    if (required) return keys.has(required);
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
    if (!rule.selector.includes('data-')) return;
    const tree = selectorParser().astSync(rule.selector);
    const nested = rule.nodes.some((child) => child.nodes);
    if (!keep(tree, !nested)) rule.remove();
    else rule.selector = tree.toString();
  };
}

/** Preserve the cascade and nested states in the selected component styles. */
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
