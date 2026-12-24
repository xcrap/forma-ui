import {
  Children,
  cloneElement,
  createElement,
  Fragment,
  isValidElement,
  type CSSProperties,
  type ReactElement,
  type ReactNode,
} from 'react';
import * as components from '@forma-ui/react';
import { renderToStaticMarkup } from 'react-dom/server';
import type { Knob } from '../styling';

/** What the reader set, as CSS, by the name of the variable. */
export type KnobValues = Readonly<Record<string, string>>;

/* Values. Everything that ends up in a style passes `accept`, whether typed, dragged or linked. */

const colorTokens = {
  text: ['text', 'muted', 'accent', 'on-accent', 'info', 'success', 'warning', 'danger'],
  border: [
    'border',
    'control-border',
    'control-strong',
    'accent',
    'info-solid',
    'success-solid',
    'warning-solid',
    'danger-solid',
  ],
  bg: [
    'accent',
    'accent-soft',
    'subtle',
    'info-solid',
    'info-soft',
    'success-soft',
    'warning-soft',
    'danger-soft',
  ],
};
const allColors = new Set(Object.values(colorTokens).flat());

/** Theme colors that suit a variable. They follow light, dark and the look, which a hex cannot. */
export function tokensFor({ name }: Knob) {
  if (/-(text|color|ink)$/.test(name)) return colorTokens.text;
  return /-(border|line|rule|focus)$/.test(name) ? colorTokens.border : colorTokens.bg;
}
export const tokenLabel = (token: string) => {
  // The `bg` at the end says nothing: a swatch stands beside the name.
  const words = token === 'bg' ? 'page' : token.replace(/-bg$/, '').replaceAll('-', ' ');
  return words[0].toUpperCase() + words.slice(1);
};

export const shadows = [
  { key: 'none', label: 'None', css: 'none' },
  { key: 'sm', label: 'Small', css: 'var(--fui-shadow-sm)' },
  { key: 'md', label: 'Medium', css: 'var(--fui-shadow)' },
  { key: 'lg', label: 'Large', css: 'var(--fui-shadow-lg)' },
] as const;

const inPixels = (knob: Knob) => /px$/.test(knob.sample.trim());
const round = (value: number, places = 4) => Number(value.toFixed(places));

/** The number behind a plain value, in px for a length and ms for a time. */
export function toNumber(kind: Knob['kind'], css: string): number | undefined {
  const [, digits, unit] = css.trim().match(/^(-?\d*\.?\d+)([a-z%]*)$/i) ?? [];
  if (!digits) return undefined;
  const number = Number(digits);
  if (kind === 'number') return unit ? undefined : number;
  if (kind === 'time') return unit === 'ms' ? number : unit === 's' ? number * 1000 : undefined;
  if (kind !== 'length') return undefined;
  if (unit === 'px' || (!unit && number === 0)) return number;
  return unit === 'rem' ? round(number * 16) : undefined;
}

export function rangeOf(knob: Knob) {
  const sample = toNumber(knob.kind, knob.sample) ?? 16;
  const min = knob.min ?? 0;
  const max = knob.max ?? Math.max(min + 1, Math.ceil(sample * 2));
  const span = max - min;
  const step = knob.step ?? (knob.kind === 'time' ? 10 : span <= 4 ? (span <= 1 ? 0.01 : 0.1) : 1);
  return { min, max, step };
}

/** A number on the slider, written the way the stylesheet would. */
export function toCss(knob: Knob, value: number) {
  const { min, max, step } = rangeOf(knob);
  const snapped = round(min + Math.round((value - min) / step) * step);
  const number = Math.min(max, Math.max(min, snapped));
  if (knob.kind === 'number') return String(number);
  if (knob.kind === 'time') return number + 'ms';
  if (!number) return '0px';
  return inPixels(knob) ? number + 'px' : number / 16 + 'rem';
}

