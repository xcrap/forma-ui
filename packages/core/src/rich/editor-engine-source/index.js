import { Schema, DOMParser, DOMSerializer } from 'prosemirror-model';
import { EditorState } from 'prosemirror-state';
import { EditorView } from 'prosemirror-view';
import { schema as basic } from 'prosemirror-schema-basic';
import {
  addListNodes,
  wrapInList,
  splitListItem,
  sinkListItem,
  liftListItem,
} from 'prosemirror-schema-list';
import { history, undo, redo } from 'prosemirror-history';
import {
  inputRules,
  wrappingInputRule,
  textblockTypeInputRule,
  undoInputRule,
} from 'prosemirror-inputrules';
import { keymap } from 'prosemirror-keymap';
import {
  baseKeymap,
  chainCommands,
  lift,
  newlineInCode,
  setBlockType,
  toggleMark,
  wrapIn,
} from 'prosemirror-commands';
import { listsFromWord } from './word-lists.js';

// Limit paste and serialization to the same formatting vocabulary as the toolbar.
const schema = new Schema({
  nodes: addListNodes(basic.spec.nodes.remove('image'), 'paragraph block*', 'block'),
  marks: basic.spec.marks.remove('link'),
});
const { nodes, marks } = schema;
// The innermost ancestor of the given types, so a nested list answers for itself.
function enclosing(state, ...types) {
  const { $from } = state.selection;
  for (let depth = $from.depth; depth > 0; depth--) {
    if (types.includes($from.node(depth).type)) return $from.node(depth).type;
  }
}
// Pressing the control of an active block returns it to plain text, as the marks do.
const toggle = (active, off, on) => (state, dispatch) =>
  (active(state) ? off : on)(state, dispatch);
