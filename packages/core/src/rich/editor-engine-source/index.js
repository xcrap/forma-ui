import { Schema, DOMParser, DOMSerializer, Slice } from 'prosemirror-model';
import { EditorState, Plugin } from 'prosemirror-state';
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
import { composing } from '../../composing.js';
import { listsFromWord } from './word-lists.js';

/** The address of a link, or nothing for one that could run a script. */
function address(href) {
  try {
    const { protocol } = new URL(href, 'https://localhost');
    return /^(https?|mailto|tel):$/.test(protocol) ? href : '';
  } catch {
    return '';
  }
}
/** What someone writes into the link field: a domain or an email address will do. */
function completed(text) {
  if (/^[^\s@/]+@[^\s@/]+$/.test(text)) return 'mailto:' + text;
  return address(/^([a-z][a-z\d+.-]*:|[/#?])/i.test(text) ? text : 'https://' + text);
}
const link = {
  attrs: { href: {} },
  inclusive: false,
  parseDOM: [
    {
      tag: 'a[href]',
      getAttrs(element) {
        const href = address(element.getAttribute('href'));
        return href ? { href } : false;
      },
    },
  ],
  toDOM: ({ attrs }) => ['a', { href: attrs.href }, 0],
};
// Limit paste and serialization to the formatting vocabulary of the toolbar and the slash menu.
const schema = new Schema({
  nodes: addListNodes(basic.spec.nodes.remove('image'), 'paragraph block*', 'block'),
  marks: basic.spec.marks.update('link', link),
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
const heading = (level) =>
  toggle(
    ({ selection }) =>
      selection.$from.parent.type === nodes.heading && selection.$from.parent.attrs.level === level,
    setBlockType(nodes.paragraph),
    setBlockType(nodes.heading, { level }),
  );
const operations = {
  bold: toggleMark(marks.strong),
  italic: toggleMark(marks.em),
  code: toggleMark(marks.code),
  heading: heading(2),
  subheading: heading(3),
  paragraph: setBlockType(nodes.paragraph),
  list: list(nodes.bullet_list),
  ordered: list(nodes.ordered_list),
  quote: toggle(
    (state) => Boolean(enclosing(state, nodes.blockquote)),
    lift,
    wrapIn(nodes.blockquote),
  ),
  codeblock: setBlockType(nodes.code_block),
  rule(state, dispatch) {
    dispatch?.(state.tr.replaceSelectionWith(nodes.horizontal_rule.create()).scrollIntoView());
    return true;
  },
  lift,
  undo,
  redo,
};
/** What a slash at the start of a paragraph offers. */
const blocks = ['heading', 'subheading', 'list', 'ordered', 'quote', 'codeblock', 'rule'];

/** The whole link around the cursor, or the selection. */
function linkAt({ doc, selection }) {
  const { $from, from, to, empty } = selection;
  let found;
  doc.nodesBetween($from.start(), $from.end(), (node, at) => {
    const mark = marks.link.isInSet(node.marks);
    if (!mark || at > from || at + node.nodeSize < from) return;
    found = { from: at, to: at + node.nodeSize, href: mark.attrs.href };
  });
  return found && (empty || found.to >= to) ? found : { from, to, href: '' };
}

/*
  Markup is only read in documents that run nothing, and then goes through the schema. A page that
  enforces Trusted Types allows it under this name.
*/
const inert = { createHTML: (markup) => markup };
const policy = globalThis.trustedTypes?.createPolicy('forma-editor', inert) ?? inert;

/** `tools` are the parts of the library that the page has loaded already. */
export function mountEditor(root, { word, placeBeside, bindSuggest, matching, made }) {
  const content = root.querySelector('[data-part="document"]');
  const label = content?.getAttribute('aria-label');
  const name = label || word(root, 'documentLabel');
  const field = root.querySelector('textarea[data-part="value"]');
  if (!content) return () => {};
  // A page that was saved while the editor ran has the marks that hold empty lines open.
  for (const mark of content.querySelectorAll('[class^="ProseMirror-"]')) mark.remove();
  const doc = root.ownerDocument;
  const life = new AbortController();
  const { signal } = life;
  const parser = DOMParser.fromSchema(schema);
  // A textarea can carry saved markup as inert text, including in server rendering.
  // Schema parsing strips unrecognized nodes and attributes before any are mounted.
  function read(markup) {
    const template = doc.createElement('template');
    template.innerHTML = policy.createHTML(markup);
    return parser.parse(template.content);
  }
  /** What a reset goes back to. */
  const initial = field?.defaultValue ? read(field.defaultValue) : parser.parse(content);
  // Someone has written here before: the editor starts again, or the reader came back to the page.
  const kept = field && field.value !== field.defaultValue;
  const keys = {
    'Mod-b': operations.bold,
    'Mod-i': operations.italic,
    'Mod-e': operations.code,
    'Mod-k': () => root.querySelector('[data-format="link"]') && askLink(),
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
  const lengthOf = (node) => node.textBetween(0, node.size ?? node.content.size, '\n').length;
  const limit = () => Number(root.dataset.maxLength) || Infinity;
  // Like the limit of a text field: typing stops there, and a text that is too long can be cut.
  const limitPlugin = new Plugin({
    filterTransaction(transaction, state) {
      if (!transaction.docChanged || limit() === Infinity) return true;
      const length = lengthOf(transaction.doc);
      return length <= limit() || length <= lengthOf(state.doc);
    },
  });
  const plugins = () => [
    limitPlugin,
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
      state: createState(kept ? read(field.value) : initial),
      editable: () => !root.hasAttribute('data-readonly'),
      attributes: () => ({
        role: 'textbox',
        'aria-multiline': 'true',
        'aria-readonly': String(root.hasAttribute('data-readonly')),
        'aria-label': name,
        // Without the caret of a text that can be edited, the keyboard still has to scroll it.
        ...(root.hasAttribute('data-readonly') && { tabindex: '0' }),
      }),
      handleKeyDown: (view, event) => Boolean(slash?.key(event)),
      handlePaste(view, event) {
        const { from, to, empty } = view.state.selection;
        const href = event.clipboardData?.getData('text/plain').trim() ?? '';
        // An address pasted over words makes a link of them.
        if (empty || !/^https?:\/\/\S+$/.test(href) || !address(href)) return false;
        view.dispatch(view.state.tr.addMark(from, to, marks.link.create({ href })));
        return true;
      },
      transformPasted(slice) {
        const { doc: before, selection } = editor.state;
        const { from, to } = selection;
        const room = limit() - lengthOf(before) + before.textBetween(from, to, '\n').length;
        if (lengthOf(slice.content) <= room) return slice;
        let [low, high] = [0, slice.content.size];
        while (low < high) {
          const middle = Math.ceil((low + high) / 2);
          if (lengthOf(slice.content.cut(0, middle)) <= room) low = middle;
          else high = middle - 1;
        }
        return low ? Slice.maxOpen(slice.content.cut(0, low)) : Slice.empty;
      },
      transformPastedHTML: (html) =>
        listsFromWord(html, (markup) =>
          new doc.defaultView.DOMParser().parseFromString(policy.createHTML(markup), 'text/html'),
        ),
      dispatchTransaction(transaction) {
        editor.updateState(editor.state.apply(transaction));
        updateToolbar();
        if (transaction.docChanged) synchronize(true);
        offerBlocks();
      },
      handleDOMEvents: {
        focus: () => void updateToolbar(),
        blur: () => void doc.defaultView.setTimeout(updateToolbar),
      },
    },
  );

  // A slash at the start of an empty paragraph lists the blocks that can go there.
  let slash;
  function offerBlocks() {
    if (!root.hasAttribute('data-slash')) return slash?.hide();
    const { $from, empty } = editor.state.selection;
    const [, query] = /^\/([\p{L}\d ]*)$/u.exec($from.parent.textContent) ?? [];
    if (!empty || query === undefined || $from.parent.type !== nodes.paragraph)
      return slash?.hide();
    slash ??= bindSuggest(root, editor.dom, {
      label: word(root, 'blocksLabel'),
      signal,
      onPick({ block }) {
        const { $from: at } = editor.state.selection;
        editor.dispatch(editor.state.tr.delete(at.start(), at.end()));
        operations[block](editor.state, editor.dispatch);
      },
    });
    const items = blocks.map((block) => ({ block, value: word(root, block + 'Name') }));
    slash.show(matching(items, query), box(editor.coordsAtPos($from.pos)));
  }
  const box = ({ left, right, top, bottom }) => ({
    left,
    right,
    top,
    bottom,
    width: right - left,
    height: bottom - top,
  });
  /** The rectangle around the selected text. */
  function selected() {
    const { from, to } = editor.state.selection;
    const [first, last] = [editor.coordsAtPos(from), editor.coordsAtPos(to, -1)];
    const rows = first.bottom > last.top;
    const edges = editor.dom.getBoundingClientRect();
    return box({
      left: rows ? Math.min(first.left, last.left) : edges.left,
      right: rows ? Math.max(first.right, last.right) : edges.right,
      top: first.top,
      bottom: last.bottom,
    });
  }
  /** Put a surface of the editor beside the selection, on top of everything. */
  function float(surface, above) {
    surface.setAttribute('popover', 'manual');
    if (!surface.matches(':popover-open')) surface.showPopover();
    const { x, y } = placeBeside(surface, selected(), {
      gap: 6,
      cap: '--_cap',
      rtl: doc.defaultView.getComputedStyle(root).direction === 'rtl',
      above,
    });
    surface.style.left = x + 'px';
    surface.style.top = y + 'px';
  }

  // The address of a link is asked for beside its words, which stay marked meanwhile.
  let linkForm;
  function askLink() {
    const { from, to, href } = linkAt(editor.state);
    if (from === to) return true;
    linkForm?.remove();
    linkForm = made(doc.createElement('div'));
    linkForm.dataset.part = 'link-form';
    const field = doc.createElement('input');
    field.type = 'text';
    field.inputMode = 'url';
    field.value = href;
    field.placeholder = 'https://';
    field.autocomplete = 'off';
    field.setAttribute('aria-label', word(root, 'addressLabel'));
    const button = (label, run) => {
      const element = doc.createElement('button');
      element.type = 'button';
      element.textContent = word(root, label);
      element.addEventListener('click', run);
      return element;
    };
    function finish(address) {
      const { tr } = editor.state;
      if (address !== undefined) {
        tr.removeMark(from, to, marks.link);
        if (address) tr.addMark(from, to, marks.link.create({ href: address }));
      }
      linkForm.remove();
      linkForm = undefined;
      doc.defaultView.CSS.highlights?.delete('forma-link');
      editor.dispatch(tr);
      editor.focus();
    }
    function apply() {
      const text = field.value.trim();
      const address = text && completed(text);
      if (text && !address) return field.setAttribute('aria-invalid', 'true');
      finish(address);
    }
    linkForm.append(field, button('linkDoneLabel', apply));
    if (href) linkForm.append(button('linkRemoveLabel', () => finish('')));
    linkForm.addEventListener('keydown', (event) => {
      if (composing(event)) return;
      if (event.key === 'Enter' && event.target === field) apply();
      else if (event.key === 'Escape') finish();
      else return;
      event.preventDefault();
      event.stopPropagation();
    });
    linkForm.addEventListener('focusout', (event) => {
      if (linkForm && event.relatedTarget && !linkForm.contains(event.relatedTarget)) {
        linkForm.remove();
        linkForm = undefined;
        doc.defaultView.CSS.highlights?.delete('forma-link');
      }
    });
    root.append(linkForm);
    float(linkForm);
    const range = doc.createRange();
    const [start, end] = [editor.domAtPos(from), editor.domAtPos(to)];
    range.setStart(start.node, start.offset);
    range.setEnd(end.node, end.offset);
    const { Highlight, CSS } = doc.defaultView;
    if (Highlight) CSS.highlights.set('forma-link', new Highlight(range));
    field.focus();
    field.select();
    updateToolbar();
    return true;
  }
  function html() {
    const wrapper = doc.createElement('div');
    wrapper.append(
      DOMSerializer.fromSchema(schema).serializeFragment(editor.state.doc.content, {
        document: doc,
      }),
    );
    return wrapper.innerHTML;
  }
  let written;
  function synchronize(changed) {
    const value = html();
    if (field) {
      field.value = value;
      written = field.value;
    }
    const count = root.querySelector('[data-part="word-count"]');
    if (count) {
      const text = editor.state.doc.textBetween(0, editor.state.doc.content.size, ' ', ' ').trim();
      count.textContent = word(root, 'wordsLabel', { count: text ? text.split(/\s+/u).length : 0 });
    }
    const letters = root.querySelector('[data-part="character-count"]');
    if (letters) {
      const length = lengthOf(editor.state.doc);
      letters.textContent = limit() === Infinity ? length : length + ' / ' + limit();
      letters.toggleAttribute('data-near', length >= limit() * 0.9);
    }
    if (changed)
      root.dispatchEvent(
        new CustomEvent('fui:editor-change', { bubbles: true, detail: { html: value } }),
      );
  }
  function updateToolbar() {
    const { state } = editor;
    const marksAtCursor = state.storedMarks || state.selection.$from.marks();
    const markButtons = { bold: marks.strong, italic: marks.em, code: marks.code };
    for (const button of root.querySelectorAll('[data-format]')) {
      const action = button.dataset.format;
      // A button of the page, which knows by itself what it does.
      if (!action) {
        button.disabled = !editor.editable;
        continue;
      }
      const mark = markButtons[action];
      if (mark) {
        const { from, to, empty } = state.selection;
        const pressed = empty
          ? Boolean(mark.isInSet(marksAtCursor))
          : state.doc.rangeHasMark(from, to, mark);
        button.setAttribute('aria-pressed', String(pressed));
      }
      const { href, from, to } = action === 'link' ? linkAt(state) : {};
      if (action === 'link') button.setAttribute('aria-pressed', String(Boolean(href)));
      const works = action === 'link' ? from !== to : operations[action]?.(state);
      button.disabled = !works || !editor.editable;
    }
    // As a bubble, the toolbar comes with a selection and goes with it.
    const toolbar = root.querySelector('[data-part="toolbar"]');
    if (!toolbar) return;
    if (root.dataset.toolbar !== 'bubble') return toolbar.removeAttribute('popover');
    const { activeElement } = root.getRootNode();
    const wanted =
      !linkForm &&
      !state.selection.empty &&
      editor.editable &&
      (activeElement === editor.dom || toolbar.contains(activeElement));
    if (wanted) float(toolbar, true);
    else if (toolbar.matches(':popover-open')) toolbar.hidePopover();
    else toolbar.setAttribute('popover', 'manual');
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
      if (!button?.dataset.format) return;
      if (button.dataset.format === 'link') return askLink();
      operations[button.dataset.format]?.(editor.state, editor.dispatch);
      editor.focus();
    },
    { signal },
  );
  // Text or markup from the page, for a button of its own.
  root.addEventListener(
    'fui:editor-insert',
    ({ target, detail }) => {
      if (target !== root || !editor.editable) return;
      const holder = doc.createElement('template');
      if (detail.html === undefined) holder.content.append(detail.text);
      else holder.innerHTML = policy.createHTML(detail.html);
      const slice = parser.parseSlice(holder.content, { preserveWhitespace: true });
      editor.dispatch(editor.state.tr.replaceSelection(slice).scrollIntoView());
      editor.focus();
    },
    { signal },
  );
  for (const [node, type] of [
    [doc, 'scroll'],
    [doc.defaultView, 'resize'],
  ])
    node.addEventListener(
      type,
      () => {
        if (linkForm) float(linkForm);
        if (root.dataset.toolbar === 'bubble') updateToolbar();
      },
      { capture: true, passive: true, signal },
    );
  // The browser can fill the field in after the editor has started, and says nothing.
  doc.defaultView.addEventListener(
    'pageshow',
    () => {
      if (!field || field.value === written) return;
      editor.updateState(createState(read(field.value)));
      synchronize(false);
      updateToolbar();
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
  config.observe(root, {
    attributes: true,
    attributeFilter: ['data-markdown', 'data-readonly', 'data-max-length', 'data-toolbar'],
    childList: true,
  });
  root.setAttribute('data-ready', '');
  synchronize(false);
  updateToolbar();
  return () => {
    clearTimeout(resetTimer);
    config.disconnect();
    linkForm?.remove();
    root.querySelector('[data-part="toolbar"]')?.removeAttribute('popover');
    life.abort();
    const document = DOMSerializer.fromSchema(schema).serializeFragment(editor.state.doc.content, {
      document: doc,
    });
    editor.destroy();
    content.replaceChildren(document);
    // The engine takes away every attribute that it has set, also this one.
    if (label) content.setAttribute('aria-label', label);
    root.removeAttribute('data-ready');
  };
}
