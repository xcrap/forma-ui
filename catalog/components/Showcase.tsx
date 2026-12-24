import { useEffect, useRef, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { readTheme, watchTheme } from '@forma-ui/core/theme';
import '../styles/documentation.css';
import '../styles/showcase.css';

const files: Record<string, string> = import.meta.glob(
  ['../../examples/html/worlds/*/theme.css', '../../examples/html/worlds/*/page.css'],
  { query: '?raw', import: 'default', eager: true },
);

const pages = [
  {
    id: 'desk',
    name: 'Editorial desk',
    href: '/examples/html/',
    text: 'The working day of a small magazine: stories, a plan of the issue, drafts and people.',
  },
  {
    id: 'ferry',
    name: 'Dois Ilhéus',
    href: '/examples/html/worlds/ferry/',
    text: 'Departures and tickets for a ferry between three islands, read from across a quay.',
  },
  {
    id: 'press',
    name: 'Caixa Baixa',
    href: '/examples/html/worlds/press/',
    text: 'A letterpress shop with two inks, and a print you set yourself.',
  },
  {
    id: 'weather',
    name: 'Corvo station',
    href: '/examples/html/worlds/weather/',
    text: 'Pressure, wind and sea on the smallest island of the Azores, over one rough day.',
  },
] as const;
type Page = (typeof pages)[number];

/** What a page writes for a variable. It can point at others in the same two files. */
function read(id: string, name: string, depth = 0): string | undefined {
  const source = ['theme', 'page']
    .map((file) => files[`../../examples/html/worlds/${id}/${file}.css`] ?? '')
    .join('\n')
    .replace(/\/\*[\s\S]*?\*\//g, '');
  const value = source
    .match(new RegExp(name + ':\\s*([^;]+);'))?.[1]
    .replace(/\s+/g, ' ')
    .trim();
  if (!value || depth > 4) return value;
  return value.replace(/var\((--[\w-]+)\)/g, (all, other) => read(id, other, depth + 1) ?? all);
}
const isMade = ({ id }: Page) =>
  id === 'desk' || `../../examples/html/worlds/${id}/theme.css` in files;

const made = pages.filter(isMade);

/** The page's own paper, ink and face, so its place looks right before the page itself is there. */
const look = (id: string) => ({
  background: read(id, '--ui-bg'),
  color: read(id, '--ui-text'),
  fontFamily: read(id, '--ui-font'),
});

/** A few of the variables that set a page apart, as its own stylesheet has them. */
function Variables({ id }: { id: string }) {
  const [theme, setTheme] = useState(readTheme);
  useEffect(() => watchTheme(setTheme), []);
  // The desk has no theme of its own. It wears the one that is set on this site.
  const own: Record<string, string> = {
    '--ui-font': 'DM Sans',
    '--ui-radius': theme.radius / 16 + 'rem',
    '--ui-control-height': theme.height / 16 + 'rem',
  };
  const value = (name: string) => (id === 'desk' ? own[name] : (read(id, name) ?? own[name]));
  return (
    <dl>
      {['--ui-bg', '--ui-text', '--ui-accent'].map((name) => (
        <div key={name}>
          <dt>{name}</dt>
          <dd>
            {(['light', 'dark'] as const).map((side) => (
              <i
                key={side}
                role="img"
                aria-label={side}
                data-theme={side}
                style={{ background: id === 'desk' ? `var(${name})` : value(name) }}
              />
            ))}
          </dd>
        </div>
      ))}
      {['--ui-font', '--ui-radius', '--ui-control-height'].map((name) => (
        <div key={name}>
          <dt>{name}</dt>
          <dd>{(value(name) ?? '').split(',')[0].replaceAll("'", '')}</dd>
        </div>
      ))}
    </dl>
  );
}

const phone = window.matchMedia('(width < 48rem)');

/**
 * The page itself, at the width that it was drawn for, scaled to its place. It loads when it comes
 * near and leaves when it is far, and on a phone only the one in the middle of the window is there.
 */
function Frame({ page }: { page: Page }) {
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [near, setNear] = useState(false);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const size = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    size.observe(box.current!);
    const place = new IntersectionObserver(
      ([entry]) => {
        setNear(entry.isIntersecting);
        if (!entry.isIntersecting) setReady(false);
      },
      { rootMargin: phone.matches ? '-49% 0px -49% 0px' : '30% 0px' },
    );
    place.observe(box.current!);
    return () => {
      size.disconnect();
      place.disconnect();
    };
  }, []);
  const drawn = width < 560 ? 390 : 1440;
  return (
    <div className="show-frame" ref={box} style={look(page.id)} inert aria-hidden="true">
      <strong data-gone={ready || undefined}>{page.name}</strong>
      {near && width > 0 && (
        <iframe
          src={page.href}
          title={page.name}
          tabIndex={-1}
          data-ready={ready || undefined}
          onLoad={() => setReady(true)}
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
      <header className="doc-heading">
        <h1>Showcase</h1>
        <p>
          {['One', 'Two', 'Three', 'Four'][made.length - 1]} finished pages in plain HTML. The
          components are the same in each. The variables and the layout are the page’s own.
        </p>
      </header>
      {pages.map((page) => (
        <article className="show" key={page.id} aria-labelledby={'show-' + page.id}>
          {isMade(page) ? (
            <Frame page={page} />
          ) : (
            <div className="show-frame" data-empty="">
              <p>This page is still being made.</p>
            </div>
          )}
          <div className="show-text">
            <h2 id={'show-' + page.id}>
              {isMade(page) ? <a href={page.href}>{page.name}</a> : page.name}
            </h2>
            <p>{page.text}</p>
            {isMade(page) && (
              <>
                <span className="show-open" aria-hidden="true">
                  Open the page <ArrowRight />
                </span>
                <Variables id={page.id} />
              </>
            )}
          </div>
        </article>
      ))}
    </div>
  );
}

/** The same four pages as posters: their names, set in their own paper, ink and face. */
export function Posters() {
  return (
    <section className="posters" aria-labelledby="posters-title">
      <header>
        <h2 id="posters-title">
          One library, {['one look', 'two looks', 'three looks', 'four looks'][made.length - 1]}
        </h2>
        <a href="#/showcase">
          See the showcase <ArrowRight aria-hidden="true" />
        </a>
      </header>
      <ul>
        {made.map((page) => (
          <li key={page.id}>
            <a href={page.href} style={look(page.id)}>
              <strong>{page.name}</strong>
              <span>{page.text}</span>
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
