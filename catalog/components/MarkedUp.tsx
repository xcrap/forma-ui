import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type PointerEvent,
  type ReactNode,
} from 'react';
import { flushSync } from 'react-dom';
import { Undo2 } from 'lucide-react';
import harbour from '../../examples/html/art/harbour.webp';
import { ThemeSource } from './ThemeSource';
import '../styles/marked-up.css';

/*
  The first screen is a page of native elements with its markup written in the margins. A mark is
  the attribute itself: striking it out removes `data-ui` from the document, so the element shows
  what the browser draws on its own. The site's stylesheet leaves these elements alone.
*/
const order = [
  'title',
  'lead',
  'start',
  'link',
  'story',
  'intro',
  'harbor',
  'tides',
  'copy',
  'photo',
  'time',
  'feet',
  'notes',
] as const;
type MarkId = (typeof order)[number];
type Struck = ReadonlySet<MarkId>;

/*
  The page tells the tides of three harbors. One wave stands in for the sea, so the table and the
  slider always agree. The times are samples, and the page says so.
*/
const harbors = {
  Horta: { first: 3.87, reach: 0.46 },
  'Ponta Delgada': { first: 4.35, reach: 0.52 },
  'Santa Cruz das Flores': { first: 3.15, reach: 0.41 },
};
type Harbor = keyof typeof harbors;
const period = 12.42;
const heightAt = (harbor: Harbor, hour: number) => {
  const { first, reach } = harbors[harbor];
  return (
    1 + reach * Math.cos(((hour - first) / period) * 2 * Math.PI) - 0.04 * Math.cos(hour / 3.8)
  );
};
const tidesAt = (harbor: Harbor) =>
  [0, 1, 2, 3].map((turn) => {
    const hour = harbors[harbor].first + (turn * period) / 2;
    return {
      tide: turn % 2 ? 'Low' : 'High',
      time: clock(hour * 60),
      height: heightAt(harbor, hour),
    };
  });
function clock(minutes: number) {
  const whole = Math.round(minutes);
  return [Math.floor(whole / 60), whole % 60]
    .map((part) => String(part).padStart(2, '0'))
    .join(':');
}

const nothing: Struck = new Set();
const everything: Struck = new Set(order);
const played = 'forma-marks-played';
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** The marks land once per visit. Storage can be unavailable, and then they are simply in place. */
function firstVisit() {
  try {
    if (calm() || sessionStorage.getItem(played)) return false;
    sessionStorage.setItem(played, '1');
    return true;
  } catch {
    return false;
  }
}

/** Two margins need this much window. Below it the page is one tall column. */
const twoMargins = matchMedia('(width >= 77rem)');
const watchMargins = (listener: () => void) => {
  twoMargins.addEventListener('change', listener);
  return () => twoMargins.removeEventListener('change', listener);
};

/** Which marks a pointer crossed on its way from one place to the next, however far apart. */
function crossed(marks: Element[], from: DOMPointReadOnly, to: DOMPointReadOnly) {
  const boxes = marks.map((mark) => mark.getBoundingClientRect());
  return marks.filter((mark, index) => {
    const box = boxes[index];
    // Marks end at one line and differ in length. The whole margin counts as the mark.
    const side = boxes.filter((other) => other.right > box.left && other.left < box.right);
    const top = Math.max(box.top, Math.min(from.y, to.y));
    const bottom = Math.min(box.bottom, Math.max(from.y, to.y));
    if (top > bottom) return false;
    const at = (y: number) =>
      from.y === to.y ? to.x : from.x + ((y - from.y) / (to.y - from.y)) * (to.x - from.x);
    return (
      Math.max(at(top), at(bottom)) >= Math.min(...side.map((other) => other.left)) &&
      Math.min(at(top), at(bottom)) <= Math.max(...side.map((other) => other.right))
    );
  });
}

/** What is on screen now, laid over the slot so the change below it can be uncovered. */
function coverOf(slot: HTMLElement) {
  const cover = slot.cloneNode(true) as HTMLElement;
  const live = slot.querySelectorAll<HTMLInputElement | HTMLSelectElement>('input, select');
  cover
    .querySelectorAll<HTMLInputElement | HTMLSelectElement>('input, select')
    .forEach((copy, i) => {
      copy.value = live[i].value;
      if ('checked' in copy) copy.checked = (live[i] as HTMLInputElement).checked;
    });
  for (const node of [cover, ...cover.querySelectorAll('[id], [name]')]) {
    node.removeAttribute('id');
    node.removeAttribute('name');
  }
  cover.className = 'copy-cover';
  cover.removeAttribute('style');
  cover.inert = true;
  cover.setAttribute('aria-hidden', 'true');
  return cover;
}

