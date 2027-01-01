import { resolve } from 'node:path';
import { transform } from 'esbuild';
import postcss from 'postcss';
import selectorParser from 'postcss-selector-parser';
import { buildStyles } from '../packages/tailwind/build.mjs';
import { requiredComponent } from '../packages/tailwind/select.mjs';
import { browsers } from './build-forma.mjs';

// Parse selectors once when we release Forma. The native executable only evaluates
// positive checks against the names in a project. Negative selectors remain literal.
// A group is [original or null, ...branches]. Preserve its original specificity
// when CSS nesting, :is or :has makes that depend on the strongest branch.
function group(tree, preserve) {
  const branches = tree.nodes.map((selector) => {
    const parts = [];
    for (const node of selector.nodes) {
      // Unlike standalone CSS, the native build knows which behaviors can create hints.
      const component =
        node.type === 'attribute' && node.attribute === 'data-part' && node.value === 'tip'
          ? '$tips'
          : requiredComponent(node);
      if (component) parts.push([component, node.toString()]);
      else if (node.type === 'pseudo' && [':has', ':is', ':where'].includes(node.value))
        parts.push([node.value, group(node, node.value !== ':where')]);
      else if (typeof parts.at(-1) === 'string') parts[parts.length - 1] += node.toString();
      else parts.push(node.toString());
    }
    return parts;
  });
  return [preserve && tree.nodes.length > 1 ? tree.nodes.map(String).join(',') : null, ...branches];
}

// Private registrations and the matching resets that Tailwind emits for older browsers.
// Never discard a public token or a registration that several families can read.
const registrations = new Map(
  Object.entries({
    '--_stroke': 'select',
    '--_frame-bar': 'table-frame',
    '--_frame-bar-opacity': 'table-frame',
    '--_frame-tools': 'table-frame',
    '--_beyond': 'pillbox',
    '--_bar-radius': 'chart',
    '--_bar-width': 'chart',
    '--_frame-display': 'action-bar',
    '--_frame-opacity': 'action-bar',
    '--_frame-transform': 'action-bar',
    '--_frame-time': 'action-bar',
    '--_none': 'gallery',
    '--_navbar-shut': 'navbar',
    '--_slider-lag': 'slider',
    '--_slider-low-lag': 'slider',
    '--_level': 'hold-button',
    '--_knob-set': 'knob',
    '--_knob-lag': 'knob',
    '--_knob-now': 'knob',
    '--_knob-at': 'knob',
    '--_rail-open': 'contents-rail',
    '--_rail-grow': 'contents-rail',
    '--_timer-edge': 'timer',
    '--_timer-close': 'timer',
    '--_swipe-pull': 'swipe-list',
    '--_swipe-take': 'swipe-list',
    '--_swipe-tile': 'swipe-list',
    '--_swipe-gap': 'swipe-list',
    '--_dial-at': 'dial',
    '--_dial-was': 'dial',
    '--_dial-lit': 'dial',
    '--_dial-rest': 'dial',
    '--_dial-glow': 'dial',
    '--_card-rest': 'card-stack',
    '--_card-front': 'card-stack',
    '--_card-aside': 'card-stack',
    '--_card-small': 'card-stack',
    '--_card-low': 'card-stack',
  }),
);

function conditionalHead(rule, head) {
  let owners;
  if (rule.name === 'property') owners = [registrations.get(rule.params)];
  else if (head === '@position-try --_dropdown-wide') owners = ['dropdown'];
  else if (head === '*,::before,::after,::backdrop' || head === ':root,:host')
    owners = rule.nodes.map(({ prop }) => registrations.get(prop));
  // A combined reset must survive intact when any owner is present.
  return owners?.length && owners.every(Boolean)
    ? [head, ...Array.from(new Set(owners), (owner) => [[owner, head]])]
    : head;
}

function rules(node) {
  return node.nodes.flatMap((rule) => {
    if (rule.type === 'comment') return [];
    if (!rule.nodes) return [rule.toString() + ';'];
    const nested = rule.nodes.some((child) => child.nodes);
    let head;
    if (rule.type === 'atrule') head = '@' + rule.name + (rule.params ? ' ' + rule.params : '');
    else if (rule.selector.includes('data-'))
      head = group(selectorParser().astSync(rule.selector), nested);
    else head = rule.selector;
    // Most rules only contain declarations. Store those as one minified string.
    const body = nested ? rules(rule) : rule.nodes.map(String).join(';');
    return [[typeof head === 'string' ? conditionalHead(rule, head) : head, body]];
  });
}

export async function stylesheet() {
  const { css } = buildStyles({
    all: true,
    standalone: true,
    output: resolve('packages/core/forma.css'),
  });
  const assets = new Set();
  const linked = css.replace(/url\('\.\/(.*?)'\)/g, (_, file) => {
    if (!/^[\w./-]+$/.test(file) || file.includes('..')) throw new Error('Bad asset: ' + file);
    assets.add(file);
    return "url('./forma-assets/" + file + "')";
  });
  // Only remove whitespace. Some value optimizations rewrite calc() across units.
  const { code } = await transform(linked, {
    loader: 'css',
    target: browsers,
    minifyWhitespace: true,
    legalComments: 'none',
  });
  const names = Array.from(code.matchAll(/\[data-fui=["']?([\w-]+)/g), ([, name]) => name);
  const knownParts = new Set(
    Array.from(code.matchAll(/\[data-part=["']?([\w-]+)/g), ([, name]) => name),
  );
  return { rules: rules(postcss.parse(code)), assets, names, knownParts };
}
