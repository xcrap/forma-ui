import { useEffect, useMemo, useRef } from 'react';
import '../styles/preview.css';
import previewStyles from '../styles/preview.css?raw';
import { handleSearchShortcut } from '../search-shortcut';
function htmlDocument(markup: string, title: string, dark: boolean) {
  // Only checked-in examples are rendered here. The module and stylesheet are the public native entry points.
  return `<!doctype html><html lang="en" data-ui="page" data-theme="${dark ? 'dark' : 'light'}"><head><meta charset="utf-8"><title>${title}</title>
    <meta name="viewport" content="width=device-width,initial-scale=1"><base target="_parent">
    <link rel="stylesheet" href="/forma/styles/index.css">
    <style>
      /* Shares the token layer, like the catalog's own reset, so component rules always win. */
      @layer ui.tokens{*,*::before,*::after{box-sizing:border-box}
        :where(:not([data-ui])):focus-visible{outline:var(--ui-ring-width) solid var(--ui-focus);outline-offset:var(--ui-ring-offset)}}
      html,body{margin:0;min-height:100%;color:var(--ui-text)}
      body{font:14px/1.5 var(--ui-font);-webkit-font-smoothing:antialiased;-moz-osx-font-smoothing:grayscale;display:grid;grid-template-columns:minmax(0,1fr);align-content:center;justify-items:center;min-height:100vh;padding:1rem}
      ${previewStyles}
    </style></head><body><main data-preview-content>${markup}</main>
    <script type="module">import { enhance } from '/forma/src/index.js'; import { syncTheme } from '/forma/src/theme.js'; enhance(); syncTheme(document, window.parent);</script></body></html>`;
}

/**
 * What opens below its trigger and takes the next click. An autocomplete is left out: its list stays
 * open while typing, and the frame would cover the controls below. A date picker is taller than this.
 */
const menus = `[data-ui='dropdown'] > [popover], [data-ui='select-menu'] [data-placement='floating']`;

export function NativePreview({
  title,
  source,
  dark,
}: {
  title: string;
  source: string;
  dark: boolean;
}) {
  // The mode only sets the first paint. Later changes reach the open document in the effect below.
  const nativeDocument = useMemo(() => htmlDocument(source, title, dark), [source, title]);
  const frameRef = useRef<HTMLIFrameElement>(null);
  const theme = dark ? 'dark' : 'light';
  useEffect(() => {
    const root = frameRef.current?.contentDocument?.documentElement;
    if (root) root.dataset.theme = theme;
  }, [theme]);
  const observer = useRef<ResizeObserver | null>(null);
  useEffect(() => () => observer.current?.disconnect(), []);

  return (
    <iframe
      ref={frameRef}
      title={title}
      srcDoc={nativeDocument}
      onLoad={(event) => {
        const frame = event.currentTarget;
        const document = frame.contentDocument;
        const content = document?.querySelector('main');
        observer.current?.disconnect();
        if (!document || !content) return;
        document.documentElement.dataset.theme = theme;
        document.addEventListener('keydown', handleSearchShortcut);
        const fit = () => {
          // Measure the content, whose height is independent of the centered viewport.
          const room = parseFloat(getComputedStyle(content).paddingBlockEnd) || 0;
          const height = Math.ceil(content.getBoundingClientRect().height - room) + 64;
          const least = room && parseFloat(getComputedStyle(frame).getPropertyValue('min-height'));
          frame.style.height = Math.max(136, least, height) + room + 'px';
          // The extra room hangs over the code below, so nothing on the page moves.
          frame.style.marginBlockEnd = -room + 'px';
        };
        observer.current = new ResizeObserver(fit);
        observer.current.observe(content, { box: 'border-box' });
        fit();
        // Before the menu looks for a side, or it would open toward the smaller one.
        const makeRoom = ({ target, newState }: ToggleEvent) => {
          const menu = target as Element;
          if (!menu.matches(menus)) return;
          // The sidebar fills its frame like a window, so its menus stay inside.
          if (menu.closest("[data-ui='sidebar']")) return;
          content.toggleAttribute('data-menu-open', newState === 'open');
          fit();
        };
        document.addEventListener('beforetoggle', makeRoom, true);
        // The menu cannot see the window around its frame, so near the bottom the page moves up.
        const reveal = ({ target, newState }: ToggleEvent) => {
          const menu = target as Element;
          if (newState !== 'open' || !menu.matches(menus)) return;
          requestAnimationFrame(() => {
            const below =
              frame.getBoundingClientRect().top +
              menu.getBoundingClientRect().bottom +
              16 -
              window.innerHeight;
            const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
            if (below > 0) window.scrollBy({ top: below, behavior: calm ? 'instant' : 'smooth' });
          });
        };
        document.addEventListener('toggle', reveal, true);
      }}
    />
  );
}
