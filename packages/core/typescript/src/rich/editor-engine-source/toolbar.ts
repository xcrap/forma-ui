import type { EditorState } from 'prosemirror-state';
import type { Detail } from '../../events.js';
import type { Library } from './index.js';
import type { Format, Formats } from './schema.js';
import type { commandsFor } from './commands.js';

interface ToolbarOptions {
  library: Library;
  own: Formats;
  signal: AbortSignal;
  commands: ReturnType<typeof commandsFor>;
  state(): EditorState;
  isOn(): boolean;
  choose(style: string): void;
  leave(): void;
  text: HTMLElement;
}
interface MenuOptions {
  label: string;
  fill(): HTMLElement[];
  onPick(value: string): void;
}
type MenuEvent = 'fui:before-open-change' | 'fui:open-change' | 'fui:dropdown-select';
type Tool = HTMLElement & { disabled?: boolean };

/** Which tools stand together. A link and a tool of the page belong to what is before them. */
const families: Record<string, string[]> = {
  marks: ['bold', 'italic', 'code', 'strike', 'underline', 'highlight'],
  blocks: ['heading', 'subheading', 'paragraph', 'quote', 'codeblock', 'rule'],
  lists: ['list', 'ordered', 'lift'],
  align: ['align-start', 'align-center', 'align-end', 'align-justify'],
  history: ['undo', 'redo'],
};
/** `Mod+Shift+K` as aria-keyshortcuts has it, for a Mac and for the others. */
function shortcutsOf(keys: string) {
  const spelled = ['Meta', 'Control'].map((mod) => {
    const parts = keys.replace('Mod', mod).split('+');
    const held = ['Control', 'Alt', 'Shift', 'Meta'].filter((key) => parts.includes(key));
    return [...held, parts.at(-1)].join('+');
  });
  return [...new Set(spelled)].join(' ');
}

let count = 0;

/**
 * One row of tools with one stop for the Tab key, as every toolbar has. What does not fit goes into
 * a menu at its end, where each tool also has its name. A tool that has gone there stays where it is
 * in the page, and its row presses it, so the page can bring and take tools as it likes.
 */
