import { useEffect, useMemo, useRef } from 'react';
import '../styles/preview.css';
import previewStyles from '../styles/preview.css?raw';
import { handleSearchShortcut } from '../search-shortcut';
function htmlDocument(markup: string, title: string) {
  // Only checked-in examples are rendered here. The module and stylesheet are the public native entry points.
  const initialTheme = document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
  return `<!doctype html><html lang="en" data-theme="${initialTheme}"><head><meta charset="utf-8"><title>${title}</title>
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

export function NativePreview({
  title,
  source,
  dark,
}: {
  title: string;
  source: string;
  dark: boolean;
}) {
  const nativeDocument = useMemo(() => htmlDocument(source, title), [source, title]);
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
          const height = Math.max(168, Math.ceil(content.getBoundingClientRect().height) + 80);
          frame.style.height = height + 'px';
        };
        observer.current = new ResizeObserver(fit);
        observer.current.observe(content);
        fit();
      }}
    />
  );
}
