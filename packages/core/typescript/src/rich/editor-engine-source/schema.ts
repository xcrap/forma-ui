import type { MarkSpec, NodeSpec, ParseRule, Node as PMNode } from 'prosemirror-model';
import { Schema } from 'prosemirror-model';
import { schema as basic } from 'prosemirror-schema-basic';
import { addListNodes } from 'prosemirror-schema-list';

export interface Format {
  name: string;
  label: string;
  icon?: string;
  keys?: string;
  isParagraph: boolean;
  attributes: Record<string, string>;
  attribute?: string;
  classes: string[];
}
export type Formats = ReadonlyMap<string, Format>;

/** The address of a link, or nothing for one that could run a script. */
export function address(href: string) {
  try {
    const { protocol } = new URL(href, 'https://localhost');
    return /^(https?|mailto|tel):$/.test(protocol) ? href : '';
  } catch {
    return '';
  }
}
const link: MarkSpec = {
  attrs: { href: {} },
  inclusive: false,
  parseDOM: [
    {
      tag: 'a[href]',
      getAttrs(element) {
        const href = address(element.getAttribute('href')!);
        return href ? { href } : false;
      },
    },
  ],
  toDOM: ({ attrs }) => ['a', { href: attrs.href }, 0],
};
/** A mark without attributes. Older markup can have other elements for it. */
const plain = (tag: string, ...rules: ParseRule[]): MarkSpec => ({
  parseDOM: [{ tag }, ...rules],
  toDOM: () => [tag, 0],
});

const inStyle = /(?:^|;)\s*text-align\s*:\s*(?:-webkit-|-moz-)?([a-z]+)/i;
/** Every side a text can be on, or null for anything else that markup says. */
export function sideIn(value: string | null | undefined) {
  const side = String(value).trim().toLowerCase();
  return /^(start|end|left|right|center|justify)$/.test(side) ? side : null;
}
// On a table and a picture this attribute places the box, not the text.
const placesText = 'p, h1, h2, h3, h4, h5, h6, div, center, td, th, tr';
/**
 * Where the text of a block stands. It is read from the attribute, because a strict
 * Content-Security-Policy leaves `style` empty in markup. What is around a block counts as well, as
 * it does for a browser.
 */
function alignmentOf(block: HTMLElement) {
  for (let node: HTMLElement | null = block; node; node = node.parentElement) {
    if (node.matches('[data-part="document"]')) return null;
    const side =
      sideIn(inStyle.exec(node.getAttribute('style')!)?.[1]) ??
      sideIn(node.getAttribute('data-align')) ??
      sideIn(node.matches(placesText) ? node.getAttribute('align') : null) ??
      (node.localName === 'center' ? 'center' : null);
    if (side) return side;
  }
  return null;
}

// The library starts components by the first of these names, and its scripts look for the others.
const attributeName = /^data-(?!(?:fui|part|format|align|made|mounted|pm-.*)$)[a-z][a-z\d-]*$/;
// One key and at least one more to hold, or a letter could not be typed any more.
const shortcut = /^((Mod|Shift|Alt|Control|Meta)\+)+[^+\s]+$/;
/**
 * The formats of the page, from `<datalist data-part="formats">`. In the HTML each is a class or a
 * data attribute, and nothing else. Only a list beside the text counts: one inside it came with it.
 */
