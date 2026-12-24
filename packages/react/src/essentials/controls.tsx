'use client';
import {
  useEffect,
  useId,
  useImperativeHandle,
  type ComponentPropsWithRef,
  type ReactNode,
} from 'react';
import {
  fieldBehaviors,
  navbarBehaviors,
  paginationBehaviors,
  sliderBehaviors,
  toggleBehaviors,
} from '@forma-ui/core/behaviors';
import type { ComponentSize } from '../primitives.js';
import { useBehavior } from '../use-behavior.js';
import { styleOptions } from './options.js';

export function Navbar({
  brand,
  label,
  menuLabel = 'Menu',
  appearance,
  children,
  id,
  ref,
  ...props
}: ComponentPropsWithRef<'nav'> & {
  brand?: ReactNode;
  label: string;
  menuLabel?: string;
  /** For a page header that has a frame of its own, or none. */
  appearance?: 'frameless';
}) {
  const root = useBehavior<HTMLElement>(navbarBehaviors);
  useImperativeHandle(ref, () => root.current!, [root]);
  const generated = useId();
  const linksId = (id ?? generated) + '-links';
  return (
    <nav
      {...props}
      {...styleOptions({ appearance })}
      id={id}
      data-ui="navbar"
      aria-label={label}
      ref={root}
    >
      {brand}
      <button data-part="trigger" type="button" aria-expanded="false" aria-controls={linksId}>
        {menuLabel}
      </button>
      <div data-part="links" id={linksId}>
        {children}
      </div>
    </nav>
  );
}

export function Pagination({
  pages,
  current = 1,
  targetId,
  label = 'Pagination',
  previousLabel,
  nextLabel,
  ref,
  ...props
}: ComponentPropsWithRef<'nav'> & {
  pages: readonly { href: string; label?: ReactNode; accessibleLabel?: string }[];
  previousLabel?: ReactNode;
  nextLabel?: ReactNode;
  current?: number;
  targetId?: string;
  label?: string;
}) {
  const root = useBehavior<HTMLElement>(paginationBehaviors);
  useImperativeHandle(ref, () => root.current!, [root]);
  useEffect(() => {
    root.current?.dispatchEvent(new CustomEvent('ui:refresh', { detail: { page: current } }));
  }, [current, targetId, root]);
  return (
    <nav {...props} data-ui="pagination" data-page-target={targetId} aria-label={label} ref={root}>
      <ol>
        {previousLabel != null && (
          <li>
            <a rel="prev" href={pages[current - 2]?.href} aria-disabled={current <= 1 || undefined}>
              {previousLabel}
            </a>
          </li>
        )}
        {pages.map(({ href, label, accessibleLabel }, i) => (
          <li key={href}>
            <a
              data-page={i + 1}
              href={href}
              aria-label={accessibleLabel ?? `Page ${i + 1}`}
              aria-current={current === i + 1 ? 'page' : undefined}
            >
              {label ?? i + 1}
            </a>
          </li>
        ))}
        {nextLabel != null && (
          <li>
            <a
              rel="next"
              href={pages[current]?.href}
              aria-disabled={current >= pages.length || undefined}
            >
              {nextLabel}
            </a>
          </li>
        )}
      </ol>
    </nav>
  );
}

export function Slider({
  label,
  unit,
  format,
  id,
  value,
  defaultValue,
  ...props
}: Omit<ComponentPropsWithRef<'input'>, 'type' | 'children'> & {
  label: ReactNode;
  unit?: string;
  /** Says a value in other words, like a time or a price. Shown, and read by a screen reader. */
  format?: (value: number) => string;
}) {
  const speak = ({ detail }: CustomEvent<{ value: number; text: string }>) => {
    if (format) detail.text = format(detail.value);
  };
  const root = useBehavior<HTMLDivElement>(sliderBehaviors, { event: 'ui:format', onEvent: speak });
  const shown = value ?? defaultValue;
  const generated = useId();
  const inputId = id ?? generated;
  useEffect(() => {
    root.current?.dispatchEvent(new Event('ui:refresh'));
  }, [root, value, unit, format, props.min, props.max, props.step]);
  return (
    <div data-ui="slider" data-unit={unit} ref={root}>
      <label htmlFor={inputId}>{label}</label>
      <output htmlFor={inputId} aria-live="off">
        {format && shown !== undefined ? (
          format(Number(shown))
        ) : (
          <>
            {shown}
            {unit}
          </>
        )}
      </output>
      <input {...props} id={inputId} type="range" value={value} defaultValue={defaultValue} />
    </div>
  );
}

export function Toggle({
  pressed,
  defaultPressed = false,
  onPressedChange,
  size,
  ref,
  children,
  ...props
}: Omit<ComponentPropsWithRef<'button'>, 'type'> & {
  pressed?: boolean;
  defaultPressed?: boolean;
  onPressedChange?: (pressed: boolean) => void;
  size?: ComponentSize;
}) {
  const root = useBehavior<HTMLButtonElement>(toggleBehaviors);
  useImperativeHandle(ref, () => root.current!, [root]);
  useEffect(() => {
    const button = root.current;
    const changed = (event: Event) =>
      onPressedChange?.((event as CustomEvent<{ pressed: boolean }>).detail.pressed);
    button?.addEventListener('ui:toggle', changed);
    return () => button?.removeEventListener('ui:toggle', changed);
  }, [onPressedChange, root]);
  return (
    <button
      {...props}
      ref={root}
      type="button"
      data-ui="toggle"
      data-size={size}
      data-controlled={pressed !== undefined ? '' : undefined}
      aria-pressed={pressed ?? defaultPressed}
    >
      {children}
    </button>
  );
}

export function RadioGroup({
  legend,
  layout,
  children,
  ref,
  ...props
}: ComponentPropsWithRef<'fieldset'> & {
  /** Leave it out only inside a FormField, which brings its own label. */
  legend?: ReactNode;
  layout?: 'list' | 'inline' | 'cards';
}) {
  const root = useBehavior<HTMLFieldSetElement>(fieldBehaviors);
  useImperativeHandle(ref, () => root.current!, [root]);
  return (
    <fieldset {...props} {...styleOptions({ variant: layout })} data-ui="radio-group" ref={root}>
      {legend != null && <legend>{legend}</legend>}
      {children}
    </fieldset>
  );
}
