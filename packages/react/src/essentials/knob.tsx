'use client';
import { useId, useLayoutEffect, type ComponentPropsWithRef, type ReactNode } from 'react';
import { knobBehaviors } from 'formafui/behaviors';
import { join, type Parts } from '../parts.js';
import { useBehavior, usePageLanguage } from '../use-behavior.js';
import { styleOptions, takeLooks, type ControlLooks } from './options.js';

export type KnobState = 'above' | 'same' | 'below' | 'off';
type KnobInput = Omit<
  ComponentPropsWithRef<'input'>,
  'type' | 'size' | 'children' | 'value' | 'defaultValue'
>;
export type KnobProps = KnobInput &
  ControlLooks & {
    /** Stands under the number. With a `line` in its place it is still read out. */
    label: ReactNode;
    value?: number | string | undefined;
    defaultValue?: number | string | undefined;
    onValueChange?: ((value: number) => void) | undefined;
    unit?: string | undefined;
    /** Says a value in other words, like a time or a price. Shown, and read by a screen reader. */
    format?: ((value: number) => string) | undefined;
    /** How it is now, on its way to the value. The ring is lit between the two. */
    now?: number | undefined;
    /**
     * Words under the number, for a value `above` how it is now, the `same`, `below` it, or a knob
     * that is `off`. `{value}` and `{now}` stand for the numbers. Or a function that says them.
     */
    line?:
      | Partial<Record<KnobState, string>>
      | ((at: { state: KnobState; value: number; now: number | undefined; text: string }) => string)
      | undefined;
    /** What the ring is made of. `ticks` is the default. */
    face?: 'ticks' | 'dots' | 'line' | undefined;
    /** How far the long marks are apart. The needle rests on them, and Page Up goes to the next. */
    detent?: number | undefined;
    /** `className` and `style` go to the outer element, and everything else goes to the input. */
    parts?:
      | Parts<{ root: 'div'; label: 'label'; output: 'output'; input: 'input'; line: 'p' }>
      | undefined;
  };

/** A dial for one value: a volume, a temperature, a number of guests. */
export function Knob({
  label,
  unit = '',
  format,
  now,
  line,
  face,
  detent,
  id,
  value,
  defaultValue,
  onValueChange,
  onChange,
  className,
  style,
  parts,
  ...props
}: KnobProps) {
  const says = typeof line === 'function' ? line : undefined;
  const words = typeof line === 'function' ? undefined : line;
  const root = useBehavior<HTMLDivElement>(knobBehaviors, {
    event: 'fui:format',
    onEvent({ detail }: HTMLElementEventMap['fui:format']) {
      if (format) detail.text = format(detail.value);
      const { state, value, now, text } = detail;
      if (state && says) detail.line = says({ state, value, now, text });
    },
    structure: !line,
  });
  const language = usePageLanguage(root);
  const [looks, input] = takeLooks(props);
  const generated = useId();
  const inputId = id ?? generated;
  const refresh = () => void root.current?.dispatchEvent(new Event('fui:refresh'));
  // Before it is painted, because the text rolls from the one before.
  useLayoutEffect(refresh, [root, value, language, format, says]);

  // The same text as the script writes, for a page that comes from a server.
  const { min = 0, max = 100, disabled } = props;
  const step =
    props.step === 'any'
      ? 10 ** Math.floor(Math.log10((Number(max) - Number(min)) / 100))
      : (props.step ?? 1);
  const shown = Number(value ?? defaultValue ?? (Number(min) + Number(max)) / 2);
  const places = Math.max(...[step, min].map((one) => String(one).split('.')[1]?.length ?? 0));
  const write = (least: number, amount = shown) =>
    format?.(amount) ??
    new Intl.NumberFormat(language, {
      minimumFractionDigits: least,
      maximumFractionDigits: places,
    })
      .format(amount)
      .replace('-', '\u2212') + unit;
  const gap = now === undefined || Math.abs(shown - now) < Number(step) / 2 ? 0 : shown - now;
  const state = disabled ? 'off' : gap > 0 ? 'above' : gap < 0 ? 'below' : 'same';
  const text = write(0);
  const figures = { value: text, now: now === undefined ? '' : write(0, now) };
  return (
    <div
      {...parts?.root}
      {...looks}
      {...styleOptions({ unit: unit || undefined, now, face, detent })}
      className={className}
      style={style}
      data-fui="knob"
      ref={root}
    >
      <label {...parts?.label} htmlFor={inputId}>
        {label}
      </label>
      <output {...parts?.output} htmlFor={inputId} aria-live="off">
        {write(places)}
      </output>
      <input
        {...join(parts?.input, {
          ...input,
          onChange(event) {
            onChange?.(event);
            onValueChange?.(event.currentTarget.valueAsNumber);
            // The page can keep the old value without a new render, and the needle has to follow it.
            queueMicrotask(refresh);
          },
        } satisfies KnobInput)}
        id={inputId}
        type="range"
        value={value}
        defaultValue={defaultValue}
      />
      {line && (
        <p {...parts?.line} {...styleOptions({ ...words })} data-part="line">
          {says?.({ state, value: shown, now, text }) ??
            words?.[state]?.replace(
              /\{(value|now)\}/g,
              (_, name: 'value' | 'now') => figures[name],
            )}
        </p>
      )}
    </div>
  );
}
