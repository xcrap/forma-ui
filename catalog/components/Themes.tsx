import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react';
import { flushSync } from 'react-dom';
import { Check, Copy, Link, Redo2, Undo2 } from 'lucide-react';
import { Button, Cluster, RadioGroup, Segmented, Toggle, Tooltip } from '@forma-ui/react';
import {
  decodeTheme,
  defaultTheme,
  encodeTheme,
  looks,
  readTheme,
  themeCss,
  type Look,
  type ThemeSettings,
} from '@forma-ui/core/theme';
import { screens, type ScreenId } from './ThemeScreens';
import { redoTheme, sameTheme, setTheme, undoTheme, useThemeState, wearLook } from './theme-store';
import { loadAllLooks, lookIds, useAllLooks } from './LookPicker';
import { ThemePanel } from './ThemePanel';
import { ThemeOutput } from './ThemeOutput';
import { useAppearance } from './ThemeControls';
import '../styles/theme-screens.css';
import '../styles/themes.css';

type View = 'all' | ScreenId;
type Side = 'light' | 'dark';
type Mode = Side | 'both';

const views: readonly { id: View; name: string }[] = [{ id: 'all', name: 'All looks' }, ...screens];
const modes: readonly { id: Mode; name: string }[] = [
  { id: 'light', name: 'Light' },
  { id: 'dark', name: 'Dark' },
  { id: 'both', name: 'Both' },
];
const calm = window.matchMedia('(prefers-reduced-motion: reduce)');

function Choice<Id extends string>({
  legend,
  className,
  options,
  value,
  onChange,
}: {
  legend: string;
  className?: string;
  options: readonly { id: Id; name: string }[];
  value: Id;
  onChange: (value: Id, byKeys: boolean) => void;
}) {
  return (
    <Segmented
      className={className}
      legend={legend}
      hideLegend
      size="sm"
      appearance="ghost"
      options={options.map(({ id, name }) => ({ value: id, label: name }))}
      value={value}
      onValueChange={(next) =>
        onChange(next as Id, Boolean(document.activeElement?.matches(':focus-visible')))
      }
    />
  );
}

/**
 * Shows the look without the changes for as long as it is held. A short press leaves it on until the
 * next one, for anyone who cannot hold a button or does not use a pointer.
 */
function Compare({
  value,
  disabled,
  onChange,
}: {
  value: boolean;
  disabled: boolean;
  onChange: (value: boolean) => void;
}) {
  const press = useRef<{ at: number; was: boolean } | null>(null);
  const down = () => {
    if (press.current) return;
    press.current = { at: performance.now(), was: value };
    onChange(true);
  };
  const up = () => {
    if (!press.current) return;
    const { at, was } = press.current;
    press.current = null;
    onChange(performance.now() - at > 300 ? false : !was);
  };
  const isPress = ({ key }: KeyboardEvent) => key === ' ' || key === 'Enter';
  return (
    <Tooltip
      className="workshop-compare"
      content={disabled ? 'Nothing is changed yet' : 'Shows the look without your changes'}
    >
      <Toggle
        appearance="ghost"
        size="sm"
        pressed={value}
        disabled={disabled}
        onPressedChange={onChange}
        onPointerDown={(event) => {
          if (event.button) return;
          event.currentTarget.setPointerCapture(event.pointerId);
          down();
        }}
        onPointerUp={up}
        onPointerCancel={up}
        onBlur={up}
        onKeyDown={(event) => {
          if (!isPress(event)) return;
          event.preventDefault();
          if (!event.repeat) down();
        }}
        onKeyUp={(event) => {
          if (!isPress(event)) return;
          event.preventDefault();
          up();
        }}
        // The press has been answered. Assistive technology sends a click alone, without a count.
        onClickCapture={(event) => event.detail > 0 && event.stopPropagation()}
        onContextMenu={(event) => event.preventDefault()}
      >
        Hold to compare
      </Toggle>
    </Tooltip>
  );
}

const selectorOf = (id: string) => `[data-proof="${id}"]`;

/** One screen in one theme. The theme is written for this section alone, as the CSS that you copy. */
function Proof({
  id,
  theme,
  side,
  screen,
  sample,
}: {
  id: string;
  theme: Partial<ThemeSettings> & { look: Look };
  side: Side;
  screen: ScreenId;
  /** Only to be looked at. The one that is being changed can be used. */
  sample?: boolean;
}) {
  const { Screen } = screens.find((item) => item.id === screen)!;
  return (
    <div
      className="proof"
      data-proof={id}
      data-look={theme.look}
      data-density={theme.density ?? 'default'}
      data-theme={side}
      role={sample ? undefined : 'group'}
      aria-label={sample ? undefined : `${looks[theme.look].label}, ${side}`}
    >
      <style>{themeCss(theme, { selector: selectorOf(id) })}</style>
      <Screen />
    </div>
  );
}

