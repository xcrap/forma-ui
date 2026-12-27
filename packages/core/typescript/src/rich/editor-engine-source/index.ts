import type { Node as PMNode } from 'prosemirror-model';
import type { Command } from 'prosemirror-state';
import type { bindSuggest as suggest } from '../suggest.js';
import type { Box } from '../../overlay-origin.js';
import { DOMParser, DOMSerializer, Fragment, Slice } from 'prosemirror-model';
import { EditorState, Plugin } from 'prosemirror-state';
import { EditorView } from 'prosemirror-view';
import { splitListItem, sinkListItem, liftListItem } from 'prosemirror-schema-list';
import { history, undo, redo } from 'prosemirror-history';
import {
  InputRule,
  inputRules,
  wrappingInputRule,
  textblockTypeInputRule,
  undoInputRule,
} from 'prosemirror-inputrules';
import { keymap } from 'prosemirror-keymap';
import {
  baseKeymap,
  chainCommands,
  createParagraphNear,
  liftEmptyBlock,
  newlineInCode,
} from 'prosemirror-commands';
import { composing } from '../../composing.js';
import { commandsFor } from './commands.js';
import { address, formatsOf, schemaFor, sideIn } from './schema.js';
import { bindToolbar } from './toolbar.js';
import { listsFromWord } from './word-lists.js';

type BlockAttributes = Record<string, unknown> & {
  align?: string | null;
  look?: string | null;
  level?: number;
  order?: number;
};
type Link = { from: number; to: number; href: string };
type BlockItem = { block: string; value: string };
type SlashMenu = ReturnType<typeof suggest<BlockItem>>;
export interface Library {
  word: typeof import('../../words.js').word;
  made: typeof import('../../enhance.js').made;
  share: typeof import('../../enhance.js').share;
  enhanceDropdown: typeof import('../../dropdown.js').enhanceDropdown;
  keysOf: typeof import('../../tips.js').keysOf;
  labelOf(button: HTMLElement): string;
  placeBeside: typeof import('../../overlay-origin.js').placeBeside;
  bindSuggest: typeof suggest<BlockItem>;
  matching: typeof import('../suggest.js').matching;
}
type Insert = { html: string } | { html?: undefined; text: string };
type ListenForInsert = (
  type: 'fui:editor-insert',
  listener: (event: CustomEvent<Insert>) => void,
  options: AddEventListenerOptions,
) => void;

