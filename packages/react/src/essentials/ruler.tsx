'use client';
import { useId, useLayoutEffect, type ComponentPropsWithRef, type ReactNode } from 'react';
import { rulerBehaviors } from 'formafui/behaviors';
import { join, type Parts } from '../parts.js';
import { useBehavior, usePageLanguage } from '../use-behavior.js';
import { useEvents } from '../use-events.js';
import { styleOptions, takeLooks, type ControlLooks } from './options.js';
import { numbersOf } from './range-text.js';

type RulerInput = Omit<
  ComponentPropsWithRef<'input'>,
  'type' | 'size' | 'children' | 'value' | 'defaultValue'
>;
export type RulerProps = RulerInput &
  ControlLooks & {
    label: ReactNode;
    /** For a ruler that the page names already, as with a heading. It is still read out. */
    hideLabel?: boolean | undefined;
    value?: number | string | undefined;
    defaultValue?: number | string | undefined;
    onValueChange?: ((value: number) => void) | undefined;
    /** The exact place while it moves, also between two steps, for a photo that turns with it. */
    onSlide?: ((value: number) => void) | undefined;
    unit?: string | undefined;
    /** Says a value in other words, like a time or a price. Shown, and read by a screen reader. */
    format?: ((value: number) => string) | undefined;
    /** How the scale lies: on a straight `tape`, the default, or on an `arc`. */
    face?: 'tape' | 'arc' | undefined;
    /** How far the long marks are apart. They have the figures, and Page Up goes to the next. */
    detent?: number | undefined;
    /** `className` and `style` go to the outer element, and everything else goes to the input. */
    parts?: Parts<{ root: 'div'; label: 'label'; output: 'output'; input: 'input' }> | undefined;
  };

/** A scale that slides under one needle: a weight, an angle, a zoom. */
export function Ruler({
  label,
  hideLabel,
  unit = '',
  format,
  face,
  detent,
  id,
  value,
  defaultValue,
  onValueChange,
  onSlide,
  onChange,
  className,
  style,
  parts,
  ...props
}: RulerProps) {
  const root = useBehavior<HTMLDivElement>(rulerBehaviors, {
    event: 'fui:format',
    onEvent({ detail }: HTMLElementEventMap['fui:format']) {
      if (format) detail.text = format(detail.value);
    },
  });
  useEvents(root, {
    'fui:ruler-slide': ({ detail }: HTMLElementEventMap['fui:ruler-slide']) =>
      onSlide?.(detail.value),
  });
  const language = usePageLanguage(root);
  const [looks, input] = takeLooks(props);
  const generated = useId();
  const inputId = id ?? generated;
  const refresh = () => void root.current?.dispatchEvent(new Event('fui:refresh'));
  // Before it is painted, so the tape starts as the value changes.
  useLayoutEffect(refresh, [root, value, language, format]);

  const { min = 0, max = 100 } = props;
  const shown = Number(value ?? defaultValue ?? (Number(min) + Number(max)) / 2);
  const words = format?.(shown);
  return (
    <div
      {...parts?.root}
      {...looks}
      {...styleOptions({ unit: unit || undefined, face, detent })}
      className={className}
      style={style}
      data-fui="ruler"
      ref={root}
    >
      <label {...parts?.label} htmlFor={inputId} data-part={hideLabel ? 'sr-label' : undefined}>
        {label}
      </label>
      <output {...parts?.output} htmlFor={inputId} aria-live="off">
        {words ?? numbersOf(props, language).write(shown, true)}
        <small>{words === undefined && unit}</small>
      </output>
      <input
        {...join(parts?.input, {
          ...input,
          onChange(event) {
            onChange?.(event);
            onValueChange?.(event.currentTarget.valueAsNumber);
            // The page can keep the old value without a new render, and the tape has to go back to it.
            queueMicrotask(refresh);
          },
        } satisfies RulerInput)}
        id={inputId}
        type="range"
        value={value}
        defaultValue={defaultValue}
      />
    </div>
  );
}