/** All looks on the same screen. Arrows wear them one after another, a press or Enter opens one. */
function Wall({
  theme,
  side,
  screen,
  onOpen,
}: {
  theme: ThemeSettings;
  side: Side;
  screen: ScreenId;
  onOpen: (look: Look, tile: HTMLElement | null) => void;
}) {
  return (
    <RadioGroup
      className="wall"
      legend="Look. Enter opens the one that is chosen."
      hideLegend
      layout="tiles"
      size="lg"
      options={lookIds.map((id) => ({
        value: id,
        label: looks[id].label,
        description: looks[id].detail,
        picture: (
          <div className="tile-screen">
            <Proof
              id={'tile-' + id}
              theme={
                theme.look === id ? theme : (wearLook(id, theme) as ThemeSettings & { look: Look })
              }
              side={side}
              screen={screen}
              sample
            />
          </div>
        ),
      }))}
      value={theme.look}
      onValueChange={(id) => setTheme(wearLook(id as Look), 'look')}
      // Arrows only choose. Their click has no count.
      onClick={({ target, detail }) => {
        if (detail > 0 && target instanceof HTMLInputElement)
          onOpen(target.value as Look, target.closest<HTMLElement>('[data-part="tile"]'));
      }}
      onKeyDown={({ target, key }) => {
        if (key === 'Enter' && target instanceof HTMLInputElement)
          onOpen(target.value as Look, null);
      }}
    />
  );
}

function useCopied() {
  const [copied, setCopied] = useState('');
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  async function copy(what: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(what);
    } catch {
      setCopied('failed');
    }
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopied(''), 2400);
  }
  return [copied, copy] as const;
}

const linkOf = (theme: ThemeSettings) =>
  location.href.split('#')[0] + '#/themes?t=' + encodeTheme(theme);

/** A theme that came with the address is worn at once. Gives the one that the reader had before. */
function useLinkedTheme(theme: ThemeSettings) {
  const [mine, setMine] = useState<ThemeSettings>();
  // Once the reader is back at it, what is changed next is no longer the theme of the link.
  useEffect(() => {
    if (mine && sameTheme(theme, mine)) setMine(undefined);
  }, [theme, mine]);
  useEffect(() => {
    function read() {
      const [route, query] = location.hash.split('?');
      const given = new URLSearchParams(query).get('t');
      if (route !== '#/themes' || !given) return;
      const linked = decodeTheme(given);
      // The address stops naming a theme, or a reload would undo what is changed from here on.
      history.replaceState(history.state, '', '#/themes');
      if (!linked) return;
      const before = readTheme();
      setMine((kept) => kept ?? before);
      setTheme(linked, 'theme from the link');
    }
    read();
    window.addEventListener('hashchange', read);
    return () => window.removeEventListener('hashchange', read);
  }, []);
  return mine;
}

/** The page shows the looks side by side, so it opens with all of them. A slow line is not waited for. */
export const looksArrived = () =>
  Promise.race([loadAllLooks(), new Promise((resolve) => setTimeout(resolve, 3000))]);