/** Text from outside, such as an address or a field, as a safe value. Undefined when it is none. */
export function accept(knob: Knob, text: string): string | undefined {
  const value = text.trim().toLowerCase();
  if (knob.kind === 'color') {
    if (allColors.has(value)) return `var(--fui-${value})`;
    const [, hex] = value.match(/^#?([0-9a-f]{6})$/) ?? [];
    return hex && '#' + hex;
  }
  if (knob.kind === 'shadow') return shadows.find(({ key }) => key === value)?.css;
  const unit = { length: 'px', time: 'ms', number: '' }[knob.kind];
  const number = toNumber(knob.kind, value) ?? toNumber(knob.kind, value + unit);
  return number === undefined || !Number.isFinite(number) ? undefined : toCss(knob, number);
}

/** The short form of a value, as an address carries it. `accept` reads it back. */
export function brief(knob: Knob, css: string) {
  if (knob.kind === 'shadow') return shadows.find((shadow) => shadow.css === css)?.key ?? 'none';
  if (knob.kind === 'color') return css.replace(/^var\(--fui-(.*)\)$/, '$1').replace('#', '');
  const unit = { length: 'px', time: 'ms', number: '' }[knob.kind];
  return (toNumber(knob.kind, css) ?? 0) + unit;
}

/* Where the variables go: on the component itself, in the source as well as on the stage. */

const pascal = (id: string) => id.replace(/(^|-)(\w)/g, (_, __, letter) => letter.toUpperCase());
const exported: Record<string, readonly string[]> = {
  command: ['CommandPalette'],
  context: ['ContextMenu'],
  radio: ['RadioGroup'],
  toast: ['ToastRegion'],
  select: ['Select', 'SelectMenu'],
  'select-menu': ['SelectMenu'],
};
type Props = { children?: ReactNode; style?: CSSProperties; 'data-fui'?: string };

const withStyle = (element: ReactElement<Props>, values: KnobValues) =>
  cloneElement(element, { style: { ...element.props.style, ...values } as CSSProperties });

/** Replaces one element of a sample. The others stay the very same objects. */
function replace(node: ReactNode, old: ReactElement, next: ReactElement): ReactNode {
  if (node === old) return next;
  if (Array.isArray(node)) {
    const items = node.map((item) => replace(item, old, next));
    return items.some((item, index) => item !== node[index]) ? items : node;
  }
  if (!isValidElement<Props>(node)) return node;
  const children = replace(node.props.children, old, next);
  if (children === node.props.children) return node;
  return Array.isArray(children)
    ? cloneElement(node, undefined, ...children)
    : cloneElement(node, undefined, children);
}

function find(node: ReactNode, wanted: (element: ReactElement<Props>) => boolean) {
  const found: ReactElement<Props>[] = [];
  Children.forEach(node, (child) => {
    if (!isValidElement<Props>(child)) return;
    if (wanted(child)) found.push(child);
    else found.push(...find(child.props.children, wanted));
  });
  return found;
}

const probe = '--fui-knob-probe';
export type Target = {
  /** The sample with these variables set on it. */
  dress: (values: KnobValues) => ReactElement;
  /** Child by child from the root of the rendered sample to the element that carries them. */
  path: readonly number[];
};

/** Which rendered element carries the variables, when they reach the component from there. */
function pathOf(element: ReactElement, id: string) {
  const template = document.createElement('template');
  template.innerHTML = renderToStaticMarkup(element, { identifierPrefix: 'sample-' });
  const carrier = template.content.querySelector(`[style*="${probe}"]`);
  // A toast is not there yet. Its region is, and hands the variables on.
  const component = `[data-fui="${CSS.escape(id)}"], [data-fui="${CSS.escape(id)}-region"]`;
  if (!carrier || !(carrier.matches(component) || carrier.querySelector(component))) return;
  const path: number[] = [];
  for (let node: Element = carrier; ; node = node.parentElement) {
    path.unshift([...(node.parentElement ?? template.content).children].indexOf(node));
    if (!node.parentElement) return path;
  }
}

/**
 * One component in the sample gets the variables itself. Several, such as three switches in a list,
 * inherit them from the element around them, because a page would set them there once.
 */
export function targetIn(sample: ReactElement, id: string): Target {
  const names = exported[id] ?? [pascal(id)];
  const types = new Set<unknown>(
    names.map((name) => (components as Record<string, unknown>)[name]).filter(Boolean),
  );
  const own = find(sample, (node) => types.has(node.type) || node.props['data-fui'] === id);
  const candidates: ((values: KnobValues) => ReactElement)[] = [];
  if (own.length === 1)
    candidates.push((values) => replace(sample, own[0], withStyle(own[0], values)) as ReactElement);
  if (sample.type !== Fragment)
    candidates.push((values) => withStyle(sample as ReactElement<Props>, values));
  // Around parts that have no element in common.
  candidates.push((values) => createElement('div', { style: values as CSSProperties }, sample));
  for (const dress of candidates) {
    const path = pathOf(dress({ [probe]: '1' }), id);
    if (path) return { dress, path };
  }
  return { dress: () => sample, path: [] };
}