const list = (type) =>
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
const operations = {
  bold: toggleMark(marks.strong),
  italic: toggleMark(marks.em),
  code: toggleMark(marks.code),
  heading: toggle(
    ({ selection }) =>
      selection.$from.parent.type === nodes.heading && selection.$from.parent.attrs.level === 2,
    setBlockType(nodes.paragraph),
    setBlockType(nodes.heading, { level: 2 }),
  ),
  paragraph: setBlockType(nodes.paragraph),
  list: list(nodes.bullet_list),
  ordered: list(nodes.ordered_list),
  quote: toggle(
    (state) => Boolean(enclosing(state, nodes.blockquote)),
    lift,
    wrapIn(nodes.blockquote),
  ),
  lift,
  undo,
  redo,
};
export function mountEditor(root) {
  const content = root.querySelector('[data-part="document"]');
  const field = root.querySelector('textarea[data-part="value"]');
  if (!content) return () => {};
  const doc = root.ownerDocument;
  const life = new AbortController();
  const { signal } = life;
  const parser = DOMParser.fromSchema(schema);
  // A textarea can carry saved markup as inert text, including in server rendering.
  // Schema parsing strips unrecognized nodes and attributes before any are mounted.
  const template = doc.createElement('template');
  if (field?.defaultValue) template.innerHTML = field.defaultValue;
  const initial = parser.parse(field?.defaultValue ? template.content : content);
  const keys = {
    'Mod-b': operations.bold,
    'Mod-i': operations.italic,
    'Mod-e': operations.code,
    'Mod-Alt-0': operations.paragraph,
    'Mod-Alt-2': operations.heading,
    'Mod-Shift-7': operations.ordered,
    'Mod-Shift-8': operations.list,
    'Mod-z': undo,
    'Shift-Mod-z': redo,
    'Mod-y': redo,
    Enter: splitListItem(nodes.list_item),
    'Shift-Enter': breakLine,
    Tab: sinkListItem(nodes.list_item),
    'Shift-Tab': liftListItem(nodes.list_item),
  };
  const markdown = [
    inputRules({
      rules: [
        textblockTypeInputRule(/^(#{1,6})\s$/, nodes.heading, (match) => ({
          level: match[1].length,
        })),
        wrappingInputRule(/^\s*>\s$/, nodes.blockquote),
        wrappingInputRule(/^\s*[-*]\s$/, nodes.bullet_list),
        wrappingInputRule(/^(\d+)\.\s$/, nodes.ordered_list, (match) => ({
          order: Number(match[1]),
        })),
      ],
    }),
    keymap({ Backspace: undoInputRule }),
  ];
  const historyPlugin = history();
  const keysPlugin = keymap(keys);
  const baseKeysPlugin = keymap(baseKeymap);
  const plugins = () => [
    historyPlugin,
    ...(root.hasAttribute('data-markdown') ? markdown : []),
    keysPlugin,
    baseKeysPlugin,
  ];
  const createState = (document) =>
    EditorState.create({
      doc: document,
      plugins: plugins(),
    });
  const editor = new EditorView(
    { mount: content },
    {
      state: createState(initial),
      attributes: {
        role: 'textbox',
        'aria-multiline': 'true',
        'aria-label': content.getAttribute('aria-label') || 'Rich text',
      },
      transformPastedHTML: (html) =>
        listsFromWord(html, (markup) =>
          new doc.defaultView.DOMParser().parseFromString(markup, 'text/html'),
        ),
      dispatchTransaction(transaction) {
        editor.updateState(editor.state.apply(transaction));
        updateToolbar();
        if (transaction.docChanged) synchronize(true);
      },
    },
  );
  function html() {
    const wrapper = doc.createElement('div');
    wrapper.append(
      DOMSerializer.fromSchema(schema).serializeFragment(editor.state.doc.content, {
        document: doc,
      }),
    );
    return wrapper.innerHTML;
  }
  function synchronize(changed) {
    const value = html();
    if (field) field.value = value;
    const count = root.querySelector('[data-part="word-count"]');
    if (count) {
      const text = editor.state.doc.textBetween(0, editor.state.doc.content.size, ' ', ' ').trim();
      const words = text ? text.split(/\s+/u).length : 0;
      count.textContent = words + (words === 1 ? ' word' : ' words');
    }
    if (changed)
      root.dispatchEvent(
        new CustomEvent('ui:editor-change', { bubbles: true, detail: { html: value } }),
      );
  }
  function updateToolbar() {
    const { state } = editor;
    const marksAtCursor = state.storedMarks || state.selection.$from.marks();
    const markButtons = { bold: marks.strong, italic: marks.em, code: marks.code };
    for (const button of root.querySelectorAll('[data-format]')) {
      const action = button.dataset.format;
      const mark = markButtons[action];
      if (mark) {
        const { from, to, empty } = state.selection;
        const pressed = empty
          ? Boolean(mark.isInSet(marksAtCursor))
          : state.doc.rangeHasMark(from, to, mark);
        button.setAttribute('aria-pressed', String(pressed));
      }
      button.disabled = !operations[action]?.(state);
    }
  }
  root.addEventListener(
    'mousedown',
    (event) => {
      if (event.target.closest('[data-format]')) event.preventDefault();
    },
    { signal },
  );
  root.addEventListener(
    'click',
    (event) => {
      const button = event.target.closest('[data-format]');
      if (!button) return;
      operations[button.dataset.format]?.(editor.state, editor.dispatch);
      editor.focus();
    },
    { signal },
  );
  const form = field?.form ?? root.closest('form');
  let resetTimer;
  form?.addEventListener(
    'reset',
    (event) => {
      clearTimeout(resetTimer);
      resetTimer = setTimeout(() => {
        if (event.defaultPrevented) return;
        editor.updateState(createState(initial));
        synchronize(true);
        updateToolbar();
      }, 0);
    },
    { signal },
  );
  const config = new MutationObserver((changes) => {
    if (changes.some((change) => change.type === 'attributes'))
      editor.updateState(editor.state.reconfigure({ plugins: plugins() }));
    synchronize(false);
    updateToolbar();
  });
  config.observe(root, { attributes: true, attributeFilter: ['data-markdown'], childList: true });
  root.setAttribute('data-ready', '');
  synchronize(false);
  updateToolbar();
  return () => {
    clearTimeout(resetTimer);
    config.disconnect();
    life.abort();
    const document = DOMSerializer.fromSchema(schema).serializeFragment(editor.state.doc.content, {
      document: doc,
    });
    editor.destroy();
    content.replaceChildren(document);
    root.removeAttribute('data-ready');
  };
}