export function bindToolbar(root: HTMLElement, toolbar: HTMLElement, options: ToolbarOptions) {
  const { library, own, signal, commands, state, isOn, choose, leave, text } = options;
  const { word, made, share, enhanceDropdown, keysOf, labelOf } = library;
  const doc = root.ownerDocument;
  const win = doc.defaultView!;
  const say = (name: string, values?: Record<string, string | number>) => word(root, name, values);
  const isRtl = () => win.getComputedStyle(toolbar).direction === 'rtl';
  /** Attributes and content that the markup has left out, until the editor goes. */
  function lend(element: HTMLElement, name: string, value: string) {
    const before = element.getAttribute(name);
    if (before === value) return;
    element.setAttribute(name, value);
    signal.addEventListener('abort', () => {
      if (before === null) element.removeAttribute(name);
      else element.setAttribute(name, before);
    });
  }
  const create = <K extends keyof HTMLElementTagNameMap>(tag: K, name?: string) => {
    const element = doc.createElement(tag);
    if (name) element.dataset.part = name;
    if (tag === 'button') (element as HTMLButtonElement).type = 'button';
    return element;
  };
  /** Letters that wear a format of the page. What is around them keeps them in their place. */
  function worn({ attributes }: Pick<Format, 'attributes'>, text: string, name: string) {
    const [outer, look, words] = [name, 'look', 'name'].map((part) => create('span', part));
    for (const [key, value] of Object.entries(attributes)) look.setAttribute(key, value);
    words.textContent = text;
    look.append(words);
    outer.append(look);
    return outer;
  }

  /*
   * The keyboard of a phone goes with the focus, and then the page jumps. So a finger that presses a
   * menu leaves the focus in the text. A screen reader moves it to what it presses, in the same
   * moment, and gets it back.
   */
  let byFinger = false;
  let taken = false;
  const isWriting = () =>
    (byFinger || win.matchMedia('(pointer: coarse)').matches) &&
    (taken || (root.getRootNode() as Document | ShadowRoot).activeElement === text);
  toolbar.addEventListener(
    'pointerdown',
    ({ pointerType }) => (byFinger = pointerType === 'touch'),
    { signal },
  );
  toolbar.addEventListener(
    'mousedown',
    (event) => {
      if (
        (event.target as HTMLElement).closest<HTMLElement>('[data-fui="dropdown"]') &&
        isWriting()
      )
        event.preventDefault();
    },
    { signal },
  );
  toolbar.addEventListener(
    'focusin',
    ({ relatedTarget }) => {
      if (relatedTarget !== text) return;
      taken = true;
      setTimeout(() => (taken = false));
    },
    { signal },
  );

  /** The open menu that has left the focus in the text, which would keep this key for itself. */
  const beside = () => toolbar.querySelector<HTMLElement>('[data-aside] > :popover-open');
  text.addEventListener(
    'keydown',
    (event) => {
      if (event.key !== 'Escape' || !beside()) return;
      event.preventDefault();
      beside()!.hidePopover();
    },
    { capture: true, signal },
  );

  /** A menu of the toolbar. The page hears nothing of it but what it does to the text. */
  function addMenu(place: (menu: HTMLDivElement) => void, { label, fill, onPick }: MenuOptions) {
    const menu = made(create('div'));
    const button = create('button', 'menu-button');
    const panel = create('div', 'panel');
    menu.dataset.fui = 'dropdown';
    panel.id = 'fui-editor-menu-' + ++count;
    panel.popover = 'auto';
    panel.setAttribute('role', 'menu');
    panel.setAttribute('aria-label', label);
    button.setAttribute('popovertarget', panel.id);
    button.setAttribute('aria-haspopup', 'menu');
    button.setAttribute('aria-label', label);
    menu.append(button, panel);
    const on = <K extends MenuEvent>(type: K, run: (detail: Detail<K>) => void) =>
      menu.addEventListener(
        type,
        (event) => {
          event.stopPropagation();
          run((event as CustomEvent<Detail<K>>).detail);
        },
        { signal },
      );
    on('fui:before-open-change', ({ open, reason }) => {
      if (reason === 'trigger') {
        const stays = isWriting();
        menu.toggleAttribute('data-aside', stays);
        if (stays) leave();
      }
      if (open) panel.replaceChildren(...fill());
    });
    on('fui:open-change', ({ open }) => {
      // A key opens a menu on its first row. In a list with a choice that is the chosen one.
      const chosen = panel.querySelector<HTMLElement>(
        '[role="menuitemradio"][aria-checked="true"]',
      );
      if (open && panel.querySelector<HTMLElement>(':focus')) chosen?.focus();
    });
    on('fui:dropdown-select', ({ value }) => onPick(value));
    place(menu);
    const dispose = share(menu, ['[data-fui="dropdown"]', enhanceDropdown]);
    signal.addEventListener('abort', () => {
      dispose();
      menu.remove();
    });
    return { menu, button, panel };
  }
  function addRow(role: string, value: string | number, text: string | HTMLElement) {
    const row = create('button');
    row.setAttribute('role', role);
    (row.dataset as Record<string, string | number | undefined>).value = value;
    row.append(text);
    return row;
  }
  function addKeys(row: HTMLElement, keys?: string | null) {
    if (!keys) return;
    row.setAttribute('aria-keyshortcuts', keys);
    const shortcut = create('kbd', 'shortcut');
    shortcut.textContent = keysOf(row);
    row.append(shortcut);
  }

  // The style of a paragraph.
  const holder = toolbar.querySelector<HTMLElement>('[data-part="styles"]');
  const nameOf = (style: string) =>
    own.get(style)?.label ??
    (
      {
        paragraph: () => say('textName'),
        heading: () => say('levelName', { level: 2 }),
        subheading: () => say('levelName', { level: 3 }),
        quote: () => say('quoteName'),
        codeblock: () => say('codeblockName'),
      } as Partial<Record<string, () => string>>
    )[style]?.() ??
    say('levelName', { level: style.slice(1) });
  const styleKeys: Record<string, string> = {
    paragraph: 'Mod+Alt+0',
    heading: 'Mod+Alt+2',
    subheading: 'Mod+Alt+3',
  };
  const styles = () => {
    const listed = holder!.dataset.styles?.trim().split(/\s+/);
    const all = Object.keys(commands.styles).filter((style) => style !== 'codeblock');
    return (listed ?? all).filter((style) => Object.hasOwn(commands.styles, style));
  };
  function styleRow(style: string) {
    const now = commands.styleOf(state());
    const format = own.get(style) ?? { attributes: { 'data-style': style } };
    const row = addRow('menuitemradio', style, worn(format, nameOf(style), 'preview'));
    row.setAttribute('aria-checked', String(style === now));
    row.disabled = style !== now && !commands.become(style)(state());
    const keys = own.has(style) ? own.get(style)!.keys : styleKeys[style];
    addKeys(row, keys && shortcutsOf(keys));
    return row;
  }
  let current: HTMLSpanElement | undefined;
  if (holder) {
    const { menu, button } = addMenu((menu) => holder.append(menu), {
      label: say('styleLabel'),
      fill: () => styles().map(styleRow),
      onPick: choose,
    });
    current = create('span', 'current');
    button.append(current);
    button.id = 'fui-editor-style-' + count;
    current.id = button.id + '-name';
    // The name of the control and what it stands at, as a native select says it.
    button.setAttribute('aria-labelledby', button.id + ' ' + current.id);
    // As wide as its longest name, so nothing beside it moves with the caret.
    const names = styles().map(nameOf);
    current.dataset.longest = names.reduce(
      (one, next) => (next.length > one.length ? next : one),
      '',
    );
    menu.dataset.size = 'sm';
  }

  // What does not fit.
  const familyOf = ({ dataset }: HTMLElement) => {
    if (dataset.part === 'styles') return 'blocks';
    const format = own.get(dataset.format!);
    if (format) return format.isParagraph ? 'blocks' : 'marks';
    return Object.keys(families).find((family) => families[family].includes(dataset.format!));
  };
  const tools = () =>
    Array.from(toolbar.children as HTMLCollectionOf<HTMLElement>).filter(
      (child) => child !== more.menu,
    );
  const stowed = () => tools().filter((tool) => tool.hasAttribute('data-stowed'));
  function toolRow(tool: Tool, index: number) {
    const row = addRow('menuitem', index, labelOf(tool));
    const pressed = tool.getAttribute('aria-pressed');
    if (pressed) {
      row.setAttribute('role', 'menuitemcheckbox');
      row.setAttribute('aria-checked', pressed);
    }
    let sign = tool.firstElementChild?.cloneNode(true) as HTMLElement | SVGElement | undefined;
    sign?.removeAttribute('data-made');
    const glyph = win.getComputedStyle(tool).getPropertyValue('--_glyph');
    if (!sign && glyph) {
      sign = create('span');
      sign.dataset.fui = 'icon';
      sign.setAttribute('aria-hidden', 'true');
      sign.style.setProperty('--_glyph', glyph);
    }
    if (sign) row.prepend(sign);
    row.disabled = tool.disabled!;
    addKeys(row, tool.getAttribute('aria-keyshortcuts'));
    return row;
  }
  /** What the menu lists. The row can have another width by the time somebody chooses. */
  let listed: HTMLElement[] = [];
  const more = addMenu(
    (menu) => {
      menu.dataset.part = 'more';
      menu.dataset.size = 'sm';
      menu.dataset.align = 'end';
      menu.hidden = true;
      toolbar.append(menu);
    },
    {
      label: say('moreLabel'),
      fill() {
        let family: string | undefined;
        listed = stowed();
        return listed.flatMap((tool, index) => {
          const next = familyOf(tool) ?? family;
          const apart = family && next !== family;
          family = next;
          return apart ? [create('hr'), toolRow(tool, index)] : toolRow(tool, index);
        });
      },
      onPick: (index) => listed[index as `${number}`]?.click(),
    },
  );
  more.button.dataset.indicator = 'none';
  const dots = create('span');
  dots.dataset.fui = 'icon';
  dots.dataset.icon = 'ellipsis';
  dots.setAttribute('aria-hidden', 'true');
  more.button.append(dots);

  /** The words, the sign and the keys of a tool of the page, where its markup has none. */
  function dress(tool: HTMLElement) {
    const format = own.get(tool.dataset.format!);
    if (!format) return;
    if (!tool.hasAttribute('aria-label')) lend(tool, 'aria-label', format.label);
    if (format.keys && !tool.hasAttribute('aria-keyshortcuts'))
      lend(tool, 'aria-keyshortcuts', shortcutsOf(format.keys));
    if (tool.childElementCount) return;
    let sign = worn(format, say('lettersText'), 'letters');
    if (format.icon) {
      sign = create('span');
      sign.dataset.fui = 'icon';
      sign.dataset.icon = format.icon;
    }
    sign.setAttribute('aria-hidden', 'true');
    tool.append(made(sign));
    signal.addEventListener('abort', () => sign.remove());
  }
  /** These two keys name a side, which is the start or the end by the direction of the text. */
  function nameSides() {
    const [start, end] = isRtl() ? 'RL' : 'LR';
    for (const [side, key] of Object.entries({ start, end }))
      toolbar
        .querySelector<HTMLElement>('[data-format="align-' + side + '"][aria-keyshortcuts]')
        ?.setAttribute('aria-keyshortcuts', shortcutsOf('Mod+Shift+' + key));
  }
  function arrange() {
    let family: string | undefined;
    let last;
    for (const tool of tools()) {
      dress(tool);
      const next = familyOf(tool) ?? family;
      tool.toggleAttribute(
        'data-divided',
        Boolean(family) && next !== family && next !== 'history',
      );
      family = next;
      if (next !== 'history') last = tool;
    }
    const place = last ? last.nextSibling : toolbar.firstChild;
    if (more.menu !== place && more.menu !== last?.nextElementSibling)
      toolbar.insertBefore(more.menu, place);
    nameSides();
    fit();
  }

  /** What has no room moves to a second row, which is how it shows. */
  function overflows() {
    const all = Array.from(toolbar.children as HTMLCollectionOf<HTMLElement>).filter(
      (child) => child.getClientRects().length,
    );
    return all.at(-1)!.offsetTop >= all[0].offsetTop + all[0].offsetHeight;
  }
  function fit() {
    if (!toolbar.getClientRects().length) return;
    const loose = tools().filter(
      (tool) => tool.dataset.format !== undefined && familyOf(tool) !== 'history',
    );
    for (const tool of loose) tool.removeAttribute('data-stowed');
    more.menu.hidden = true;
    if (loose.length && overflows()) {
      more.menu.hidden = false;
      while (loose.length && overflows()) {
        const family = familyOf(loose.at(-1)!);
        // One side of four says nothing without the others, so these go together.
        do loose.pop()!.setAttribute('data-stowed', '');
        while (family === 'align' && loose.length && familyOf(loose.at(-1)!) === family);
      }
    }
    if (more.menu.hidden && more.panel.matches(':popover-open')) more.panel.hidePopover();
    if (toolbar.querySelector<HTMLElement>('[data-stowed]:focus')) more.button.focus();
    rove();
  }

  let stop: HTMLElement | undefined;
  const isIn = (node: HTMLElement) => {
    const layer = node.closest<HTMLElement>('[popover]');
    return !layer || layer === toolbar || !toolbar.contains(layer);
  };
  const buttons = () => Array.from(toolbar.querySelectorAll<Tool>('button, a[href]')).filter(isIn);
  const stops = () =>
    buttons().filter(
      (button) => !button.disabled && !button.closest<HTMLElement>('[data-stowed], [hidden]'),
    );
  /** One of the tools is a stop of the Tab key: the last one used, or the first that works. */
  function rove(to?: HTMLElement) {
    const all = stops();
    stop = [to, stop].find((button) => all.includes(button!)) ?? all[0];
    for (const button of buttons()) {
      const index = button === stop ? 0 : -1;
      if (button.tabIndex !== index || !button.hasAttribute('tabindex')) button.tabIndex = index;
    }
  }
  function onKey(event: KeyboardEvent) {
    const all = stops();
    const at = all.indexOf(event.target as HTMLElement);
    if (at < 0 || event.defaultPrevented) return;
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (event.key === 'Escape' && toolbar.hasAttribute('popover')) leave();
    else {
      const [next, previous] = isRtl() ? [-1, 1] : [1, -1];
      const to = {
        ArrowRight: at + next,
        ArrowLeft: at + previous,
        Home: 0,
        End: all.length - 1,
      }[event.key];
      if (to === undefined) return;
      all.at(to % all.length)!.focus();
    }
    event.preventDefault();
  }

  lend(toolbar, 'role', 'toolbar');
  // Safari does not focus a pressed button but what is around it, and a bubble closes when the
  // focus is outside of it.
  lend(toolbar, 'tabindex', '-1');
  toolbar.addEventListener('keydown', onKey, { signal });
  toolbar.addEventListener(
    'focusin',
    ({ target }) => {
      nameSides();
      if (isIn(target as HTMLElement)) rove(target as HTMLElement);
    },
    { signal },
  );
  toolbar.addEventListener('pointerenter', nameSides, { signal });
  const sizes = new win.ResizeObserver(fit);
  sizes.observe(toolbar);
  // Its letters can come later than it does.
  if (holder) sizes.observe(holder);
  const changes = new win.MutationObserver(arrange);
  changes.observe(toolbar, { childList: true });
  signal.addEventListener('abort', () => {
    sizes.disconnect();
    changes.disconnect();
    for (const tool of toolbar.children) {
      tool.removeAttribute('data-stowed');
      tool.removeAttribute('data-divided');
    }
    for (const button of buttons()) button.removeAttribute('tabindex');
  });
  arrange();

  let written: EditorState['doc'] | undefined;
  return {
    fit,
    focus() {
      stop?.focus();
      return stop?.matches(':focus');
    },
    /** What the caret stands in has changed, or whether anyone can write. */
    update() {
      const off = !isOn();
      // Whoever writes on is done with the menu.
      if (written !== state().doc) beside()?.hidePopover();
      written = state().doc;
      if (holder) {
        const name = nameOf(commands.styleOf(state()));
        if (current!.textContent !== name) current!.textContent = name;
        (current!.parentElement as HTMLButtonElement).disabled = off;
      }
      more.button.disabled = off;
      rove();
    },
  };
}
