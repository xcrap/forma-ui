import { useEffect, useRef, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import '../styles/showcase.css';

const files: Record<string, string> = import.meta.glob(
  ['../../examples/html/theme.css', '../../examples/html/*/theme.css'],
  { query: '?raw', import: 'default', eager: true },
);

type Page = { id: string; folder: string; name: string; text: string };
const pages: Page[] = [
  {
    id: 'admin',
    folder: 'admin/',
    name: 'Tidewheel',
    text: 'The admin of a small pottery shop: orders to ship, products to edit and discount codes to set, with real filters, bulk actions and undo.',
  },
  {
    id: 'journal',
    folder: '',
    name: 'Island Journal',
    text: 'A magazine to read, with three long stories, twelve issues and a page to order them in print.',
  },
  {
    id: 'turno',
    folder: 'turno/',
    name: 'Turno',
    text: 'A shift planner for cafés, with a working week on the first screen, and its prices, changes and sign-up.',
  },
  {
    id: 'mail',
    folder: 'mail/',
    name: 'Correio',
    text: 'Shared mail for a small team, with assignment, notes, saved answers and shortcuts.',
  },
];
const root = '../../examples/html/';
const href = ({ folder }: Page) => '/examples/html/' + folder;
const count = ['No', 'One', 'Two', 'Three', 'Four', 'Five'][pages.length];

/** What a page writes for a variable. It can point at others in the same file. */
function read(page: Page, name: string, depth = 0): string | undefined {
  // The admin wears a look of the library as it is, so it has no theme file.
  const source = (files[`${root}${page.folder}theme.css`] ?? '').replace(/\/\*[\s\S]*?\*\//g, '');
  const value = source
    .match(new RegExp(name + ':\\s*([^;]+);'))?.[1]
    .replace(/\s+/g, ' ')
    .trim();
  if (!value || depth > 4) return value;
  return value.replace(/var\((--[\w-]+)\)/g, (all, other) => read(page, other, depth + 1) ?? all);
}
/** A color as the page has it by day and by night. */
function color(page: Page, name: 'bg' | 'text') {
  const [day, night] = ['', '-dark'].map((side) => read(page, `--fui-look-${name}${side}`));
  return day ? `light-dark(${day}, ${night ?? day})` : read(page, '--fui-' + name);
}
/** The page's own paper, ink and face, so its place looks right before the page itself is there. */
const look = (page: Page) => ({
  background: color(page, 'bg'),
  color: color(page, 'text'),
  fontFamily: read(page, '--fui-font'),
});

/**
 * Whether the page in a frame can be shown: parsed, styled and with its scripts run, while its
 * images may still be on their way. Undefined until that is known. An address without a page is
 * answered with this site, which must not appear inside itself.
 */
function arrived({ contentWindow: view }: HTMLIFrameElement) {
  if (!view || view.location.href === 'about:blank') return;
  const [visit] = view.performance.getEntriesByType('navigation') as PerformanceNavigationTiming[];
  if (visit?.domContentLoadedEventEnd) return !view.document.getElementById('root');
}

/**
 * The page itself, at the width that it was drawn for, scaled to its place. It loads one window
 * ahead of the reader and then stays, so it is there on the way back as well.
 */
function Frame({ page }: { page: Page }) {
  const box = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLIFrameElement>(null);
  const [width, setWidth] = useState(0);
  const [near, setNear] = useState(false);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const size = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    size.observe(box.current!);
    const place = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        setNear(true);
        place.disconnect();
      },
      { rootMargin: '100% 0px' },
    );
    place.observe(box.current!);
    return () => {
      size.disconnect();
      place.disconnect();
    };
  }, []);
  useEffect(() => {
    if (!near) return;
    const timer = setInterval(() => {
      const answer = frame.current ? arrived(frame.current) : undefined;
      if (answer === undefined) return;
      clearInterval(timer);
      setReady(answer);
    }, 50);
    return () => clearInterval(timer);
  }, [near]);
  // Never drawn smaller than four fifths, so its text can be read here as well.
  const drawn = width < 560 ? 390 : Math.min(1440, Math.round(width * 1.2));
  return (
    <div className="show-frame" ref={box} style={look(page)} inert aria-hidden="true">
      <strong data-gone={ready || undefined}>{page.name}</strong>
      {near && width > 0 && (
        <iframe
          ref={frame}
          src={href(page)}
          title={page.name}
          tabIndex={-1}
          data-ready={ready || undefined}
          style={{
            width: drawn,
            height: (100 * drawn) / width + '%',
            scale: String(width / drawn),
          }}
        />
      )}
    </div>
  );
}

export function Showcase() {
  return (
    <div className="showcase">
      <header>
        <h1>Showcase</h1>
        <p>
          {count} finished products in plain HTML. They share the same components, and each one is
          laid out for its own work.
        </p>
      </header>
      {pages.map((page) => (
        <article className="show" key={page.id} aria-labelledby={'show-' + page.id}>
          <div className="show-text">
            <h2 id={'show-' + page.id}>
              <a href={href(page)} style={{ fontFamily: read(page, '--fui-font') }}>
                {page.name}
              </a>
            </h2>
            <p>{page.text}</p>
            <span className="show-link" aria-hidden="true">
              Open it <ArrowRight />
            </span>
          </div>
          <Frame page={page} />
        </article>
      ))}
    </div>
  );
}
