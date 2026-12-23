'use client';
import {
  useEffect,
  useId,
  useRef,
  type ComponentPropsWithRef,
  type ComponentPropsWithoutRef,
  type ReactNode,
} from 'react';
import {
  navbarBehaviors,
  paginationBehaviors,
  sliderBehaviors,
  toggleBehaviors,
} from '@forma-ui/core/behaviors';
import type { ComponentSize } from '../primitives.js';
import { useBehavior } from '../use-behavior.js';

export function Navbar({
  brand,
  label,
  menuLabel = 'Menu',
  children,
  ...props
}: ComponentPropsWithoutRef<'nav'> & { brand?: ReactNode; label: string; menuLabel?: string }) {
  const root = useBehavior<HTMLElement>(navbarBehaviors);
  const id = useId();
  return (
    <nav {...props} data-ui="navbar" aria-label={label} ref={root}>
      {brand}
      <button data-part="trigger" type="button" aria-expanded="false" aria-controls={id}>
        {menuLabel}
      </button>
      <div data-part="links" id={id}>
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
  ...props
}: ComponentPropsWithoutRef<'nav'> & {
  pages: readonly { href: string; label?: ReactNode; accessibleLabel?: string }[];
  previousLabel?: ReactNode;
  nextLabel?: ReactNode;
  current?: number;
  targetId?: string;
  label?: string;
}) {
  const root = useBehavior<HTMLElement>(paginationBehaviors);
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
  id,
  value,
  defaultValue,
  ...props
}: Omit<ComponentPropsWithRef<'input'>, 'type' | 'children'> & {
  label: ReactNode;
  unit?: string;
}) {
  const root = useBehavior<HTMLDivElement>(sliderBehaviors);
  const generated = useId();
  const inputId = id ?? generated;
  useEffect(() => {
    root.current?.dispatchEvent(new Event('ui:refresh'));
  }, [root, value, unit, props.min, props.max, props.step]);
  return (
    <div data-ui="slider" data-unit={unit} ref={root}>
      <label htmlFor={inputId}>{label}</label>
      <output htmlFor={inputId} aria-live="off">
        {value ?? defaultValue}
        {unit}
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
  children,
  ...props
}: Omit<ComponentPropsWithoutRef<'button'>, 'type'> & {
  pressed?: boolean;
  defaultPressed?: boolean;
  onPressedChange?: (pressed: boolean) => void;
  size?: ComponentSize;
}) {
  const root = useBehavior<HTMLButtonElement>(toggleBehaviors);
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