/** What someone writes into the link field: a domain or an email address will do. */
function completed(text: string) {
  if (/^[^\s@/]+@[^\s@/]+$/.test(text)) return 'mailto:' + text;
  return address(/^([a-z][a-z\d+.-]*:|[/#?])/i.test(text) ? text : 'https://' + text);
}
/** What a slash at the start of a paragraph offers. */
const blocks = ['heading', 'subheading', 'list', 'ordered', 'quote', 'codeblock', 'rule'];

/** The whole link around the cursor, or the selection. A bold word in it does not end it. */
function linkAt({ doc, selection, schema }: EditorState) {
  const { $from, from, to, empty } = selection;
  let found: Link | undefined;
  let link: Link | undefined;
  doc.nodesBetween($from.start(), $from.end(), (node, at) => {
    const href: string | undefined = schema.marks.link.isInSet(node.marks)?.attrs.href;
    const start = href !== undefined && link?.href === href ? link.from : at;
    link = href === undefined ? undefined : { from: start, to: at + node.nodeSize, href };
    if (link && start <= from && link.to >= from) found = link;
  });
  return found && (empty || found.to >= to) ? found : { from, to, href: '' };
}

/*
  Markup is only read in documents that run nothing, and then goes through the schema. A page that
  enforces Trusted Types allows two names: this one, and ProseMirrorClipboard for what is pasted.
*/
const inert = { createHTML: (markup: string) => markup };
// Only the HTML policy methods used at the DOM string sinks below.
type WithTrustedTypes = typeof globalThis & {
  trustedTypes?: { createPolicy(name: string, rules: typeof inert): typeof inert };
};
const policy =
  (globalThis as WithTrustedTypes).trustedTypes?.createPolicy('forma-editor', inert) ?? inert;

/** `tools` are the parts of the library that the page has loaded already. */
export function mountEditor(root: HTMLElement, library: Library) {
  const { word, placeBeside, bindSuggest, matching, made } = library;
  const content = root.querySelector<HTMLElement>('[data-part="document"]');
  const label = content?.getAttribute('aria-label');
  const name = label || word(root, 'documentLabel');
  const field = root.querySelector<HTMLTextAreaElement>('textarea[data-part="value"]');
  if (!content) return () => {};
  // A page that was saved while the editor ran has the marks that hold empty lines open.
  for (const mark of content.querySelectorAll<HTMLElement>('[class^="ProseMirror-"]'))
    mark.remove();
  const doc = root.ownerDocument;
  const life = new AbortController();
  const { signal } = life;
  const own = formatsOf(root);
  const schema = schemaFor(own);
  const { nodes, marks } = schema;
  const commands = commandsFor(schema, own);
  const { operations, extras, markButtons } = commands;
  const parser = DOMParser.fromSchema(schema);
  // A textarea can carry saved markup as inert text, including in server rendering.
  // Schema parsing strips unrecognized nodes and attributes before any are mounted.
  function read(markup: string) {
    const template = doc.createElement('template');
    template.innerHTML = policy.createHTML(markup);
    return parser.parse(template.content);
  }
  /** What a reset goes back to: the text of the page, or the one that was saved since. */
  const initial = field?.defaultValue ? read(field.defaultValue) : parser.parse(content);
  let base = { text: field?.defaultValue, initial };
  // Someone has written here before: the editor starts again, or the reader came back to the page.
  const kept = field && field.value !== field.defaultValue;
  const has = (format: string) =>
    !own.has(format) && root.querySelector<HTMLElement>('[data-format="' + format + '"]');
  const isLink = (format: string) => format === 'link' && !own.has(format);
  const ifThere =
    (format: string): Command =>
    (state, dispatch) =>
      Boolean(has(format)) && operations[format](state, dispatch);
  // These keys name a side, and which one is the start depends on where the lines begin.
  const toSide =
    (side: string): Command =>
    (state, dispatch) =>
      ifThere('align-' + sideOf(side))(state, dispatch);
  const keys = {
    'Mod-b': operations.bold,
    'Mod-i': operations.italic,
    'Mod-e': operations.code,
    'Mod-u': ifThere('underline'),
    'Mod-Shift-x': ifThere('strike'),
    'Mod-Shift-h': ifThere('highlight'),
    'Mod-Shift-l': toSide('left'),
    'Mod-Shift-e': toSide('center'),
    'Mod-Shift-r': toSide('right'),
    'Mod-Shift-j': toSide('justify'),
    'Mod-k': () => has('link')! && askLink(),
    'Alt-F10': () => Boolean(bar?.focus()),
    'Mod-Alt-0': operations.paragraph,
    'Mod-Alt-2': operations.heading,
    'Mod-Alt-3': operations.subheading,
    'Mod-Shift-7': operations.ordered,
    'Mod-Shift-8': operations.list,
    'Mod-z': undo,
    'Shift-Mod-z': redo,
    'Mod-y': redo,
    Enter: chainCommands(
      splitListItem(nodes.list_item),
      newlineInCode,
      createParagraphNear,
      liftEmptyBlock,
      commands.newBlock,
    ),
    'Shift-Enter': commands.breakLine,
    Tab: sinkListItem(nodes.list_item),
    'Shift-Tab': liftListItem(nodes.list_item),
  };
  /** The keys that the page has given to its formats, before ours. */
  const ownKeys = Object.fromEntries(
    Array.from(own.values())
      .filter(({ keys }) => keys)
      .map(({ name, keys }) => [
        keys!.replace(/\+/g, '-').replace(/-(\w)$/, (last) => last.toLowerCase()),
        operations[name],
      ]),
  );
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
        new InputRule(
          /~~([^~\s]|[^~\s][^~]*[^~\s])~~$/,
          (state, [, words], start, end) =>
            has('strike')
              ? state.tr
                  // The last sign is not in the text yet.
                  .delete(end - 1, end)
                  .delete(start, start + 2)
                  .addMark(start, start + words.length, marks.strike.create())
                  .removeStoredMark(marks.strike)
              : null,
          { inCodeMark: false },
        ),
      ],
    }),
    keymap({ Backspace: undoInputRule }),
  ];
  const historyPlugin = history();
  const keysPlugins = [keymap(ownKeys), keymap(keys)];
  const baseKeysPlugin = keymap(baseKeymap);
  const lengthOf = (node: (PMNode & { size?: never }) | Fragment) =>
    node.textBetween(0, node.size ?? (node.content as Fragment).size, '\n').length;
  const limit = () => Number(root.dataset.maxLength) || Infinity;
  // Like the limit of a text field: typing stops there, and a text that is too long can be cut.
  const limitPlugin = new Plugin({
    filterTransaction(transaction, state) {
      if (!transaction.docChanged || limit() === Infinity) return true;
      // Undo brings back a text that was too long from the start.
      if (transaction.getMeta(historyPlugin)) return true;
      const length = lengthOf(transaction.doc);
      return length <= limit() || length <= lengthOf(state.doc);
    },
  });
  const plugins = () => [
    limitPlugin,
    historyPlugin,
    ...(root.hasAttribute('data-markdown') ? markdown : []),
    ...keysPlugins,
    baseKeysPlugin,
  ];
  /**
   * What someone pastes, without a format that nobody could take away again here. A copy out of an
   * editor keeps its formats. It names what was around it in a list that any page can write, so no
   * attribute in it is taken as it is.
   */
  const cleaned = (fragment: Fragment, fromEditor: boolean): Fragment =>
    Fragment.from(
      fragment.content.map((node) => {
        const set = node.marks.filter(
          ({ type }) => fromEditor || !(type.name in extras) || has(type.name),
        );
        if (node.isText) return node.mark(set);
        const { align, look, level, order, ...attrs }: BlockAttributes = node.attrs;
        const side = fromEditor ? sideIn(align) : sideOf(sideIn(align));
        if (side && (fromEditor || (side !== 'start' && has('align-' + side)))) attrs.align = side;
        if (own.get(look!)?.isParagraph) attrs.look = look;
        if (level) attrs.level = Math.min(6, Math.max(1, Math.trunc(level) || 1));
        if (order) attrs.order = Math.trunc(order) || 1;
        return node.type.create(attrs, cleaned(node.content, fromEditor), set);
      }),
    );
  // Between two steps of one paste: whether the markup is from somewhere else than an editor.
  let foreign = false;
  const createState = (document: PMNode) =>
    EditorState.create({
      doc: document,
      plugins: plugins(),
    });
  // Written by editor.js, for the field and for a fieldset around it.
  const isOff = () => content.getAttribute('aria-disabled') === 'true';
  /** Old markup can say left or right, which is another side in a text that runs the other way. */
  function sideOf(value: string | null | undefined) {
    if (value !== 'left' && value !== 'right') return value ?? 'start';
    const rtl = doc.defaultView!.getComputedStyle(content!).direction === 'rtl';
    return (value === 'left') === rtl ? 'end' : 'start';
  }
  /** As much of it as there is room for. */
  function fitting(slice: Slice) {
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
  }
  const editor = new EditorView(
    { mount: content },
    {
      state: createState(kept ? read(field.value) : initial),
      editable: () => !root.hasAttribute('data-readonly') && !isOff(),
      attributes: () => ({
        role: 'textbox',
        'aria-multiline': 'true',
        'aria-readonly': String(root.hasAttribute('data-readonly')),
        ...(!content.hasAttribute('aria-labelledby') && { 'aria-label': name }),
        // Without the caret of a text that can be edited, the keyboard still has to scroll it.
        ...(root.hasAttribute('data-readonly') && !isOff() && { tabindex: '0' }),
      }),
      handleKeyDown: (_view, event) => Boolean(slash?.key(event)),
      handlePaste(view, event, { content, openStart, openEnd }) {
        const { $from, from, to, empty } = view.state.selection;
        const first = content.firstChild!;
        // An empty paragraph takes over the style of the first one, as it becomes a heading.
        if (
          empty &&
          openStart === 1 &&
          $from.parent.type === nodes.paragraph &&
          !$from.parent.childCount &&
          first.type === nodes.paragraph &&
          (first.attrs.look || first.attrs.align)
        ) {
          const styled = new Slice(content, 0, openEnd);
          view.dispatch(view.state.tr.replaceSelection(styled).scrollIntoView());
          return true;
        }
        const href = event.clipboardData?.getData('text/plain').trim() ?? '';
        // An address pasted over words makes a link of them.
        if (empty || !/^https?:\/\/\S+$/.test(href) || !address(href)) return false;
        // In a block of code it is text.
        if (!$from.parent.type.allowsMarkType(marks.link)) return false;
        view.dispatch(view.state.tr.addMark(from, to, marks.link.create({ href })));
        return true;
      },
      transformPasted(pasted, _view, asText) {
        const { openStart, openEnd } = pasted;
        const slice = new Slice(cleaned(pasted.content, asText || !foreign), openStart, openEnd);
        foreign = false;
        return fitting(slice);
      },
      transformPastedHTML(html) {
        foreign = !html.includes('data-pm-slice');
        return listsFromWord(html, (markup) =>
          new doc.defaultView!.DOMParser().parseFromString(policy.createHTML(markup), 'text/html'),
        );
      },
      dispatchTransaction(transaction) {
        editor.updateState(editor.state.apply(transaction));
        updateToolbar();
        if (transaction.docChanged) {
          dropLink();
          synchronize(true);
          // For the form, someone has typed into its field.
          field?.dispatchEvent(new Event('input', { bubbles: true }));
        }
        offerBlocks();
      },
      handleDOMEvents: {
        // The browser has a key and a menu for these two, whether the toolbar has them or not.
        beforeinput(view, event) {
          const format = { formatUnderline: 'underline', formatStrikeThrough: 'strike' }[
            event.inputType
          ];
          if (!format) return false;
          event.preventDefault();
          ifThere(format)(view.state, view.dispatch);
          return true;
        },
        focus: () => void updateToolbar(),
        blur: () => void doc.defaultView!.setTimeout(updateToolbar),
      },
    },
  );

  const toolbar = root.querySelector<HTMLElement>('[data-part="toolbar"]');
  const bar =
    toolbar &&
    bindToolbar(root, toolbar, {
      library,
      own,
      signal,
      commands,
      state: () => editor.state,
      isOn: () => editor.editable,
      choose(style: string) {
        commands.become(style)(editor.state, editor.dispatch);
        editor.focus();
      },
      leave: () => editor.focus(),
      text: editor.dom,
    });

  // A slash at the start of an empty paragraph lists the blocks that can go there.
  let slash: SlashMenu | undefined;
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
    slash.show(matching(items, query), () => box(editor.coordsAtPos($from.pos)));
  }
  const box = ({ left, right, top, bottom }: Pick<Box, 'left' | 'right' | 'top' | 'bottom'>) => ({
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
  function float(surface: HTMLElement, above?: boolean) {
    surface.setAttribute('popover', 'manual');
    if (!surface.matches(':popover-open')) {
      surface.showPopover();
      if (surface === toolbar) bar!.fit();
    }
    const { x, y } = placeBeside(surface, selected(), {
      gap: 6,
      cap: '--_cap',
      rtl: doc.defaultView!.getComputedStyle(root).direction === 'rtl',
      above,
    });
    surface.style.left = x + 'px';
    surface.style.top = y + 'px';
  }

  // The address of a link is asked for beside its words, which stay marked meanwhile.
  let linkForm: HTMLDivElement | undefined;
  function dropLink() {
    linkForm?.remove();
    linkForm = undefined;
    doc.defaultView!.CSS.highlights?.delete('fui-link');
  }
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
    const button = (label: string, run: () => void) => {
      const element = doc.createElement('button');
      element.type = 'button';
      element.textContent = word(root, label);
      element.addEventListener('click', run);
      return element;
    };
    function finish(address?: string) {
      const { tr } = editor.state;
      if (address !== undefined) {
        tr.removeMark(from, to, marks.link);
        if (address) tr.addMark(from, to, marks.link.create({ href: address }));
      }
      dropLink();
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
      if (linkForm && event.relatedTarget && !linkForm.contains(event.relatedTarget as Node))
        dropLink();
    });
    root.append(linkForm);
    float(linkForm);
    const range = doc.createRange();
    const [start, end] = [editor.domAtPos(from), editor.domAtPos(to)];
    range.setStart(start.node, start.offset);
    range.setEnd(end.node, end.offset);
    const { Highlight, CSS } = doc.defaultView!;
    if (Highlight) CSS.highlights.set('fui-link', new Highlight(range));
    field.focus();
    field.select();
    updateToolbar();
    return true;
  }
  // ProseMirror shares unchanged immutable blocks between transactions. The document
  // has block children only and marks are inside them, so each serializes independently.
  const serializer = DOMSerializer.fromSchema(schema);
  const saved = new WeakMap<PMNode, { attribute: boolean; html: string }>();
  function html() {
    const attribute = root.dataset.alignAs === 'attribute';
    const wrapper = doc.createElement('div');
    let value = '';
    editor.state.doc.forEach((node) => {
      let block = saved.get(node);
      if (block?.attribute !== attribute) {
        wrapper.replaceChildren(serializer.serializeNode(node, { document: doc }));
        // A copy into a letter or another program keeps its alignment.
        if (attribute)
          for (const part of wrapper.querySelectorAll<HTMLElement>('[style]')) {
            part.dataset.align = part.style.textAlign;
            part.removeAttribute('style');
          }
        block = { attribute, html: wrapper.innerHTML };
        saved.set(node, block);
      }
      value += block.html;
    });
    return value;
  }
  let written: string | undefined;
  function synchronize(changed?: boolean) {
    const value = html();
    if (field) {
      field.value = value;
      written = field.value;
    }
    const count = root.querySelector<HTMLElement>('[data-part="word-count"]');
    if (count) {
      const text = editor.state.doc.textBetween(0, editor.state.doc.content.size, ' ', ' ').trim();
      count.textContent = word(root, 'wordsLabel', { count: text ? text.split(/\s+/u).length : 0 });
    }
    const letters = root.querySelector<HTMLElement>('[data-part="character-count"]');
    if (letters) {
      const length = lengthOf(editor.state.doc);
      (letters as { textContent: string | number }).textContent =
        limit() === Infinity ? length : length + ' / ' + limit();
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
    // Of the first line in the selection. In a block of code there is none.
    let side: string | null | undefined;
    state.doc.nodesBetween(state.selection.from, state.selection.to, ({ attrs }) => {
      if (side === undefined) side = attrs.align;
    });
    for (const button of root.querySelectorAll<HTMLButtonElement>('[data-format]')) {
      const action = button.dataset.format;
      // A button of the page, which knows by itself what it does.
      if (!action) {
        button.disabled = !editor.editable;
        continue;
      }
      const mark = markButtons[action];
      const { from, to, empty } = state.selection;
      const link = isLink(action) && linkAt(state);
      let pressed = commands.isIn(state, action);
      if (mark && empty) pressed = Boolean(mark.isInSet(marksAtCursor));
      else if (mark) pressed = state.doc.rangeHasMark(from, to, mark);
      else if (link) pressed = Boolean(link.href);
      else if (!own.has(action) && action.startsWith('align-'))
        pressed = side !== undefined && action === 'align-' + sideOf(side);
      if (pressed !== undefined) button.setAttribute('aria-pressed', String(pressed));
      const works = link ? link.from !== link.to : operations[action]?.(state);
      button.disabled = !works || !editor.editable;
    }
    if (!toolbar) return;
    bar!.update();
    // As a bubble, the toolbar comes with a selection and goes with it.
    if (root.dataset.toolbar !== 'bubble') return toolbar.removeAttribute('popover');
    const { activeElement } = root.getRootNode() as Document | ShadowRoot;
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
      if ((event.target as HTMLElement).closest<HTMLElement>('[data-format]'))
        event.preventDefault();
    },
    { signal },
  );
  root.addEventListener(
    'click',
    (event) => {
      const button = (event.target as HTMLElement).closest<HTMLElement>('[data-format]');
      if (!button?.dataset.format) return;
      if (isLink(button.dataset.format)) return askLink();
      operations[button.dataset.format]?.(editor.state, editor.dispatch);
      editor.focus();
    },
    { signal },
  );
  // Text or markup from the page, for a button of its own.
  (root.addEventListener as ListenForInsert)(
    'fui:editor-insert',
    ({ target, detail }) => {
      if (target !== root || !editor.editable) return;
      const holder = doc.createElement('template');
      if (detail.html === undefined) holder.content.append(detail.text);
      else holder.innerHTML = policy.createHTML(detail.html);
      const slice = parser.parseSlice(holder.content, { preserveWhitespace: true });
      editor.dispatch(editor.state.tr.replaceSelection(fitting(slice)).scrollIntoView());
      editor.focus();
    },
    { signal },
  );
  for (const [node, type] of [
    [doc, 'scroll'],
    [doc.defaultView!, 'resize'],
    // A keyboard on the screen, which covers a part of the page.
    [doc.defaultView!.visualViewport!, 'resize'],
    [doc.defaultView!.visualViewport!, 'scroll'],
  ] as const)
    node.addEventListener(
      type,
      () => {
        if (linkForm) float(linkForm);
        if (root.dataset.toolbar === 'bubble') updateToolbar();
      },
      { capture: true, passive: true, signal },
    );
  // The browser can fill the field in after the editor has started, and says nothing.
  doc.defaultView!.addEventListener(
    'pageshow',
    () => {
      if (!field || field.value === written) return;
      dropLink();
      editor.updateState(createState(read(field.value)));
      synchronize(false);
      updateToolbar();
      offerBlocks();
    },
    { signal },
  );
  const form = field?.form ?? root.closest('form');
  form?.addEventListener(
    'fui:saved',
    () => (base = { text: field?.defaultValue, initial: editor.state.doc }),
    { signal },
  );
  let resetTimer: ReturnType<typeof setTimeout> | undefined;
  form?.addEventListener(
    'reset',
    (event) => {
      clearTimeout(resetTimer);
      resetTimer = setTimeout(() => {
        if (event.defaultPrevented) return;
        dropLink();
        const text = field?.defaultValue;
        editor.updateState(createState(text === base.text ? base.initial : read(text!)));
        synchronize(true);
        updateToolbar();
        offerBlocks();
      }, 0);
    },
    { signal },
  );
  /** In a text that is switched off, not even a link takes the focus. */
  function lockLinks() {
    for (const link of content!.querySelectorAll('a'))
      if (isOff()) link.tabIndex = -1;
      else link.removeAttribute('tabindex');
  }
  const config = new MutationObserver((changes) => {
    if (changes.some((change) => change.type === 'attributes')) {
      if (!isOff()) lockLinks();
      editor.updateState(editor.state.reconfigure({ plugins: plugins() }));
      if (isOff()) lockLinks();
      if (!editor.editable && linkForm) dropLink();
    }
    synchronize(false);
    updateToolbar();
  });
  config.observe(content, { attributeFilter: ['aria-disabled'] });
  config.observe(root, {
    attributes: true,
    attributeFilter: [
      'data-markdown',
      'data-readonly',
      'data-max-length',
      'data-toolbar',
      'data-align-as',
    ],
    childList: true,
  });
  if (isOff()) lockLinks();
  root.setAttribute('data-ready', '');
  synchronize(false);
  updateToolbar();
  return () => {
    clearTimeout(resetTimer);
    config.disconnect();
    dropLink();
    toolbar?.removeAttribute('popover');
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
