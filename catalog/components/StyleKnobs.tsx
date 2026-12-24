import { useId, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import {
  Button,
  ColorPicker,
  Input,
  InputGroup,
  Popover,
  Segmented,
  Slider,
  Tooltip,
} from '@forma-ui/react';
import { X } from 'lucide-react';
import {
  accept,
  rangeOf,
  shadows,
  toCss,
  tokenLabel,
  tokensFor,
  toNumber,
  type KnobValues,
} from '../playground/knobs';
import type { Knob } from '../styling';
import { shownPart } from './StageMarks';

type Change = (knob: Knob, value: string | undefined) => void;

const canvas = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
/** Any color the browser can compute, as the hex that a picker takes, and how much of it covers. */
function readColor(color: string) {
  if (!canvas || !color) return undefined;
  canvas.canvas.width = canvas.canvas.height = 1;
  canvas.fillStyle = color;
  canvas.fillRect(0, 0, 1, 1);
  const [red, green, blue, alpha] = canvas.getImageData(0, 0, 1, 1).data;
  if (alpha < 8) return undefined;
  const hex = '#' + [red, green, blue].map((part) => part.toString(16).padStart(2, '0')).join('');
  return { color: hex, cover: Math.round((alpha / 255) * 100) };
}

const syntaxes = { length: '<length>', color: '<color>', time: '<time>', number: '<number>' };
/** What a property falls back to when a value such as `auto` does not fit it. Nothing else is that. */
const blanks = { length: '-98765px', color: 'transparent', time: '-98765s', number: '-98765' };

type Measured = keyof typeof syntaxes;
const nameOf = (kind: Measured, index: number) => `--docs-computed-${kind}-${index}`;
function register(view: Window & typeof globalThis, kind: Measured, index: number) {
  try {
    view.CSS.registerProperty({
      name: nameOf(kind, index),
      syntax: syntaxes[kind],
      inherits: false,
      initialValue: blanks[kind],
    });
  } catch {
    // It is registered already.
  }
}
// A new property makes the browser style the whole page again, so these come before there is one.
if ('registerProperty' in CSS)
  for (const kind of Object.keys(syntaxes) as Measured[])
    for (let index = 0; index < 16; index++) register(window, kind, index);

/**
 * What values come to on the component itself, with its own tokens and font size: registered
 * properties compute them without touching anything that shows. All of them are set, then all are
 * read, so the browser works out the styles of the stage once and not once for each.
 */
function computed(asked: readonly { element: HTMLElement; knob: Knob }[]) {
  const used = { length: 0, color: 0, time: 0, number: 0 };
  const names = asked.map(({ element, knob }) => {
    const view = element.ownerDocument.defaultView as (Window & typeof globalThis) | null;
    if (knob.kind === 'shadow' || !view?.CSS?.registerProperty) return undefined;
    const index = used[knob.kind]++;
    if (view !== window || index >= 16) register(view, knob.kind, index);
    const name = nameOf(knob.kind, index);
    element.style.setProperty(name, knob.initial);
    return name;
  });
  const texts = asked.map(({ element, knob }, index) => {
    const name = names[index];
    if (!name || knob.kind === 'shadow') return undefined;
    const view = element.ownerDocument.defaultView!;
    const text = view.getComputedStyle(element).getPropertyValue(name);
    return text === blanks[knob.kind] ? undefined : text;
  });
  asked.forEach(({ element }, index) => {
    if (names[index]) element.style.removeProperty(names[index]);
    if (!element.getAttribute('style')) element.removeAttribute('style');
  });
  return texts;
}

/** `now` is the size on the stage of something that has no size of its own, such as a full width. */
type Default = { number?: number; now?: number; color?: string; cover?: number };
function defaultOf(element: HTMLElement, id: string, knob: Knob, text?: string): Default {
  if (knob.kind === 'shadow') return {};
  if (!text) {
    const { width, height } = shownPart(element, id, knob).getBoundingClientRect();
    if (knob.name.endsWith('width')) return { now: Math.round(width) };
    return knob.name.endsWith('height') ? { now: Math.round(height) } : {};
  }
  return knob.kind === 'color' ? (readColor(text) ?? {}) : { number: toNumber(knob.kind, text) };
}

export function StyleKnobs({
  id,
  knobs,
  values,
  element,
  scene,
  onChange,
  onShow,
}: {
  id: string;
  knobs: readonly Knob[];
  values: KnobValues;
  /** The element on the stage that carries the variables, once it is there. */
  element: HTMLElement | null;
  /** Changes whenever the defaults may have. */
  scene: string;
  onChange: Change;
  /** The variable to mark on the stage. */
  onShow: (knob: Knob | undefined) => void;
}) {
  const [defaults, setDefaults] = useState<Record<string, Default>>({});
  const [idle, setIdle] = useState<Record<string, string>>({});
  useLayoutEffect(() => {
    if (!element) return;
    const found: Record<string, Default> = {};
    const without: Record<string, string> = {};
    const asked = knobs.map((knob) => ({
      knob,
      element: shownPart(element, id, { ...knob, part: undefined }),
    }));
    const texts = computed(asked);
    for (const [index, { knob, element: part }] of asked.entries()) {
      found[knob.name] = defaultOf(part, id, knob, texts[index]);
      const missing = Object.entries(knob.when ?? {}).filter(
        ([name, value]) => part.getAttribute(name) !== value,
      );
      if (missing.length)
        without[knob.name] = missing
          .map(([name, value]) => (value ? `${name}="${value}"` : name))
          .join(' ');
    }
    setDefaults(found);
    setIdle(without);
  }, [element, knobs, id, scene]);

  // The row under the pointer, or else the one that has focus. A drag holds on to its own.
  const over = useRef<Knob | undefined>(undefined);
  const focused = useRef<Knob | undefined>(undefined);
  const held = useRef(false);
  const show = () => onShow(over.current ?? focused.current);

  return (
    <section className="lab-style" aria-label="Style variables">
      <h3>Style</h3>
      {knobs.map((knob) => (
        <div
          key={knob.name}
          className="knob"
          data-kind={knob.kind}
          data-set={values[knob.name] === undefined ? undefined : ''}
          data-idle={idle[knob.name] ? '' : undefined}
          onPointerEnter={() => {
            if (held.current) return;
            over.current = knob;
            show();
          }}
          onPointerLeave={() => {
            if (held.current) return;
            over.current = undefined;
            show();
          }}
          onPointerDown={() => {
            held.current = true;
            over.current = knob;
            show();
            window.addEventListener(
              'pointerup',
              (event) => {
                held.current = false;
                const row = (event.target as Element | null)?.closest?.('.knob');
                if (!row || event.pointerType !== 'mouse') over.current = undefined;
                show();
              },
              { once: true, capture: true },
            );
          }}
          onFocus={() => {
            focused.current = knob;
            show();
          }}
          onBlur={() => {
            focused.current = undefined;
            show();
          }}
        >
          <Control
            knob={knob}
            hint={idle[knob.name] ? 'Shows with ' + idle[knob.name] : knob.detail}
            value={values[knob.name]}
            initial={defaults[knob.name] ?? {}}
            onChange={onChange}
          />
          <Button
            variant="ghost"
            size="sm"
            iconOnly
            className="knob-reset"
            aria-label={'Reset ' + knob.label}
            disabled={values[knob.name] === undefined}
            onClick={() => onChange(knob, undefined)}
          >
            <X aria-hidden="true" />
          </Button>
        </div>
      ))}
    </section>
  );
}

type ControlProps = {
  knob: Knob;
  /** What the variable does, or what it takes to see it. */
  hint: string;
  value?: string;
  initial: Default;
  onChange: Change;
};

/** The name in front of the control. Its hint describes the control too, by `hintOf(id)`. */
function Name({ id, knob, hint }: { id: string } & Pick<ControlProps, 'knob' | 'hint'>) {
  return (
    <Tooltip id={id} className="knob-name" content={hint} align="start">
      <span>{knob.label}</span>
    </Tooltip>
  );
}
const hintOf = (id: string) => id + '-hint';

function Control(props: ControlProps) {
  if (props.knob.kind === 'color') return <ColorKnob {...props} />;
  if (props.knob.kind === 'shadow') return <ShadowKnob {...props} />;
  return <NumberKnob {...props} />;
}

function NumberKnob({ knob, hint, value, initial, onChange }: ControlProps) {
  const id = useId();
  const { min, max, step } = rangeOf(knob);
  const standard = initial.number;
  const number = value === undefined ? standard : toNumber(knob.kind, value);
  const unit = knob.kind === 'length' ? 'px' : knob.kind === 'time' ? 'ms' : '';
  const at = number ?? Math.min(max, Math.max(min, initial.now ?? min));
  const portion = (point: number) => Math.min(1, Math.max(0, (point - min) / (max - min || 1)));
  const shown = number === undefined ? '' : String(Math.round(number * 100) / 100);
  const word = { '100%': 'Full', none: 'None' }[knob.initial] ?? 'Auto';
  const [typed, setTyped] = useState<string>();
  function commit() {
    if (typed === undefined) return;
    const next = accept(knob, typed);
    if (next !== undefined) onChange(knob, next);
    setTyped(undefined);
  }
  return (
    <>
      <Slider
        className="knob-track"
        controlSize="sm"
        label={<Name id={id} knob={knob} hint={hint} />}
        aria-label={knob.label}
        aria-describedby={hintOf(id)}
        showValue={false}
        min={min}
        max={max}
        step={step}
        value={at}
        format={() => (shown ? shown + (unit && ' ' + unit) : word)}
        onValueChange={(next) => onChange(knob, toCss(knob, next as number))}
        style={
          standard === undefined
            ? undefined
            : ({ '--standard': portion(standard) } as CSSProperties)
        }
        parts={{ root: { ...(standard !== undefined && { 'data-standard': '' }) } }}
      />
      <InputGroup size="sm" appearance="ghost" className="knob-value">
        <Input
          inputMode="decimal"
          autoComplete="off"
          spellCheck={false}
          aria-label={knob.label + (unit && ' in ' + unit)}
          placeholder={word}
          value={typed ?? shown}
          onChange={(event) => setTyped(event.currentTarget.value)}
          onBlur={commit}
          onKeyDown={(event) => {
            if (event.key === 'Enter') commit();
            if (event.key === 'Escape') setTyped(undefined);
            if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
            event.preventDefault();
            setTyped(undefined);
            const by = (event.key === 'ArrowUp' ? step : -step) * (event.shiftKey ? 10 : 1);
            onChange(knob, toCss(knob, at + by));
          }}
        />
        {unit && (shown || typed) && <span aria-hidden="true">{unit}</span>}
      </InputGroup>
    </>
  );
}

function ColorKnob({ knob, hint, value, initial, onChange }: ControlProps) {
  const id = useId();
  const css = value ?? knob.initial;
  const token = css.match(/^var\(--fui-([a-z-]+)\)$/)?.[1];
  const cover = initial.cover === 100 ? '' : ' ' + initial.cover + '%';
  const words = token
    ? tokenLabel(token)
    : (value ?? (initial.color ? initial.color + cover : 'None'));
  const hex = value?.startsWith('#') ? value : initial.color;
  // The color that the stage has, since the same words can mean another one out here.
  const swatch =
    value || !initial.color
      ? css
      : `color-mix(in srgb, ${initial.color} ${initial.cover ?? 100}%, transparent)`;
  return (
    <>
      <Name id={id} knob={knob} hint={hint} />
      <Popover
        label={knob.label}
        position="bottom"
        className="knob-color"
        trigger={
          <>
            <i
              style={{ background: swatch }}
              data-none={!value && !initial.color ? '' : undefined}
            />
            <span>{words}</span>
          </>
        }
        triggerProps={{ variant: 'ghost', size: 'sm', 'aria-describedby': hintOf(id) }}
      >
        <Segmented
          className="swatches knob-tokens"
          legend="Theme colors"
          hideLegend
          size="sm"
          appearance="ghost"
          iconOnly
          options={tokensFor(knob).map((name) => ({
            value: name,
            label: tokenLabel(name),
            icon: <i style={{ background: `var(--fui-${name})` }} />,
          }))}
          value={(value !== undefined && token) || ''}
          onValueChange={(name) => onChange(knob, `var(--fui-${name})`)}
        />
        <ColorPicker
          label="Any color"
          mixer="expanded"
          value={hex ?? '#808080'}
          onChange={(event) => onChange(knob, accept(knob, event.currentTarget.value))}
        />
      </Popover>
    </>
  );
}

function ShadowKnob({ knob, hint, value, onChange }: ControlProps) {
  const id = useId();
  const standard = shadows.find(({ css }) => css === knob.initial.trim())?.key;
  const chosen = value === undefined ? standard : shadows.find(({ css }) => css === value)?.key;
  return (
    <>
      <Name id={id} knob={knob} hint={hint} />
      <Segmented
        className="knob-shadows"
        legend={knob.label}
        hideLegend
        aria-describedby={hintOf(id)}
        size="sm"
        appearance="ghost"
        iconOnly
        options={shadows.map(({ key, label }) => ({
          value: key,
          label,
          icon: <span>{key === 'none' ? label : key.toUpperCase()}</span>,
        }))}
        value={chosen ?? ''}
        onValueChange={(key) => onChange(knob, shadows.find((one) => one.key === key)?.css)}
      />
    </>
  );
}
