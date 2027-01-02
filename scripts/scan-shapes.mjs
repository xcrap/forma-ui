// Files that are damaged, or hard to read. Reading one that is eight times as long must take about
// eight times as long, not sixty-four.
const react = "from 'formafui/react';";
const fill = (text, size, before = '', after = '') =>
  before + text.repeat(Math.ceil(size / text.length)) + after;

/** The file, and a function that makes its text with about this many characters. */
export const shapes = [
  ['comment.html', (size) => fill('<!-- ', size)],
  ['comment-tags.html', (size) => fill('<!--<b ', size)],
  ['blade.html', (size) => fill('{{-- ', size, '<!-- a -->')],
  ['twig.html', (size) => fill('{# ', size, '<!-- a -->')],
  ['ruby.html', (size) => fill('<%<b>', size, '<!-- a -->')],
  ['script.html', (size) => fill('<script "<b>" ', size, '<!-- a -->')],
  ['style.html', (size) => fill('<style ', size, '<!-- a -->')],
  ['data.js', (size) => fill('data: {', size, '', 'fui: "card"')],
  ['keys.js', (size) => fill('data: { fui: a ', size)],
  ['dots.html', (size) => fill('data-fui.', size)],
  ['spaces.html', (size) => fill(' ', size, 'data-fui')],
  ['spaces.js', (size) => fill(' ', size, 'data-fui attr(')],
  ['template.js', (size) => fill("'a' ", size, 'node.dataset.fui = pick(`', '`)')],
  ['list.js', (size) => fill('import{//', size, `import {Tabs} ${react}`)],
  ['imports.js', (size) => fill(`import{/* import{Card}${react}`, size)],
  ['backslashes.js', (size) => fill('\\', size, 'data-fui')],
  ['tags.js', (size) => fill(' /* <b ', size, '<p data-fui="card">')],
  [
    'conditions.php',
    (size) => fill('<?php if a end ', size, '<p data-fui="card" id="a"><p id="a">'),
  ],
  [
    'branches.php',
    (size) => fill('<?php if ($a): ?><p data-fui="card" id="a"><?php endif ?>', size),
  ],
  [
    'targets.html',
    (size) => {
      let text = `<script>${'a'.repeat(size / 2)}</script>`;
      for (let at = 0; text.length < size; at++)
        text += `<button data-fui="button" data-dialog-open="id${at}">`;
      return text;
    },
  ],
  [
    'icons.jsx',
    (size) => {
      let text = `import { SelectMenu } ${react}\n`;
      for (let at = 0; text.length < size; at++)
        text += `const list${at} = [{ icon: 'nope' }];<SelectMenu options={list${at}} />\n`;
      return text;
    },
  ],
];

/**
 * Compares a text with one of eight times the size, by what `read` says that each took. The machine
 * does other work, too, so the shortest of a few times counts.
 */
export function growth(make, read) {
  const [short, long] = [make(60_000), make(480_000)];
  let [first, second] = [Infinity, Infinity];
  for (let round = 0; round < 20; round++) {
    first = Math.min(first, read(short));
    second = Math.min(second, read(long));
    if (second < first * 16) break;
  }
  return second / first;
}
