import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { enhance } from 'formafui';
import { loadLook, type Look } from 'formafui/theme';
import '../styles/preview.css';
import typeface from '../styles/waka-sans.css?inline';
import previewStyles from '../styles/preview.css?raw';
import utilities from '../styles/utilities.css?inline';
import { placed } from '../addresses';
import { holdForms } from '../held-forms';
import type { Stage } from '../playground/address';
import type { KnobValues } from '../playground/knobs';
import { handleSearchShortcut } from '../search-shortcut';
import { standInForUploads } from '../stand-in-uploads';

/** The element of a sample that carries style variables, found before any script moves things. */
export type Carrier = { path: readonly number[]; values: KnobValues };
/** Plays the server of the upload examples, here and in the frames, which find it by this name. */
Object.assign(window, { standInForUploads });
standInForUploads(window);
type SampleWindow = Window &
  typeof globalThis & { carrier?: HTMLElement; drawn?: Promise<unknown> };

/** Keep the website font when a page loads the library without the catalog sheet. */
const sheet = (href: string) => `<link rel="stylesheet" href="${href}">`;
const library = Array.from(document.styleSheets, ({ href }) => href ?? '').find((href) =>
  /\/forma(-[\w-]+)?\.css$/.test(href),
);
const sheets = library
  ? sheet(library)
  : sheet('/forma/styles/index.css') + `<style>${typeface}</style>`;

function htmlDocument(
  markup: string,
  title: string,
  dark: boolean,
  { look, density, direction }: Stage,
  carrier?: Carrier,
  frameClasses?: string,
) {
  // Only checked-in examples are rendered here. The module is the public native entry point.
  return `<!doctype html><html lang="en" data-fui="page" data-theme="${dark ? 'dark' : 'light'}"${direction ? ` dir="${direction}"` : ''}><head><meta charset="utf-8"><title>${title}</title>
    <meta name="color-scheme" content="${dark ? 'dark' : 'light'}"><meta name="viewport" content="width=device-width,initial-scale=1"><base target="_parent">
    ${sheets}${look ? sheet(`/forma/styles/themes/${look}.css`) : ''}
    <style>
      /* Shares the token layer, like the catalog's own reset, so component rules always win. */
      @layer fui.tokens{*,*::before,*::after{box-sizing:border-box}
        :where(:not([data-fui])):focus-visible{outline:var(--fui-ring-width) solid var(--fui-focus);outline-offset:var(--fui-ring-offset)}}
      html,body{margin:0;min-height:100%;color:var(--fui-text)}
      body{font:14px/1.5 var(--fui-font);-webkit-font-smoothing:antialiased;-moz-osx-font-smoothing:grayscale;display:grid;grid-template-columns:minmax(0,1fr);align-content:center;justify-items:center;min-height:100vh;padding:1rem}
      ${frameClasses ? utilities : ''}
      ${previewStyles}
    </style></head><body${look ? ` data-look="${look}"` : ''}${density ? ` data-density="${density}"` : ''}><main data-preview-content${frameClasses ? ` class="${frameClasses}"` : ''}>${markup}</main>
    ${carrier ? `<script>{let node=document.querySelector('main');for(const index of ${JSON.stringify(carrier.path)})node=node?.children[index];window.carrier=node;for(const [name,value] of Object.entries(${JSON.stringify(carrier.values)}))node?.style.setProperty(name,value)}</script>` : ''}
    ${markup.includes('data-upload-url') ? '<script>parent.standInForUploads(window)</script>' : ''}
    <script type="module">import { enhance, whenReady } from '/forma/src/index.js'; import { syncTheme } from '/forma/src/theme.js'; enhance(); syncTheme(document, window.parent); window.drawn = whenReady();</script></body></html>`;
}

/** Attributes that point at other elements by their id. */
const references = [
  'for',
  'form',
  'list',
  'headers',
  'popovertarget',
  'commandfor',
  'interestfor',
  'data-dialog-open',
  'data-command-open',
  'data-toast-target',
  'data-article',
  ...['activedescendant', 'controls', 'describedby', 'details', 'errormessage', 'labelledby'].map(
    (name) => 'aria-' + name,
  ),
];

/**
 * The sample as the page itself can draw it, at once and in its final size. It holds the place of
 * the frame, which takes a moment to load, and nobody can touch it.
 */