export function formatsOf(root: HTMLElement) {
  const own = new Map<string, Format>();
  for (const option of root.querySelectorAll<HTMLOptionElement>(
    ':scope > [data-part="formats"] > option',
  )) {
    const { value: name, label, dataset } = option;
    const classes = (dataset.class ?? name).trim().split(/\s+/);
    const { attribute, keys } = dataset;
    if (!/^\S+$/.test(name) || !classes[0] || !attributeName.test(attribute ?? 'data-name')) {
      console.warn(
        'Forma UI: a format of an editor needs a name without spaces, and a class or a data- ' +
          'attribute that is not one of ours.',
        option,
      );
      continue;
    }
    own.set(name, {
      name,
      label,
      icon: dataset.icon,
      keys: shortcut.test(keys!) ? keys : undefined,
      isParagraph: dataset.type === 'paragraph',
      attributes: attribute ? { [attribute]: name } : { class: classes.join(' ') },
      attribute,
      classes: attribute ? [] : classes,
    });
  }
  return own;
}
/** The formats that an element has. Of `note` and `note note-info`, only the longer one counts. */
function formatsIn(element: HTMLElement, formats: Format[]) {
  const found = formats.filter(({ name, attribute, classes }) =>
    attribute
      ? element.getAttribute(attribute) === name
      : classes.every((one) => element.classList.contains(one)),
  );
  const isPart = ({ classes }: Format, other: Format) =>
    classes.length > 0 &&
    classes.length < other.classes.length &&
    classes.every((one) => other.classes.includes(one));
  return found.filter((format) => !found.some((other) => isPart(format, other)));
}
/** The name of a mark of the page in the schema, where it cannot meet one of ours. */
export const markOf = (name: string) => 'own ' + name;

/*
  What is not in here is left out of what someone pastes and of what is saved. A format that is not
  in the toolbar is in here all the same, or saved text would lose it.
*/
export function schemaFor(own: Formats) {
  const base = basic.spec.nodes.remove('image');
  const paragraphs = [...own.values()].filter(({ isParagraph }) => isParagraph);
  const words = [...own.values()].filter(({ isParagraph }) => !isParagraph);
  const optional = { default: null, validate: 'string|null' };
  /** A block that keeps where its text stands. A strict policy allows a script to write that. */
  const aligned = (spec: NodeSpec) => ({
    ...spec,
    attrs: { ...spec.attrs, align: optional },
    parseDOM: spec.parseDOM!.map((rule) => ({
      ...rule,
      getAttrs: (element: HTMLElement) => ({ ...rule.attrs, align: alignmentOf(element) }),
    })),
    toDOM(node: PMNode): [string, { style: string | null }, 0] {
      const { align } = node.attrs;
      return [
        (spec.toDOM!(node) as readonly [string, ...unknown[]])[0],
        { style: align && 'text-align: ' + align },
        0,
      ];
    },
  });
  const heading = aligned(base.get('heading')!);
  const plainParagraph = aligned(base.get('paragraph')!);
  const [{ getAttrs }] = plainParagraph.parseDOM;
  const paragraph: NodeSpec = {
    ...plainParagraph,
    attrs: { ...plainParagraph.attrs, look: optional },
    parseDOM: [
      {
        tag: 'p',
        getAttrs: (element) => ({
          ...getAttrs(element),
          look: formatsIn(element, paragraphs)[0]?.name ?? null,
        }),
      },
      // Older editors write a line as a div. One that only holds text is a paragraph.
      {
        tag: 'div, center',
        getAttrs: (element) =>
          alignmentOf(element) && !element.querySelector<HTMLElement>(blocks)
            ? getAttrs(element)
            : false,
      },
    ],
    toDOM(node) {
      const [tag, attributes, hole] = plainParagraph.toDOM(node);
      return [tag, { ...own.get(node.attrs.look)?.attributes, ...attributes }, hole];
    },
  };
  // A mark of the page and the highlight are around all others, so each of them runs through a link
  // or a bold word in one piece.
  let marks = basic.spec.marks.update('link', link).addToStart('highlight', plain('mark'));
  for (const format of [...words].reverse())
    marks = marks.addToStart(markOf(format.name), {
      parseDOM: [
        {
          tag: 'span',
          // One element can have several of them.
          consuming: false,
          getAttrs: (span) => formatsIn(span, words).includes(format) && null,
        },
      ],
      toDOM: () => ['span', format.attributes, 0],
    });
  return new Schema({
    nodes: addListNodes(
      base.update('paragraph', paragraph).update('heading', heading),
      'paragraph block*',
      'block',
    ),
    marks: marks.append({
      strike: plain(
        's',
        { tag: 'del' },
        { tag: 'strike' },
        { style: 'text-decoration=line-through' },
      ),
      underline: plain('u'),
    }),
  });
}
const blocks = 'p, div, center, h1, h2, h3, h4, h5, h6, ul, ol, li, dl, table, blockquote, pre, hr';
