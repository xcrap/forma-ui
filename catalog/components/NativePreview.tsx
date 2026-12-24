import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { loadLook, type Look } from '@forma-ui/core/theme';
import '../styles/preview.css';
import previewStyles from '../styles/preview.css?raw';
import type { Stage } from '../playground/address';
import type { KnobValues } from '../playground/knobs';
import { handleSearchShortcut } from '../search-shortcut';

/** The element of a sample that carries style variables, found before any script moves things. */
export type Carrier = { path: readonly number[]; values: KnobValues };
type SampleWindow = Window & { carrier?: HTMLElement };

function htmlDocument(
  markup: string,
  title: string,
  dark: boolean,
  { look, density, direction }: Stage,
  carrier?: Carrier,
) {
  // Only checked-in examples are rendered here. The module and stylesheet are the public native entry points.
  return `<!doctype html><html lang="en" data-ui="page" data-theme="${dark ? 'dark' : 'light'}"${direction ? ` dir="${direction}"` : ''}><head><meta charset="utf-8"><title>${title}</title>
    <meta name="color-scheme" content="${dark ? 'dark' : 'light'}"><meta name="viewport" content="width=device-width,initial-scale=1"><base target="_parent">
    <link rel="stylesheet" href="/forma/styles/index.css">${look ? `<link rel="stylesheet" href="/forma/styles/themes/${look}.css">` : ''}
    <style>
      /* Shares the token layer, like the catalog's own reset, so component rules always win. */
      @layer fui.tokens{*,*::before,*::after{box-sizing:border-box}
        :where(:not([data-ui])):focus-visible{outline:var(--fui-ring-width) solid var(--fui-focus);outline-offset:var(--fui-ring-offset)}}
      html,body{margin:0;min-height:100%;color:var(--fui-text)}
      body{font:14px/1.5 var(--fui-font);-webkit-font-smoothing:antialiased;-moz-osx-font-smoothing:grayscale;display:grid;grid-template-columns:minmax(0,1fr);align-content:center;justify-items:center;min-height:100vh;padding:1rem}
      ${previewStyles}
    </style></head><body${look ? ` data-look="${look}"` : ''}${density ? ` data-density="${density}"` : ''}><main data-preview-content>${markup}</main>
    ${carrier ? `<script>{let node=document.querySelector('main');for(const index of ${JSON.stringify(carrier.path)})node=node?.children[index];window.carrier=node;for(const [name,value] of Object.entries(${JSON.stringify(carrier.values)}))node?.style.setProperty(name,value)}</script>` : ''}
    <script type="module">import { enhance } from '/forma/src/index.js'; import { syncTheme } from '/forma/src/theme.js'; enhance(); syncTheme(document, window.parent);</script></body></html>`;
}

/**
 * What opens below its trigger and takes the next click. An autocomplete is left out: its list stays
 * open while typing, and the frame would cover the controls below.
 */
const menus = `[data-ui='dropdown'] > [popover], [data-ui='select-menu'] [data-placement='floating']`;
/** Taller than a menu, each by its own measure: the panel of a date, a time or a color. */
const panels = `[data-part='date-surface'], [data-part='mixer'][popover]`;
const plain: Stage = {};

export function NativePreview({
  title,
  source,
  dark,
  stage = plain,
  carrier,
  onDrawn,
}: {
  title: string;
  source: string;
  dark: boolean;
  /** Settings of the frame. The sample inside keeps its state when they change. */
  stage?: Stage;
  carrier?: Carrier;
  /** Tells which element carries the variables, each time a sample has been drawn. */
  onDrawn?: (element: HTMLElement | null) => void;
}) {
  /** The variables this page set. One that the sample came with is not ours to remove. */
  const set = useRef(new Set<string>());
  // These only set the first paint. Later changes reach the open document in the effects below.
  const nativeDocument = useMemo(() => {
    set.current = new Set(Object.keys(carrier?.values ?? {}));
    return htmlDocument(source, title, dark, stage, carrier);
  }, [source, title]);
  const frameRef = useRef<HTMLIFrameElement>(null);
  const theme = dark ? 'dark' : 'light';
  const { look, density, direction } = stage;
  const wanted = useRef({ theme, look, density, direction, carrier });
  wanted.current = { theme, look, density, direction, carrier };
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
  });
  useLayoutEffect(() => dress.current(), [theme, look, density, direction, carrier]);
  const observer = useRef<ResizeObserver | null>(null);
  useEffect(() => () => observer.current?.disconnect(), []);

  return (
    <iframe
      ref={frameRef}
      aria-label={title}
      srcDoc={nativeDocument}
      onLoad={(event) => {
        const frame = event.currentTarget;
        const document = frame.contentDocument;
        const content = document?.querySelector('main');
        observer.current?.disconnect();
        if (!document || !content) return;
        dress.current();
        onDrawn?.((document.defaultView as SampleWindow | null)?.carrier ?? null);
        document.addEventListener('keydown', handleSearchShortcut);
        const fit = () => {
          // Measure the content, whose height is independent of the centered viewport.
          const style = getComputedStyle(content);
          const above = parseFloat(style.paddingBlockStart) || 0;
          const below = parseFloat(style.paddingBlockEnd) || 0;
          const room = above + below;
          const height = Math.ceil(content.getBoundingClientRect().height - room) + 64;
          const least = room && parseFloat(getComputedStyle(frame).getPropertyValue('min-height'));
          frame.style.height = Math.max(136, least, height) + room + 'px';
          // The extra room hangs over the page around the stage, so nothing on it moves.
          frame.style.marginBlock = `${-above}px ${-below}px`;
          // Safari gives a frame its new size a moment later, unless this asks for it.
          return document.defaultView?.visualViewport?.height;
        };
        observer.current = new ResizeObserver(() => void fit());
        observer.current.observe(content, { box: 'border-box' });
        fit();
        /** Where a panel would stand in the window: under its field, unless only above is free. */
        const opensUp = (panel: HTMLElement) => {
          const root = panel.closest('[data-ui]');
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
          // The sidebar fills its frame like a window, so its menus stay inside.
          if (opened.closest("[data-ui='sidebar']")) return;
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
          // A pillbox folds out by itself, over what is below it.
          if (opened.matches("[data-ui='pillbox'] > details")) {
            content.toggleAttribute('data-menu-open', newState === 'open');
            content.style.setProperty('--menu-room', '0rem');
            if (newState === 'open') trim(opened);
            else content.style.removeProperty('--menu-room');
            return void fit();
          }
          if (newState !== 'open' || !opened.matches([menus, panels, 'dialog'].join())) return;
          requestAnimationFrame(() => {
            if (opened.matches(panels) && content.style.getPropertyValue('--menu-room'))
              trim(opened);
            const { top } = frame.getBoundingClientRect();
            const box = opened.getBoundingClientRect();
            const below = Math.min(top + box.bottom + 16 - window.innerHeight, top + box.top - 80);
            const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
            if (below > 0) window.scrollBy({ top: below, behavior: calm ? 'instant' : 'smooth' });
          });
        };
        document.addEventListener('toggle', reveal, true);
      }}
    />
  );
}