function stillOf(markup: string, prefix: string) {
  const template = document.createElement('template');
  template.innerHTML = markup;
  const { content } = template;
  for (const script of content.querySelectorAll('script')) script.remove();
  // Its names would get in the way of those on the page, such as a second group of radio buttons.
  for (const name of ['name', 'autofocus'])
    for (const node of content.querySelectorAll(`[${name}]`)) node.removeAttribute(name);
  for (const node of content.querySelectorAll('[id]')) node.id = prefix + node.id;
  for (const name of references)
    for (const node of content.querySelectorAll(`[${name}]`))
      node.setAttribute(
        name,
        node.getAttribute(name)!.replace(/\S+/g, (id) => prefix + id),
      );
  for (const link of content.querySelectorAll('a[href^="#"]'))
    link.setAttribute('href', '#' + prefix + link.getAttribute('href')!.slice(1));
  return template.innerHTML;
}

const noop = () => {};

/**
 * The live sample waits for its icons, which are masks and are fetched once a browser draws them, and
 * for its fonts, or it would change when it has just taken the place of the picture. The fonts are
 * asked for by name: `fonts.ready` does not know yet about one that the last layout has found, and
 * with it changes every width in `ch`.
 */
function filesOf(document: Document) {
  const view = document.defaultView as Window & typeof globalThis;
  const addresses = new Set<string>();
  const fonts = new Set<string>();
  for (const element of document.querySelectorAll('main *')) {
    if (!element.checkVisibility()) continue;
    for (const part of ['', '::before', '::after']) {
      const style = view.getComputedStyle(element, part);
      const { content, maskImage, backgroundImage } = style;
      if (part && content === 'none') continue;
      fonts.add([style.fontStyle, style.fontWeight, style.fontSize, style.fontFamily].join(' '));
      for (const [, address] of (maskImage + backgroundImage).matchAll(/url\("([^"]+)"\)/g))
        addresses.add(address);
    }
  }
  const loads = [...addresses].map((address) => {
    const image = new view.Image();
    // The way a mask is fetched, so it is the same request.
    image.crossOrigin = 'anonymous';
    image.src = address;
    return image.decode().catch(noop);
  });
  const letters = '0 ' + document.querySelector('main')!.textContent;
  for (const font of fonts) loads.push(document.fonts.load(font, letters).then(noop, noop));
  // What measures its letters, such as a chart, draws itself once more when they have come.
  return Promise.all(loads)
    .then(() => document.fonts.ready)
    .then(() => new Promise((resolve) => setTimeout(resolve)));
}

/**
 * What opens below its trigger and takes the next click. An autocomplete is left out: its list stays
 * open while typing, and the frame would cover the controls below.
 */
const menus = `[data-fui='dropdown'] > [popover], [data-fui='popover'] > [popover], [data-fui='live-activity'] > [popover], [data-fui='select-menu'] [data-placement='floating']`;
/** Taller than a menu, each by its own measure: the panel of a date, a time or a color. */
const panels = `[data-part='date-surface'], [data-part='mixer'][popover]`;
const plain: Stage = {};

/**
 * How high a window is in which nothing of this closed dialog is cut off. A long one scrolls in any
 * window, so it gets no more than that of a small phone.
 */
function windowFor(dialog: HTMLDialogElement) {
  const own = dialog.getAttribute('style');
  dialog.style.cssText +=
    ';transition:none;display:flex;visibility:hidden;height:fit-content;max-height:none';
  const { offsetHeight } = dialog;
  // Hidden again before it gets its transition back, or it would now fade out.
  dialog.style.display = 'none';
  void dialog.offsetHeight;
  if (own === null) dialog.removeAttribute('style');
  else dialog.setAttribute('style', own);
  const { layout, side, size } = dialog.dataset;
  const across = layout === 'sheet' && (side === 'top' || side === 'bottom');
  // A sheet from above or below takes a part of its window, by its size. Others leave an edge.
  const part = !across || size === 'lg' ? 1 : size === 'sm' ? 0.5 : 0.85;
  const edge = !layout ? 32 : across && size === 'lg' ? 40 : 0;
  return Math.min(480, Math.ceil(offsetHeight / part) + edge);
}

export function NativePreview({
  title,
  source,
  dark,
  stage = plain,
  carrier,
  frameClasses,
  onDrawn,
}: {
  title: string;
  source: string;
  dark: boolean;
  /** Settings of the frame. The sample inside keeps its state when they change. */
  stage?: Stage;
  carrier?: Carrier;
  /** In Tailwind examples the frame doubles as the outer element of the copied markup. */
  frameClasses?: string;
  /** Tells which element carries the variables, each time a sample has been drawn. */
  onDrawn?: (element: HTMLElement | null) => void;
}) {
  /** The variables this page set. One that the sample came with is not ours to remove. */
  const set = useRef(new Set<string>());
  // These only set the first paint. Later changes reach the open document in the effects below.
  const nativeDocument = useMemo(() => {
    set.current = new Set(Object.keys(carrier?.values ?? {}));
    return placed(htmlDocument(source, title, dark, stage, carrier, frameClasses));
  }, [source, title, frameClasses]);
  const prefix = useId() + '-';
  const still = useMemo(() => stillOf(placed(source), prefix), [source, prefix]);
  const frameRef = useRef<HTMLIFrameElement>(null);
  const box = useRef<HTMLDivElement>(null);
  /** The document that the frame has drawn, with all of its components started. */
  const [arrived, setArrived] = useState('');
  const drawn = arrived === nativeDocument;
  /** The frame itself is made when the reader gets near. Until then its picture is enough. */
  const [near, setNear] = useState(false);
  useLayoutEffect(() => {
    if (near) return;
    if (box.current!.getBoundingClientRect().top < window.innerHeight) return setNear(true);
    const observer = new IntersectionObserver(
      // A busy page tells of several changes at once, and the first can be that it is still far away.
      (changes) => {
        if (changes.some(({ isIntersecting }) => isIntersecting)) setNear(true);
      },
      { rootMargin: '600px' },
    );
    observer.observe(box.current!);
    return () => observer.disconnect();
  }, [near]);
  const theme = dark ? 'dark' : 'light';
  const { look, density, direction } = stage;
  const wanted = useRef({ theme, look, density, direction, carrier });
  wanted.current = { theme, look, density, direction, carrier };
  /** Gives the frame the height of its content, once it stands on the page itself. */
  const fitted = useRef<() => void>(() => {});
  /** Brings the open document up to date with what the page asks for. */
  const dress = useRef(() => {
    const doc = frameRef.current?.contentDocument;
    if (!doc?.body) return;
    const now = wanted.current;
    doc.documentElement.dataset.theme = now.theme;
    if (now.direction) doc.documentElement.dir = now.direction;
    else doc.documentElement.removeAttribute('dir');
    if (now.density) doc.body.dataset.density = now.density;
    else delete doc.body.dataset.density;
    if (now.look) {
      const look: Look = now.look;
      loadLook(look, doc).then(() => {
        if (wanted.current.look === look && doc.body) doc.body.dataset.look = look;
      });
    } else delete doc.body.dataset.look;
    const element = (doc.defaultView as SampleWindow | null)?.carrier;
    if (!element) return;
    for (const name of set.current)
      if (now.carrier?.values[name] === undefined) element.style.removeProperty(name);
    for (const [name, value] of Object.entries(now.carrier?.values ?? {})) {
      element.style.setProperty(name, value);
      set.current.add(name);
    }
    // A dialog that is closed can be higher now, and nothing else tells.
    fitted.current();
  });
  useLayoutEffect(() => dress.current(), [theme, look, density, direction, carrier]);
  useLayoutEffect(() => {
    if (drawn) return fitted.current();
    const picture = box.current!.firstElementChild!.firstElementChild as HTMLElement;
    let element: Element | undefined = picture;
    for (const index of carrier?.path ?? []) element = element?.children[index];
    for (const [name, value] of Object.entries(carrier?.values ?? {}))
      (element as HTMLElement | undefined)?.style.setProperty(name, value);
    if (carrier) onDrawn?.((element as HTMLElement | undefined) ?? null);
    frameRef.current?.removeAttribute('style');
    // Further down nobody sees it yet.
    const stop = near ? enhance(picture) : undefined;
    // A frame has whole pixels only, in its height and in where it is. The picture follows it there.
    const measure = () => {
      const { height } = picture.getBoundingClientRect();
      const { style } = picture.parentElement!;
      const { left, top, width } = box.current!.getBoundingClientRect();
      const [x, y] = [left + window.scrollX, top + window.scrollY];
      const inner = Math.round(x + width) - Math.round(x);
      style.width = inner + 'px';
      style.setProperty('--_vw', inner / 100 + 'px');
      style.setProperty('--rest', (Math.ceil(height) - height) / 2 + 'px');
      style.setProperty('--off-x', Math.round(x) - x + 'px');
      style.setProperty('--off-y', Math.round(y) - y + 'px');
    };
    // In the next frame, because it changes the height of the box, which is watched as well. Safari
    // reports that as an error.
    let next = 0;
    const observer = new ResizeObserver(() => {
      cancelAnimationFrame(next);
      next = requestAnimationFrame(measure);
    });
    observer.observe(picture);
    observer.observe(box.current!);
    measure();
    return () => {
      observer.disconnect();
      cancelAnimationFrame(next);
      stop?.();
    };
    // A drawing such as a chart is made for one direction, so it starts again for the other.
  }, [drawn, still, near, carrier, direction]);
  const observer = useRef<ResizeObserver | null>(null);
  useEffect(() => () => observer.current?.disconnect(), []);

  function connect(frame: HTMLIFrameElement) {
    const document = frame.contentDocument;
    const content = document?.querySelector('main');
    observer.current?.disconnect();
    if (!document || !content) return;
    dress.current();
    const view = document.defaultView as SampleWindow;
    document.addEventListener('keydown', handleSearchShortcut);
    holdForms(view);
    // The options of the playground can make any dialog. An example has its room from the styles.
    const dialogs = stage === plain ? [] : [...content.querySelectorAll('dialog')];
    let dialogRoom = 0;
    const fit = () => {
      // Measure the content, whose height is independent of the centered viewport.
      const style = getComputedStyle(content);
      const above = parseFloat(style.paddingBlockStart) || 0;
      const below = parseFloat(style.paddingBlockEnd) || 0;
      const room = above + below;
      const height = Math.ceil(content.getBoundingClientRect().height - room) + 64;
      const least = room && parseFloat(getComputedStyle(frame).getPropertyValue('min-height'));
      if (!dialogs.some(({ open }) => open)) dialogRoom = Math.max(0, ...dialogs.map(windowFor));
      frame.style.height = Math.max(136, least, height, dialogRoom) + room + 'px';
      // The extra room hangs over the page around the stage, so nothing on it moves.
      frame.style.marginBlock = `${-above}px ${-below}px`;
      // What hangs over the page is above the samples that come next.
      frame.toggleAttribute('data-open', room > 0);
      // Safari gives a frame its new size a moment later, unless this asks for it.
      return document.defaultView?.visualViewport?.height;
    };
    // The observer belongs to this document and stops with it on navigation.
    observer.current = new view.ResizeObserver(() => void fit());
    // A part that never comes, such as a font, does not keep the sample from being used.
    const patience = new Promise((resolve) => setTimeout(resolve, 10_000));
    const whole = Promise.resolve(view.drawn).then(() => filesOf(document));
    void Promise.race([whole, patience]).then(() => {
      // Another sample has taken its place in the meantime.
      if (frame.contentDocument !== document) return;
      fitted.current = () => {
        // Dressing the next sample must not start watching the previous document again.
        if (frame.contentDocument !== document) return;
        fit();
        observer.current?.observe(content, { box: 'border-box' });
      };
      onDrawn?.(view.carrier ?? null);
      // Before it takes the place of the picture. With its height a moment later the browser would
      // scroll to make up for it, away from the section that a reader has just asked for.
      fit();
      setArrived(frame.srcdoc);
    });
    /** Where a panel would stand in the window: under its field, unless only above is free. */
    const opensUp = (panel: HTMLElement) => {
      const root = panel.closest('[data-fui]');
      const field = root?.querySelector('input, button, summary');
      if (!root || !field) return false;
      panel.style.display = 'block';
      const height = panel.offsetHeight + 24;
      panel.style.removeProperty('display');
      const edge = frame.getBoundingClientRect().top;
      const { top } = root.getBoundingClientRect();
      const { bottom } = field.getBoundingClientRect();
      // The header of the page stays above everything.
      return edge + bottom + height > window.innerHeight && edge + top - height > 72;
    };
    // Before the menu looks for a side, or it would open toward the smaller one.
    const makeRoom = ({ target, newState }: ToggleEvent) => {
      const opened = target as HTMLElement;
      const tall = opened.matches(panels);
      if (!tall && !opened.matches(menus)) return;
      // The sidebar fills its frame like a window, so its menus stay inside. A sheet at the lower
      // edge of a narrow window needs no room below its trigger either.
      if (opened.closest("[data-fui='sidebar'], [data-narrow='sheet']")) return;
      const opening = newState === 'open';
      const up = opening && tall && opensUp(opened);
      content.toggleAttribute('data-menu-open', opening && !up);
      content.toggleAttribute('data-menu-above', up);
      // Over the bar with the sections, which would cut the panel off.
      frame.toggleAttribute('data-over', up);
      // Its height shows once it is open. Until then a panel gets more room than any needs, or
      // it would take its place among the fields, as it does in a low window.
      if (tall && opening) content.style.setProperty('--menu-room', '60rem');
      else content.style.removeProperty('--menu-room');
      fit();
    };
    document.addEventListener('beforetoggle', makeRoom, true);
    /** Give back the room that an open panel does not need. The next month can have a week more. */
    const trim = (panel: HTMLElement) => {
      const box = panel.getBoundingClientRect();
      const up = content.hasAttribute('data-menu-above');
      const spare = (up ? box.top : frame.clientHeight - box.bottom) - 72;
      const room = parseFloat(content.style.getPropertyValue('--menu-room')) * 16 || 0;
      const next = Math.max(0, room - spare);
      content.style.setProperty('--menu-room', next / 16 + 'rem');
      // The top of the frame comes down by as much as the panel goes up in it.
      if (up) panel.style.top = parseFloat(panel.style.top) - (room - next) + 'px';
      fit();
    };
    // A menu or a dialog cannot see the window around its frame, so near the bottom the page
    // moves up, as far as its first line stays in view.
    const reveal = ({ target, newState }: ToggleEvent) => {
      const opened = target as HTMLElement;
      if (opened.localName === 'dialog') frame.toggleAttribute('data-modal', newState === 'open');
      // A pillbox folds out by itself, over what is below it.
      if (opened.matches("[data-fui='pillbox'] > details")) {
        content.toggleAttribute('data-menu-open', newState === 'open');
        content.style.setProperty('--menu-room', '0rem');
        // The list hangs under the field, so the field says nothing about its height.
        if (newState === 'open') trim(opened.querySelector("[data-part='choices']") ?? opened);
        else content.style.removeProperty('--menu-room');
        return void fit();
      }
      if (newState !== 'open' || !opened.matches([menus, panels, 'dialog'].join())) return;
      // Nothing moves under a pointer that only passes by.
      if (opened.closest('[data-hover]') && matchMedia('(hover: hover)').matches) return;
      requestAnimationFrame(() => {
        if (opened.matches(panels) && content.style.getPropertyValue('--menu-room')) trim(opened);
        const { top } = frame.getBoundingClientRect();
        const box = opened.getBoundingClientRect();
        // Below the bars of the page, where what opens upward can end too.
        const above = top + box.top - parseFloat(getComputedStyle(frame).scrollMarginBlockStart);
        const below = top + box.bottom + 16 - window.innerHeight;
        const far = above < 0 ? above : Math.max(0, Math.min(below, above));
        const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
        if (far) window.scrollBy({ top: far, behavior: calm ? 'instant' : 'smooth' });
      });
    };
    document.addEventListener('toggle', reveal, true);
  }

  return (
    <div ref={box} className="native-preview" data-drawn={drawn || undefined}>
      {!drawn && (
        <div
          className="native-still"
          inert
          aria-hidden="true"
          dir={direction}
          data-density={density}
        >
          <div
            data-preview-content=""
            className={frameClasses}
            dangerouslySetInnerHTML={{ __html: still }}
          />
        </div>
      )}
      {near && (
        <iframe
          ref={frameRef}
          aria-label={title}
          srcDoc={nativeDocument}
          onLoad={(event) => connect(event.currentTarget)}
        />
      )}
    </div>
  );
}