export function MarkedUp({ count }: { count: number }) {
  const page = useRef<HTMLElement>(null);
  const slots = useRef(new Map<MarkId, HTMLElement>());
  const [struck, setStruck] = useState<Struck>(nothing);
  const current = useRef<Struck>(nothing);
  const painting = useRef<{ strike: boolean; at: DOMPointReadOnly } | null>(null);
  /** The press has struck the mark already, so the click that follows has nothing to do. */
  const pressed = useRef(false);
  const wide = useSyncExternalStore(watchMargins, () => twoMargins.matches);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const [announcement, setAnnouncement] = useState('');
  /** The marks are landing on their own, so there is nothing to restore yet. */
  const [playing, setPlaying] = useState(false);
  const [harbor, setHarbor] = useState<Harbor>('Horta');
  const [minutes, setMinutes] = useState(14 * 60 + 30);
  const [feet, setFeet] = useState(false);
  const [copied, setCopied] = useState(false);

  /** Every change passes here: hold the space, swap the attributes, uncover the result. */
  function change(next: Struck, { animate = true, cascade = false, inEffect = false } = {}) {
    const changed = order.filter((id) => next.has(id) !== current.current.has(id));
    if (!changed.length) return;
    const moving = animate && !calm();
    const covers: [HTMLElement, HTMLElement][] = [];
    for (const id of changed) {
      const slot = slots.current.get(id);
      if (!slot) continue;
      // Exactly the finished height: a browser heading has margins that would push the page down.
      if (next.has(id)) slot.style.blockSize = slot.getBoundingClientRect().height + 'px';
      slot.parentElement!.querySelector('.copy-cover')?.remove();
      if (moving) covers.push([slot, coverOf(slot)]);
    }
    current.current = next;
    // Inside an effect React is still at work, and applies the change itself before the next paint.
    if (inEffect) setStruck(next);
    else flushSync(() => setStruck(next));
    for (const id of changed)
      if (!next.has(id)) slots.current.get(id)?.style.removeProperty('block-size');
    const top = covers.length ? covers[0][0].getBoundingClientRect().top : 0;
    for (const [slot, cover] of covers) {
      slot.after(cover);
      const right = (slot.dataset.side === 'end') !== (getComputedStyle(slot).direction === 'rtl');
      // The new state is uncovered from the margin its mark sits in.
      const gone = right ? 'inset(-8px 101% -8px -8px)' : 'inset(-8px -8px -8px 101%)';
      cover.animate([{ clipPath: 'inset(-8px)' }, { clipPath: gone }], {
        duration: 340,
        delay: cascade ? Math.max(0, slot.getBoundingClientRect().top - top) * 0.4 : 0,
        easing: 'cubic-bezier(0.45, 0, 0.1, 1)',
        fill: 'both',
      }).onfinish = () => cover.remove();
    }
  }
  function set(ids: MarkId[], strike: boolean, animate = true) {
    stop();
    // The stylesheet carries everything. Bringing one mark back brings the link back with it.
    if (ids.includes('link'))
      return change(strike ? everything : nothing, { animate, cascade: true });
    const next = new Set(current.current);
    for (const id of ids) {
      if (strike) next.add(id);
      else {
        next.delete(id);
        next.delete('link');
      }
    }
    change(next, { animate });
  }
  function restore(animate = true) {
    stop();
    change(nothing, { animate, cascade: true });
  }
  function stop() {
    timers.current.forEach(clearTimeout);
    timers.current = [];
    setPlaying(false);
  }

  // The finished heights are measured first, so the marks land without moving anything.
  useLayoutEffect(() => {
    const { dataset } = document.documentElement;
    const seen = dataset.opening === 'seen';
    delete dataset.opening;
    if (!firstVisit()) return;
    const later = (delay: number, run: () => void) => timers.current.push(setTimeout(run, delay));
    setPlaying(true);
    // On a slow connection the finished headline is on screen already, and it stays.
    if (!seen) {
      change(everything, { animate: false, inEffect: true });
      let next = new Set(everything);
      order.forEach((id, index) =>
        later(260 + index * 85, () => {
          next = new Set(next);
          next.delete(id);
          change(next);
        }),
      );
    }
    // Then one mark shows what a strike does and puts itself back. Any touch cancels it.
    const demonstration = seen ? 1200 : 2900;
    later(demonstration, () => {
      if (page.current?.querySelector('.mark:hover, .theme-css:hover, :focus')) return;
      // The first of these that can be seen whole. In a low window the table is below its edge.
      const shown = (['tides', 'start', 'lead', 'title'] as const).find((id) => {
        const { top, bottom } = slots.current.get(id)!.getBoundingClientRect();
        const bars = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop);
        return top >= bars && bottom <= innerHeight;
      });
      if (shown) change(new Set([shown]));
    });
    later(demonstration + 1400, () => {
      change(nothing);
      setPlaying(false);
    });
    return () => {
      stop();
      change(nothing, { animate: false, inEffect: true });
    };
  }, []);
  useEffect(() => {
    // The held heights belong to one width. At another, struck elements take the room they need.
    let width = innerWidth;
    const resize = () => {
      if (innerWidth === width) return;
      width = innerWidth;
      for (const slot of slots.current.values()) slot.style.removeProperty('block-size');
    };
    window.addEventListener('resize', resize);
    return () => window.removeEventListener('resize', resize);
  }, []);
  useEffect(() => {
    const listeners = new AbortController();
    const { signal } = listeners;
    const release = () => (painting.current = null);
    window.addEventListener('pointerup', release, { signal });
    window.addEventListener('pointercancel', release, { signal });
    window.addEventListener(
      'pointermove',
      (event) => {
        if (!painting.current) return;
        if (!(event.buttons & 1)) return release();
        const { strike, at } = painting.current;
        const to = new DOMPointReadOnly(event.clientX, event.clientY);
        painting.current.at = to;
        const marks = crossed([...page.current!.querySelectorAll('.copy-line > .mark')], at, to);
        const ids = marks.map((mark) => mark.closest<HTMLElement>('.copy-line')!.dataset.line);
        if (ids.length) set(ids as MarkId[], strike);
      },
      { signal },
    );
    return () => listeners.abort();
  }, []);
  // Safari does not focus a button that is clicked, so the key is heard wherever the focus is.
  const canRestore = struck.size > 0 && !playing;
  useEffect(() => {
    if (!canRestore) return;
    const escape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented) return;
      if (document.querySelector('dialog[open], [popover]:popover-open')) return;
      touched.current = true;
      restore(false);
    };
    document.addEventListener('keydown', escape);
    return () => document.removeEventListener('keydown', escape);
  }, [canRestore]);
  const total = order.length - 1;
  const out = order.filter((id) => id !== 'link' && struck.has(id)).length;
  // One sentence once a drag has settled, and nothing about the marks landing on their own.
  const touched = useRef(false);
  useEffect(() => {
    if (!touched.current) return;
    const timer = setTimeout(
      () => setAnnouncement(out ? `${out} of ${total} marks struck out` : 'All marks in place'),
      700,
    );
    return () => clearTimeout(timer);
  }, [out, total]);

  const line = (id: MarkId): LineProps => ({
    id,
    struck: struck.has(id),
    slot: (node) => {
      if (node) slots.current.set(id, node);
      else slots.current.delete(id);
    },
    mark: {
      'aria-pressed': !struck.has(id),
      onPointerDown: (event: PointerEvent<HTMLButtonElement>) => {
        // A finger scrolls the page, so touch strikes one mark at a time, on click.
        pressed.current = event.pointerType !== 'touch' && event.button === 0;
        if (!pressed.current) return;
        touched.current = true;
        const strike = !current.current.has(id);
        painting.current = { strike, at: new DOMPointReadOnly(event.clientX, event.clientY) };
        set([id], strike);
      },
      onClick: (event) => {
        const byKeyboard = event.detail === 0;
        if (!byKeyboard && pressed.current) return;
        touched.current = true;
        set([id], !current.current.has(id), !byKeyboard);
      },
    },
  });
  const measure = (meters: number) =>
    feet ? (meters * 3.281).toFixed(1) + ' ft' : meters.toFixed(1) + ' m';
  /** The attribute, unless its mark is struck out. */
  const ui = (id: MarkId, name: string) => (struck.has(id) ? undefined : name);

  /** Beside the note while the page fits a screen, and at the edge of the window when it does not. */
  const back = (
    <button
      type="button"
      className="copy-restore"
      disabled={!out || playing}
      onClick={(event) => {
        touched.current = true;
        // Restoring disables this button, so the keyboard moves to the first mark.
        if (event.detail === 0) page.current?.querySelector<HTMLElement>('.mark')?.focus();
        restore(event.detail !== 0);
      }}
    >
      <Undo2 aria-hidden="true" /> Restore all <kbd aria-hidden="true">Esc</kbd>
    </button>
  );
  return (
    <section className="copy" ref={page} aria-label="Marked-up page" data-struck={out || undefined}>
      <header className="copy-head">
        <Line {...line('title')} code={[['<h1', 'data-ui="heading"', '>']]}>
          <h1 data-ui={ui('title', 'heading')} data-size="xl">
            A component library made of HTML
          </h1>
        </Line>
        <div className="copy-half">
          <Line {...line('lead')} code={[['<p', 'data-ui="text"', '>']]}>
            <p data-ui={ui('lead', 'text')} data-size="lg" data-tone="muted">
              {count} components, built from native elements and one attribute. Write them in any
              page, or import them in React.
            </p>
          </Line>
          <Line {...line('start')} code={[['<a', 'data-ui="button"', '>']]}>
            <div className="copy-row">
              <a data-ui={ui('start', 'button')} href="#/installation">
                Get started
              </a>{' '}
              <a
                data-ui={ui('start', 'button')}
                data-variant="secondary"
                href="#/overview?section=components"
              >
                Browse components
              </a>
            </div>
          </Line>
        </div>
        <div className="copy-half copy-theme">
          <ThemeSource />
        </div>
        <div className="copy-note">
          <Mark
            {...line('link')}
            code={[
              ['<link rel="stylesheet"', '', ''],
              ['', 'href="/forma/styles/index.css"', '>'],
            ]}
          />
          <p>Strike out a mark to see its element without it.</p>
          {wide && back}
          <span className="visually-hidden" role="status">
            {announcement}
          </span>
        </div>
      </header>
      <div className="copy-body">
        <div className="copy-half">
          <Line {...line('story')} code={[['<h2', 'data-ui="heading"', '>']]}>
            <h2 data-ui={ui('story', 'heading')} data-size="lg">
              Tide tables from the harbor
            </h2>
          </Line>
          <Line {...line('intro')} code={[['<p', 'data-ui="text"', '>']]}>
            <p data-ui={ui('intro', 'text')}>
              The harbor master chalks the first line before six. By the time the ferry turns,
              everyone who needs the board has read it.
            </p>
          </Line>
          <Line
            {...line('harbor')}
            code={[
              ['<div', 'data-ui="field"', '>'],
              ['<select', 'data-ui="select"', '>'],
            ]}
          >
            <div data-ui={ui('harbor', 'field')}>
              <label htmlFor="copy-harbor">Harbor</label>{' '}
              <select
                id="copy-harbor"
                name="harbor"
                data-ui={ui('harbor', 'select')}
                value={harbor}
                onChange={(event) => setHarbor(event.currentTarget.value as Harbor)}
              >
                {Object.keys(harbors).map((name) => (
                  <option key={name}>{name}</option>
                ))}
              </select>
            </div>
          </Line>
          <Line {...line('tides')} code={[['<table', 'data-ui="table"', '>']]}>
            <table data-ui={ui('tides', 'table')} aria-label={'Sample tides at ' + harbor}>
              <thead>
                <tr>
                  <th scope="col">Tide</th>
                  <th scope="col" data-numeric="">
                    Time
                  </th>
                  <th scope="col" data-numeric="">
                    Height
                  </th>
                </tr>
              </thead>
              <tbody>
                {tidesAt(harbor).map(({ tide, time, height }, index) => (
                  <tr key={index}>
                    <th scope="row">{tide}</th>
                    <td data-numeric="">{time}</td>
                    <td data-numeric="">{measure(height)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Line>
          <Line {...line('copy')} code={[['<button', 'data-ui="button"', '>']]}>
            <button
              type="button"
              data-ui={ui('copy', 'button')}
              data-variant="secondary"
              onClick={async () => {
                const rows = tidesAt(harbor).map(({ tide, time, height }) =>
                  [tide, time, measure(height)].join('\t'),
                );
                try {
                  await navigator.clipboard.writeText([harbor, ...rows].join('\n'));
                  setCopied(true);
                  setTimeout(() => setCopied(false), 1800);
                } catch {
                  /* The table can still be selected by hand. */
                }
              }}
            >
              {copied ? 'Copied' : 'Copy table'}
            </button>
          </Line>
        </div>
        <div className="copy-half">
          <Line {...line('photo')} side="end" code={[['<figcaption', 'data-ui="text"', '>']]}>
            <figure>
              <img
                src={harbour}
                alt="Yachts moored along the painted pier in Horta"
                width={560}
                height={420}
              />
              <figcaption data-ui={ui('photo', 'text')} data-size="sm" data-tone="muted">
                High water at Horta, on the island of Faial.
              </figcaption>
            </figure>
          </Line>
          <Line {...line('time')} side="end" code={[['<div', 'data-ui="slider"', '>']]}>
            <div data-ui={ui('time', 'slider')}>
              <label htmlFor="copy-time">Water at {clock(minutes)}</label>{' '}
              <output htmlFor="copy-time">{measure(heightAt(harbor, minutes / 60))}</output>{' '}
              <input
                id="copy-time"
                type="range"
                name="time"
                min={0}
                max={1425}
                step={15}
                value={minutes}
                aria-valuetext={clock(minutes) + ', ' + measure(heightAt(harbor, minutes / 60))}
                style={{ '--ui-slider-fill': (minutes / 1425) * 100 + '%' } as CSSProperties}
                onChange={(event) => setMinutes(event.currentTarget.valueAsNumber)}
              />
            </div>
          </Line>
          <Line
            {...line('feet')}
            side="end"
            code={[
              ['<label', 'data-ui="settings-row"', '>'],
              ['<input', 'data-ui="switch"', '>'],
            ]}
          >
            <label data-ui={ui('feet', 'settings-row')}>
              <span>
                <strong>Heights in feet</strong>
              </span>{' '}
              <input
                type="checkbox"
                role="switch"
                name="feet"
                data-ui={ui('feet', 'switch')}
                checked={feet}
                onChange={(event) => setFeet(event.currentTarget.checked)}
              />
            </label>
          </Line>
          <Line {...line('notes')} side="end" code={[['<div', 'data-ui="accordion"', '>']]}>
            <div data-ui={ui('notes', 'accordion')}>
              <details name="copy-notes">
                <summary>Image credit</summary>
                <div>
                  <a href="https://commons.wikimedia.org/wiki/File:Horta_-_haven.jpg">
                    Horta - haven.jpg
                  </a>{' '}
                  by JopkeB, cropped, under{' '}
                  <a href="https://creativecommons.org/licenses/by-sa/4.0">CC BY-SA 4.0</a>.
                </div>
              </details>
              <details name="copy-notes">
                <summary>About these times</summary>
                <div>They are samples for this page. Do not sail by them.</div>
              </details>
            </div>
          </Line>
        </div>
      </div>
      {!wide && back}
    </section>
  );
}

type Code = readonly (readonly [open: string, attribute: string, close: string])[];
type MarkProps = {
  code: Code;
  struck: boolean;
  mark: Omit<React.ComponentProps<'button'>, 'className' | 'type' | 'children'>;
};
type LineProps = Omit<MarkProps, 'code'> & {
  id: MarkId;
  slot: (node: HTMLElement | null) => void;
};

function Mark({ code, struck, mark }: MarkProps) {
  return (
    <button type="button" className="mark" data-struck={struck || undefined} {...mark}>
      {code.map(([open, attribute, close], index) => (
        <span key={index}>
          {open}
          {open && attribute && ' '}
          {attribute && <b>{attribute}</b>}
          {close}
        </span>
      ))}
    </button>
  );
}

/** An element in its place, and the mark beside it in the margin. */
function Line({
  id,
  side = 'start',
  slot,
  children,
  ...mark
}: LineProps & { code: Code; side?: 'start' | 'end'; children: ReactNode }) {
  return (
    <div className="copy-line" data-side={side} data-line={id}>
      <Mark {...mark} />
      <div className="copy-place">
        <div
          className="copy-slot"
          ref={slot}
          data-side={side}
          data-plain={mark.struck || undefined}
        >
          {children}
        </div>
      </div>
    </div>
  );
}
