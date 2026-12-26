import type { Command, EditorState } from 'prosemirror-state';
import type {
  Schema,
  NodeType,
  Attrs,
  ResolvedPos,
  MarkType,
  Node as PMNode,
} from 'prosemirror-model';
import type { Formats } from './schema.js';
import {
  chainCommands,
  lift,
  newlineInCode,
  setBlockType,
  splitBlockAs,
  toggleMark,
  wrapIn,
} from 'prosemirror-commands';
import { closeHistory, redo, undo } from 'prosemirror-history';
import { liftListItem, wrapInList } from 'prosemirror-schema-list';
import { AllSelection, Selection } from 'prosemirror-state';
import { markOf } from './schema.js';

// Pressing the control of an active block returns it to plain text, as the marks do.
const toggle =
  (active: (state: EditorState) => boolean, off: Command, on: Command): Command =>
  (state, dispatch) =>
    (active(state) ? off : on)(state, dispatch);

/** Where the selection starts in the text. The one of a whole document is around all of it. */
const startOf = ({ doc, selection }: EditorState) =>
  selection instanceof AllSelection ? Selection.atStart(doc).$from : selection.$from;

/** What the tools of an editor do, with the formats of its page. */
export function commandsFor({ nodes, marks }: Schema, own: Formats) {
  // The innermost ancestor of the given types, so a nested list answers for itself.
  function enclosing(state: EditorState, ...types: NodeType[]) {
    const start = startOf(state);
    for (let depth = start.depth; depth > 0; depth--) {
      if (types.includes(start.node(depth).type)) return start.node(depth).type;
    }
  }
  const list = (type: NodeType) =>
    toggle(
      (state) => enclosing(state, nodes.bullet_list, nodes.ordered_list) === type,
      liftListItem(nodes.list_item),
      wrapInList(type),
    );
  // A new line in the same paragraph. Code keeps its lines as plain text.
  const breakLine = chainCommands(newlineInCode, (state, dispatch) => {
    dispatch?.(state.tr.replaceSelectionWith(nodes.hard_break.create()).scrollIntoView());
    return true;
  });
  /** Another kind of block, aligned as each one was before. */
  const block =
    (type: NodeType, attrs?: Attrs): Command =>
    (state, dispatch) => {
      const { $from, from, to } = state.selection;
      const as = ({ attrs: { align = null } }: PMNode) => ({ ...attrs, align });
      const works = setBlockType(type, as($from.parent))(state);
      if (works) dispatch?.(state.tr.setBlockType(from, to, type, as).scrollIntoView());
      return works;
    };
  const plain = block(nodes.paragraph);
  const heading = (level: number) =>
    toggle(
      ({ selection }) =>
        selection.$from.parent.type === nodes.heading &&
        selection.$from.parent.attrs.level === level,
      plain,
      block(nodes.heading, { level }),
    );
  /** Text at the start is as it would be anyway, so nothing is written for it. */
  const align =
    (side: string | null): Command =>
    (state, dispatch) => {
      const { from, to } = state.selection;
      const { tr } = state;
      let works = false;
      state.doc.nodesBetween(from, to, (node, at) => {
        if (!node.type.spec.attrs?.align) return;
        works = true;
        if (node.attrs.align !== side) tr.setNodeAttribute(at, 'align', side);
      });
      if (works) dispatch?.(tr.scrollIntoView());
      return works;
    };
  // After a line in the middle comes another one in the middle. A style of the page is for the
  // paragraph that has it, as a heading is.
  const newBlock = splitBlockAs(
    ({ attrs }, atEnd) =>
      atEnd && attrs.align && { type: nodes.paragraph, attrs: { align: attrs.align } },
  );
  /** The marks that a toolbar has only when it names them. The others do without a button too. */
  const extras = { strike: marks.strike, underline: marks.underline, highlight: marks.highlight };
  const markButtons: Record<string, MarkType> = {
    bold: marks.strong,
    italic: marks.em,
    code: marks.code,
    ...extras,
  };
  const operations: Record<string, Command> = {
    bold: toggleMark(marks.strong),
    italic: toggleMark(marks.em),
    code: toggleMark(marks.code),
    strike: toggleMark(marks.strike),
    underline: toggleMark(marks.underline),
    highlight: toggleMark(marks.highlight),
    'align-start': align(null),
    'align-center': align('center'),
    'align-end': align('end'),
    'align-justify': align('justify'),
    heading: heading(2),
    subheading: heading(3),
    paragraph: plain,
    list: list(nodes.bullet_list),
    ordered: list(nodes.ordered_list),
    quote: toggle(
      (state) => Boolean(enclosing(state, nodes.blockquote)),
      lift,
      wrapIn(nodes.blockquote),
    ),
    codeblock: setBlockType(nodes.code_block),
    rule(state: EditorState, dispatch: Parameters<Command>[1]) {
      dispatch?.(state.tr.replaceSelectionWith(nodes.horizontal_rule.create()).scrollIntoView());
      return true;
    },
    lift,
    undo,
    redo,
  };

  // The styles of text: a paragraph has one of them at a time.
  const styles: Record<string, Command> = {
    paragraph: plain,
    heading: block(nodes.heading, { level: 2 }),
    subheading: block(nodes.heading, { level: 3 }),
    quote: wrapIn(nodes.blockquote),
    codeblock: setBlockType(nodes.code_block),
  };
  for (const { name, isParagraph } of own.values()) {
    if (!isParagraph) {
      markButtons[name] = marks[markOf(name)];
      operations[name] = toggleMark(markButtons[name]);
      continue;
    }
    styles[name] = block(nodes.paragraph, { look: name });
    operations[name] = toggle((state) => styleOf(state) === name, plain, styles[name]);
  }
  /** The style of the first line in the selection. A heading that has no name here is `h4`. */
  function styleOf(state: EditorState): string {
    const start = startOf(state);
    const { type, attrs } = start.parent;
    if (type === nodes.heading)
      return (
        ({ 2: 'heading', 3: 'subheading' } as Record<number, string>)[attrs.level] ??
        'h' + attrs.level
      );
    if (type === nodes.code_block) return 'codeblock';
    if (attrs.look) return attrs.look;
    return isQuoted(start) ? 'quote' : 'paragraph';
  }
  const isQuoted = (at: ResolvedPos) => at.depth > 1 && at.node(-1).type === nodes.blockquote;
  /** Whether the text is in a block of this kind, for the tools that say so. */
  function isIn(state: EditorState, name: string) {
    if (own.get(name)?.isParagraph) return styleOf(state) === name;
    const { type, attrs } = startOf(state).parent;
    const around = {
      list: [nodes.bullet_list, nodes.ordered_list],
      ordered: [nodes.ordered_list, nodes.bullet_list],
      quote: [nodes.blockquote],
    }[name];
    if (around) return enclosing(state, ...around) === around[0];
    return {
      paragraph: type === nodes.paragraph && !attrs.look,
      heading: type === nodes.heading,
      subheading: type === nodes.heading && attrs.level === 3,
    }[name];
  }
  /** One style in place of another. That can take several steps, and one undo takes all back. */
  const become =
    (name: string): Command =>
    (state, dispatch) => {
      const { $from, $to } = state.selection;
      // Several lines can still need it when the first one has it already.
      if (styleOf(state) === name && (name === 'quote' || $from.sameParent($to))) return false;
      const { tr } = state;
      let now = state;
      const run = (command: Command) =>
        command(now, (part) => {
          for (const step of part.steps) tr.step(step);
          now = now.apply(part);
        });
      if (isQuoted($from)) run(lift);
      if (name === 'quote') run(plain);
      if (!run(styles[name]) && name === 'quote') return false;
      if (!tr.docChanged) return false;
      // Two quick choices would be one step otherwise.
      dispatch?.(closeHistory(tr).scrollIntoView());
      return true;
    };
  return { operations, extras, markButtons, breakLine, newBlock, styles, styleOf, isIn, become };
}
