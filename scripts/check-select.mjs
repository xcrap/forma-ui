import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import postcss from 'postcss';
import { expand } from '../packages/tailwind/detect.mjs';
import { select } from '../packages/tailwind/select.mjs';
import * as behaviors from '../packages/core/src/behaviors.js';
import { javascript } from './fui-javascript.mjs';

const button = new Set(['button']);
const cases = `
@layer fui.components {
  [data-fui], [data-fui="editor"] { @apply box-border; }
  [data-fui=button]:not([data-fui=editor] *) { @apply inline-flex; }
  [data-fui=editor]:has([data-fui=button]) { @apply grid; }
  [data-fui=button]:has(> [data-fui=editor], > svg) { @apply relative; }
  :where([data-fui="kanban"], [data-fui=button]) {
    &:is(:focus-visible, :hover) { color: var(--fui-accent); }
    @media (pointer: coarse) { &[aria-busy] { @apply cursor-wait; } }
  }
  :is(#heavy[data-fui=chart], [data-fui=button]) { opacity: 1; }
  :is(:where([data-fui=chart]), [data-fui=button]) { opacity: 0.9; }
  #heavy[data-fui=chart], [data-fui=button] { & > svg { @apply block; } }
  @media print { [data-fui=editor] { @apply hidden; } }
  [data-part=tip] { --_value: 'a,{b}'; }
}`;
const filtered = select(cases, button);
assert.match(filtered, /\[data-fui\] \{ @apply box-border;/);
assert.ok(filtered.includes(':not([data-fui=editor] *)'));
assert.ok(filtered.includes(':has(> [data-fui=editor], > svg)'));
assert.ok(!filtered.includes('@apply grid'));
assert.ok(!filtered.includes('kanban'));
assert.ok(filtered.includes('&:is(:focus-visible, :hover)'));
assert.ok(filtered.includes('@media (pointer: coarse) { &[aria-busy] { @apply cursor-wait; } }'));
assert.ok(filtered.includes(':is(#heavy[data-fui=chart], [data-fui=button])'));
assert.ok(filtered.includes(':is(:where([data-fui=chart]), [data-fui=button])'));
assert.ok(filtered.includes('#heavy[data-fui=chart], [data-fui=button] { & > svg'));
assert.ok(!filtered.includes('@media print'));
assert.ok(filtered.includes("--_value: 'a,{b}'"));

const core = new URL('../packages/core/styles/', import.meta.url);
const read = (file) => readFileSync(new URL(file, core), 'utf8');
const css = Array.from(read('../tailwind/index.css').matchAll(/@import '(.+?)';/g), ([, file]) =>
  read(file),
).join('\n');
const small = select(css, button);
assert.doesNotMatch(small, /data-fui=['"](?:chart|kanban|date-picker|editor)['"]/);
assert.match(small, /\[data-fui='button'\]/);
assert.match(small, /\[aria-busy='true'\]/);
assert.match(small, /@media \(forced-colors: active\)/);
assert.ok(small.length < css.length / 5);
const picker = select(css, expand(['date-picker']));
assert.match(picker, /\[data-fui='calendar'\]/);
assert.match(picker, /\[data-part='month-header'\]/);
assert.match(picker, /\[data-part='picker-footer'\]/);

// With all components present there should be no change to selectors, declarations or their order.
const all = new Set(Array.from(css.matchAll(/data-fui='([^']+)'/g), ([, name]) => name));
const original = postcss.parse(css);
original.walkComments((comment) => {
  if (!comment.text.startsWith('!')) comment.remove();
});
assert.equal(select(css, all) === original.toString(), true, 'Full component cascade');

// The fui command finds the script of every component that has one, also of two that share a file.
const { entries } = await javascript();
const names = Object.values(behaviors).flatMap((list) =>
  Array.isArray(list)
    ? list.flatMap(([selector]) => /^\[data-fui="([\w-]+)"\]$/.exec(selector)?.[1] ?? [])
    : [],
);
assert.ok(names.length > 50, 'The components with a script were found');
for (const name of names) {
  const list = behaviors[entries[name]?.slice(2, -3)];
  const own = list?.some(([selector]) => selector.includes(`[data-fui="${name}"]`));
  assert.ok(own, `${name} starts with ${entries[name]}, which does not know it`);
}
console.log(`Selective CSS passed for ${all.size} component names and shared rules.`);