export function Themes() {
  const { theme, undo, redo } = useThemeState();
  const { dark } = useAppearance();
  const ready = useAllLooks();
  const mine = useLinkedTheme(theme);
  const [view, setView] = useState<View>('all');
  const [screen, setScreen] = useState<ScreenId>('today');
  const [ownMode, setMode] = useState<Mode>();
  const [comparing, setComparing] = useState(false);
  const [pointed, setPointed] = useState('');
  const [copied, copy] = useCopied();
  const stage = useRef<HTMLDivElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  const mode = ownMode ?? (dark ? 'dark' : 'light');
  const plain = { look: theme.look };
  const changed = !sameTheme(theme, plain);
  const shown = comparing ? plain : theme;
  const sides: Side[] = mode === 'both' ? ['light', 'dark'] : [mode];

  useEffect(() => {
    if (!changed) setComparing(false);
  }, [changed]);
  useEffect(() => {
    function onKeyDown(event: globalThis.KeyboardEvent) {
      if (event.key.toLowerCase() !== 'z' || !(event.metaKey || event.ctrlKey) || event.altKey)
        return;
      // A field takes back what was typed in it.
      const at = event.target as HTMLElement;
      if (at.matches?.('textarea, [contenteditable], input:not([type="radio"], [type="range"])'))
        return;
      event.preventDefault();
      if (event.shiftKey) redoTheme();
      else undoTheme();
    }
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, []);

  /** The tile that was pressed grows into the screen, and goes back to its place in the sheet. */
  function show(next: View, look: Look, byPointer: boolean) {
    const change = () => {
      setView(next);
      if (next !== 'all') setScreen(next);
      if (look !== theme.look) setTheme(wearLook(look), 'look');
    };
    const grows = (view === 'all') !== (next === 'all');
    if (!grows || !byPointer || calm.matches || !document.startViewTransition) return change();
    const tile = () =>
      stage.current?.querySelector<HTMLElement>(`${selectorOf('tile-' + look)}`)?.parentElement;
    const frame = () => stage.current?.querySelector<HTMLElement>('.workshop-frame');
    const from = view === 'all' ? tile() : frame();
    if (from) from.style.viewTransitionName = 'theme-proof';
    document.documentElement.dataset.themeOpening = '';
    const transition = document.startViewTransition(() => {
      if (from) from.style.viewTransitionName = '';
      flushSync(change);
      const to = next === 'all' ? tile() : frame();
      if (to) to.style.viewTransitionName = 'theme-proof';
    });
    // A window that is resized meanwhile cuts it short, and the new view is there all the same.
    transition.ready.catch(() => {});
    void transition.finished.finally(() => {
      delete document.documentElement.dataset.themeOpening;
      for (const node of [tile(), frame()]) if (node) node.style.viewTransitionName = '';
    });
  }
  // The sheet and the screen differ in height, so the reader stays at the top of either.
  const first = useRef(true);
  useLayoutEffect(() => {
    if (first.current) return void (first.current = false);
    const bars = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop);
    if ((stage.current?.getBoundingClientRect().top ?? 0) < bars)
      document.querySelector('.workshop')?.scrollIntoView({ behavior: 'instant' });
    // The sample that was pressed is gone. Its screen is the one that is chosen in the bar now.
    if (document.activeElement === document.body)
      bar.current?.querySelector<HTMLInputElement>(':checked')?.focus({ preventScroll: true });
  }, [view]);

  return (
    <article className="component-doc workshop-page">
      <header className="workshop-heading">
        <div className="doc-heading">
          <h1>Themes</h1>
          <p>
            Pick a look, change what you like and take the CSS. This whole site wears it while you
            try.
          </p>
        </div>
        {mine && (
          <p className="workshop-notice" role="status">
            This theme came with the link.
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setTheme(mine, 'way back to your theme')}
            >
              Go back to mine
            </Button>
          </p>
        )}
      </header>
      <div className="doc-bar workshop-bar" ref={bar}>
        <Choice
          legend="Screen"
          options={views}
          value={view}
          onChange={(next, byKeys) => show(next, theme.look, !byKeys)}
        />
        <Choice
          legend="Light or dark"
          className="workshop-modes"
          options={view === 'all' ? modes.slice(0, 2) : modes}
          value={view === 'all' ? sides[0] : mode}
          onChange={setMode}
        />
        <Cluster tips className="workshop-tools" role="group" aria-label="Theme">
          <Button
            variant="ghost"
            size="sm"
            iconOnly
            aria-label={undo ? 'Undo ' + undo : 'Undo'}
            disabled={!undo}
            onClick={undoTheme}
          >
            <Undo2 aria-hidden="true" />
          </Button>
          <Button
            variant="ghost"
            size="sm"
            iconOnly
            aria-label={redo ? 'Redo ' + redo : 'Redo'}
            disabled={!redo}
            onClick={redoTheme}
          >
            <Redo2 aria-hidden="true" />
          </Button>
          <Button
            variant="ghost"
            size="sm"
            data-look={defaultTheme.look}
            onClick={() => copy('link', linkOf(theme))}
          >
            {copied === 'link' ? <Check aria-hidden="true" /> : <Link aria-hidden="true" />}
            {copied === 'link' ? 'Copied' : 'Copy link'}
          </Button>
          <Button
            size="sm"
            data-look={defaultTheme.look}
            onClick={() => copy('css', themeCss(theme))}
          >
            {copied === 'css' ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
            {copied === 'css' ? 'Copied' : 'Copy CSS'}
          </Button>
          <span className="visually-hidden" role="status">
            {copied === 'failed'
              ? 'The browser did not allow copying. The CSS is at the end of this page.'
              : copied && 'Copied'}
          </span>
        </Cluster>
      </div>
      <div className="workshop" data-view={view === 'all' ? 'all' : 'one'}>
        <h2 className="visually-hidden">Preview</h2>
        <div className="workshop-stage" ref={stage} data-ready={ready || undefined}>
          {view === 'all' ? (
            <Wall
              theme={theme}
              side={sides[0]}
              screen={screen}
              onOpen={(look, tile) => show(screen, look, Boolean(tile))}
            />
          ) : (
            <>
              <div className="workshop-frame" data-sides={sides.length} data-point={pointed}>
                {sides.map((side) => (
                  <Proof key={side} id={'yours-' + side} theme={shown} side={side} screen={view} />
                ))}
              </div>
              <p className="workshop-caption">
                <span>
                  {looks[theme.look].label}
                  {comparing ? ' as it comes' : changed && ', with your changes'}
                </span>
                <Compare value={comparing} disabled={!changed} onChange={setComparing} />
              </p>
            </>
          )}
        </div>
        {view !== 'all' && (
          <ThemePanel theme={theme} changed={changed} ready={ready} onPoint={setPointed} />
        )}
      </div>
      <ThemeOutput
        theme={theme}
        linked={copied === 'link'}
        onCopyLink={() => copy('link', linkOf(theme))}
      />
    </article>
  );
}
