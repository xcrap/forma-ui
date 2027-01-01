'use client';
import {
  useEffect,
  useId,
  useImperativeHandle,
  type ComponentPropsWithRef,
  type ElementType,
  type ReactElement,
  type ReactNode,
} from 'react';
import {
  dropdownBehaviors,
  fieldBehaviors,
  navbarBehaviors,
  paginationBehaviors,
  sliderBehaviors,
  toggleBehaviors,
} from 'formafui/behaviors';
import type { ComponentSize, Inset, Tone } from '../primitives.js';
import { NativeBox } from '../native-choice.js';
import { join, type Parts } from '../parts.js';
import { SelectMenu } from '../select-menu.js';
import { useBehavior } from '../use-behavior.js';
import { useWords } from '../words.js';
import { choiceState, useRadioName, type Choice } from '../choice.js';
import { styleOptions, takeLooks, type ControlLooks } from './options.js';

export type NavbarProps = ComponentPropsWithRef<'nav'> & {
  brand?: ReactNode;
  label: string;
  /** An icon needs a name too: `parts={{ trigger: { 'aria-label': 'Menu' } }}`. */
  menuLabel?: ReactNode;
  /**
   * `frameless` is for a page header that has a frame of its own, or none. `floating` lets the bar at
   * the bottom float over the page and draw itself together while that scrolls.
   */
  appearance?: 'frameless' | 'floating' | undefined;
  /** `bottom` is the bar of a phone, with an icon over each name. Put it last in the page. */
  placement?: 'top' | 'bottom' | undefined;
  size?: ComponentSize | undefined;
  /** The width of the bar under which the links wait behind a button: 24, 40 or 56rem. */
  breakpoint?: 'sm' | 'md' | 'lg' | undefined;
  /** How the link of the page in view is marked. A fill is the default. */
  current?: 'fill' | 'underline' | 'text' | undefined;
  /**
   * The words in a floating bar: under every icon, which is the default, beside the one of the page
   * in view, or none. Put each in a `<span data-part="label">`. A screen reader says all of them.
   */
  labels?: 'all' | 'current' | 'none' | undefined;
  /**
   * Buttons at the end. They stay in view when the links fold. Beside a floating bar there is room
   * for one button with an icon, or for a `Dropdown` that has one.
   */
  actions?: ReactNode;
  parts?: Parts<{ trigger: 'button'; links: 'div'; actions: 'div' }> | undefined;
};

export function Navbar({
  brand,
  label,
  menuLabel,
  appearance,
  placement,
  size,
  breakpoint,
  current,
  labels,
  actions,
  parts,
  children,
  id,
  ref,
  ...props
}: NavbarProps) {
  const word = useWords('navbar');
  const root = useBehavior<HTMLElement>(navbarBehaviors);
  useImperativeHandle(ref, () => root.current!, [root]);
  const generated = useId();
  const linksId = (id ?? generated) + '-links';
  return (
    <nav
      {...props}
      {...styleOptions({
        appearance,
        placement: placement === 'top' ? undefined : placement,
        size,
        breakpoint,
        current,
        labels,
      })}
      id={id}
      data-fui="navbar"
      aria-label={label}
      ref={root}
    >
      {brand}
      {/* The links at the bottom never fold, so there is nothing to open. */}
      {placement !== 'bottom' && (
        <button
          {...parts?.trigger}
          data-part="trigger"
          type="button"
          aria-expanded="false"
          aria-controls={linksId}
        >
          {menuLabel ?? word('menuLabel')}
        </button>
      )}
      <div {...parts?.links} data-part="links" id={linksId}>
        {children}
      </div>
      {actions != null && (
        <div {...parts?.actions} data-part="actions">
          {actions}
        </div>
      )}
    </nav>
  );
}

/**
 * The pages to list: the first, the last and those around the current one. A zero is a gap. The
 * number of places never changes, so the arrows stay where they are.
 */
function pagesAround(current: number, count: number, siblings: number) {
  const places = siblings * 2 + 5;
  const run = (from: number, length: number) => Array.from({ length }, (_, i) => from + i);
  if (count <= places) return run(1, count);
  if (current <= siblings + 3) return [...run(1, places - 2), 0, count];
  if (current >= count - siblings - 2) return [1, 0, ...run(count - places + 3, places - 2)];
  return [1, 0, ...run(current - siblings, siblings * 2 + 1), 0, count];
}

export type PaginationProps<Control extends 'a' | 'button' = 'a'> = Omit<
  ComponentPropsWithRef<'nav'>,
  'children'
> & {
  /** Every page, for a few of them. For many pages give `count` and `href` instead. */
  pages?:
    | readonly { href: string; label?: ReactNode; accessibleLabel?: string | undefined }[]
    | undefined;
  /** How many pages there are. */
  count?: number | undefined;
  /** The address of a page. */
  href?: ((page: number) => string) | undefined;
  /** How many pages to list on each side of the current one. */
  siblings?: number | undefined;
  current?: number | undefined;
  /** Receives the requested page. Omit `href` and `pages` for buttons controlled by `current`. */
  onPageChange?: ((page: number) => void) | undefined;
  /** Disable page and page size changes. */
  disabled?: boolean | undefined;
  /** Disable changes and mark the navigation busy until the page arrives. */
  loading?: boolean | undefined;
  previousLabel?: ReactNode;
  nextLabel?: ReactNode;
  /** `compact` shows the arrows and "3 of 13" at any width. */
  layout?: 'compact' | undefined;
  size?: ComponentSize | undefined;
  tone?: Tone | undefined;
  appearance?: 'outline' | 'solid' | undefined;
  /** What is in view, such as "1–20 of 312". */
  summary?: ReactNode;
  /** How many rows a page has, and what else there is to choose. */
  pageSize?: number | undefined;
  pageSizes?: readonly number[] | undefined;
  onPageSizeChange?: ((size: number) => void) | undefined;
  targetId?: string | undefined;
  label?: string | undefined;
  /** The link component of your router. */
  linkAs?: ElementType | undefined;
  /** `link` is a page, and `previous` and `next` are the arrows. */
  parts?:
    | Parts<{
        list: 'ol';
        link: Control;
        previous: Control;
        next: Control;
        gap: 'li';
        status: 'li';
        summary: 'span';
        'page-size': 'label';
      }>
    | undefined;
} & (Control extends 'button' ? { pages?: undefined; href?: undefined } : unknown);

export function Pagination(props: PaginationProps<'button'>): ReactElement;
export function Pagination(props: PaginationProps): ReactElement;
export function Pagination({
  pages,
  count = pages?.length ?? 1,
  href,
  siblings,
  current = 1,
  onPageChange,
  disabled,
  loading,
  previousLabel,
  nextLabel,
  layout,
  size,
  tone,
  appearance,
  summary,
  pageSize,
  pageSizes,
  onPageSizeChange,
  targetId,
  label,
  linkAs = 'a',
  parts,
  ref,
  ...props
}: PaginationProps | PaginationProps<'button'>) {
  const word = useWords('pagination');
  const buttons = !pages && !href;
  const blocked = disabled || loading;
  // Only links can switch between pages already present at the target.
  const target = buttons ? undefined : targetId;
  const root = useBehavior<HTMLElement>(paginationBehaviors);
  useImperativeHandle(ref, () => root.current!, [root]);
  useEffect(() => {
    root.current?.dispatchEvent(new CustomEvent('fui:refresh', { detail: { page: current } }));
  }, [current, target, root]);
  useEffect(() => {
    const element = root.current;
    // With a target the script has turned the page already. Without one the app does.
    const name = target ? 'fui:page-change' : 'fui:before-page-change';
    const turn = (event: Event) => {
      if (!onPageChange || blocked || event.target !== element) return;
      event.preventDefault();
      onPageChange(Number((event as CustomEvent<{ page: string }>).detail.page));
    };
    element?.addEventListener(name, turn);
    return () => element?.removeEventListener(name, turn);
  }, [root, onPageChange, target, blocked]);
  const address = (page: number) =>
    page < 1 || page > count ? undefined : (href?.(page) ?? pages?.[page - 1]?.href);
  const control = (page: number, text: ReactNode, name?: string, rel?: 'prev' | 'next') => {
    const part = rel === 'prev' ? 'previous' : (rel ?? 'link');
    const selected = !rel && page === current;
    // An arrow at the end keeps an address, because without one it would lose the focus.
    const url = address(page);
    const atEnd = rel && url === undefined;
    const destination = blocked ? undefined : atEnd ? address(current) : url;
    const Control = buttons ? 'button' : destination === undefined ? 'a' : linkAs;
    return (
      <Control
        {...parts?.[part]}
        data-page={page}
        aria-label={name ?? parts?.[part]?.['aria-label']}
        aria-current={selected ? 'page' : undefined}
        {...(buttons
          ? {
              type: 'button',
              'data-part': part,
              disabled: blocked || !onPageChange || selected || page < 1 || page > count,
            }
          : {
              ...(rel && { rel }),
              href: destination,
              ...(blocked && { role: 'link' }),
              ...((atEnd || blocked) && { 'aria-disabled': true }),
            })}
      >
        {text}
      </Control>
    );
  };
  // A list of pages without a limit has all of them. The script needs them to turn to one.
  const listed = pages && siblings === undefined ? count : (siblings ?? 1);
  const arrows = pages === undefined || layout === 'compact';
  const arrow = (rel: 'prev' | 'next', page: number, text: ReactNode, name: string) => {
    if (text == null && !arrows) return null;
    return <li>{control(page, text, text == null ? name : undefined, rel)}</li>;
  };
  return (
    <nav
      {...props}
      {...styleOptions({ layout, size, tone, appearance })}
      data-fui="pagination"
      data-page-target={target}
      aria-label={label ?? word('label')}
      aria-busy={loading || props['aria-busy']}
      ref={root}
    >
      {summary != null && (
        <span {...parts?.summary} data-part="summary" role="status">
          {summary}
        </span>
      )}
      <ol {...parts?.list}>
        {arrow('prev', current - 1, previousLabel, word('previousLabel'))}
        {pagesAround(current, count, listed).map((page, place) => {
          const item = pages?.[page - 1];
          return page ? (
            <li key={page}>
              {control(
                page,
                item?.label ?? page,
                item?.accessibleLabel ?? word('pageLabel', { page }),
              )}
            </li>
          ) : (
            <li {...parts?.gap} key={'gap-' + place} data-part="gap" aria-hidden="true">
              …
            </li>
          );
        })}
        {arrows && (
          <li {...parts?.status} data-part="status">
            {word('statusLabel', { page: current, count })}
          </li>
        )}
        {arrow('next', current + 1, nextLabel, word('nextLabel'))}
      </ol>
      {pageSize !== undefined && pageSizes && (
        <label {...parts?.['page-size']} data-part="page-size">
          {word('pageSizeLabel')}
          <SelectMenu
            size={size}
            search="never"
            disabled={blocked}
            value={String(pageSize)}
            options={pageSizes.map((step) => ({ value: String(step), label: String(step) }))}
            onValueChange={(step) => onPageSizeChange?.(Number(step))}
          />
        </label>
      )}
    </nav>
  );
}

type SliderInput = Omit<
  ComponentPropsWithRef<'input'>,
  'type' | 'size' | 'children' | 'value' | 'defaultValue'
>;
export type SliderProps = SliderInput &
  ControlLooks & {
    label: ReactNode;
    /** Two numbers make a range with two thumbs. */
    value?: number | string | readonly [number, number] | undefined;
    defaultValue?: number | string | readonly [number, number] | undefined;
    /** One number for one thumb, two for a range. */
    onValueChange?: ((value: number | [number, number]) => void) | undefined;
    /** With two thumbs, the names of the lower and the upper one. */
    thumbLabels?: readonly [string, string] | undefined;
    /** With two thumbs, the form field of the upper one. */
    endName?: string | undefined;
    unit?: string | undefined;
    /** Says a value in other words, like a time or a price. Shown, and read by a screen reader. */
    format?: ((value: number) => string) | undefined;
    /** Values to aim for, under the track. */
    marks?: readonly (number | { value: number; label?: string | undefined })[] | undefined;
    /** How much there is at each place, from the lowest value to the highest. Drawn above the line. */
    amounts?: readonly number[] | undefined;
    /** How the amounts are drawn. */
    face?: 'bars' | 'curve' | undefined;
    /** What the amounts show, in a short sentence for a screen reader. */
    amountsLabel?: string | undefined;
    /**
     * The id of a number field that always has the same value, for who would rather type. With two
     * thumbs two ids with a space between them, the lower one first.
     */
    inputTarget?: string | undefined;
    /** Leave the value out where something else shows it. */
    showValue?: boolean | undefined;
    /** Keeps the label for a screen reader only, where a title says the same. */
    hideLabel?: boolean | undefined;
    orientation?: 'horizontal' | 'vertical' | undefined;
    /** `className` and `style` go to the outer element, and everything else goes to the input. */
    parts?:
      | Parts<{
          root: 'div';
          label: 'label';
          output: 'output';
          control: 'div';
          input: 'input';
        }>
      | undefined;
  };

/** The props of a slider that holds one number, or of one that holds a pair. */
type SliderOf<Value, Given = Value> = Omit<
  SliderProps,
  'value' | 'defaultValue' | 'onValueChange'
> & {
  value?: Given | undefined;
  defaultValue?: Given | undefined;
  onValueChange?: ((value: Value) => void) | undefined;
};

const isPair = (value: unknown): value is readonly [number, number] => Array.isArray(value);

// The handler gets what the slider holds, so that a state and its setter fit as they are.
export function Slider(props: SliderOf<number, number | string>): ReactElement;
export function Slider(props: SliderOf<[number, number], readonly [number, number]>): ReactElement;
export function Slider(props: SliderProps): ReactElement;
export function Slider({
  label,
  unit,
  format,
  id,
  name,
  endName,
  value,
  defaultValue,
  onValueChange,
  onChange,
  thumbLabels,
  marks,
  amounts,
  face,
  amountsLabel,
  inputTarget,
  showValue = true,
  hideLabel = false,
  orientation,
  className,
  style,
  parts,
  ...props
}: Omit<SliderProps, 'onValueChange'> & {
  // As a method, which may take less than it can be given.
  onValueChange?(value: number | [number, number]): void;
}) {
  const speak = ({ detail }: CustomEvent<{ value: number; text: string }>) => {
    if (format) detail.text = format(detail.value);
  };
  const shown = value ?? defaultValue;
  const range = isPair(shown);
  const root = useBehavior<HTMLDivElement>(sliderBehaviors, {
    event: 'fui:format',
    onEvent: speak,
    // Another number of thumbs, or something that was not there.
    structure: `${range} ${showValue} ${!amounts} ${!inputTarget}`,
  });
  const word = useWords('slider');
  const [looks, input] = takeLooks(props);
  const generated = useId();
  const inputId = id ?? generated;
  const marksId = marks && inputId + '-marks';
  useEffect(() => {
    root.current?.dispatchEvent(new Event('fui:refresh'));
  }, [root, value, unit, format, props.min, props.max, props.step]);
  const say = (one: number | string) => (format ? format(Number(one)) : `${one}${unit ?? ''}`);
  const report: SliderInput['onChange'] = (event) => {
    onChange?.(event);
    const inputs = root.current!.querySelectorAll<HTMLInputElement>('input[type="range"]');
    const [low, high] = Array.from(inputs, (one) => one.valueAsNumber);
    onValueChange?.(high === undefined ? low! : [low!, high]);
    // The page can keep the old value without a new render, and then the track has to follow it.
    queueMicrotask(() => root.current?.dispatchEvent(new Event('fui:refresh')));
  };
  const thumb = (index: 0 | 1) => (
    <input
      // The lower one has the id and the name, so it has the ref as well.
      {...join(parts?.input, { ...input, ...(index && { ref: null }), onChange: report })}
      {...(range && {
        'aria-label': thumbLabels?.[index] ?? word(index ? 'highLabel' : 'lowLabel'),
      })}
      id={index ? inputId + '-end' : inputId}
      name={index ? endName : name}
      type="range"
      list={index ? undefined : (marksId ?? input.list)}
      value={isPair(value) ? value[index] : (value as number | string | undefined)}
      defaultValue={
        isPair(defaultValue) ? defaultValue[index] : (defaultValue as number | string | undefined)
      }
    />
  );
  return (
    <div
      {...(range && { role: 'group', 'aria-labelledby': inputId + '-label' })}
      {...parts?.root}
      className={className}
      style={style}
      {...looks}
      data-fui="slider"
      data-orientation={orientation}
      data-unit={unit}
      data-amounts={amounts?.join(' ')}
      data-face={face}
      data-amounts-label={amountsLabel}
      data-input-target={inputTarget}
      ref={root}
    >
      {range ? (
        <span
          {...parts?.label}
          id={inputId + '-label'}
          data-part={hideLabel ? 'sr-label' : 'label'}
        >
          {label}
        </span>
      ) : (
        <label {...parts?.label} htmlFor={inputId} data-part={hideLabel ? 'sr-label' : undefined}>
          {label}
        </label>
      )}
      {showValue && (
        <output {...parts?.output} htmlFor={inputId} aria-live="off">
          {shown !== undefined &&
            (isPair(shown) ? shown.map(say).join(' – ') : say(shown as number))}
        </output>
      )}
      {range ? (
        <div {...parts?.control} data-part="control">
          {thumb(0)}
          {thumb(1)}
        </div>
      ) : (
        thumb(0)
      )}
      {marks && (
        <datalist id={marksId}>
          {marks.map((mark) => {
            const { value: at, label: text } = typeof mark === 'number' ? { value: mark } : mark;
            return <option key={at} value={at} label={text} />;
          })}
        </datalist>
      )}
    </div>
  );
}

export type ToggleProps = Omit<ComponentPropsWithRef<'button'>, 'type'> & {
  pressed?: boolean | undefined;
  defaultPressed?: boolean | undefined;
  onPressedChange?: ((pressed: boolean) => void) | undefined;
  size?: ComponentSize | undefined;
  /** What it means when it is on. */
  tone?: Tone | undefined;
  /** `ghost` has no frame, for toolbars. `solid` fills the button while it is on. */
  appearance?: 'soft' | 'solid' | 'ghost' | undefined;
  /** A number at the end, such as how many people liked it. */
  count?: ReactNode;
  /** Line up the words or the glyph with the edge around it, as `inset` on a Button does. */
  inset?: Inset | undefined;
};

export function Toggle({
  pressed,
  defaultPressed = false,
  onPressedChange,
  size,
  tone,
  appearance,
  count,
  inset,
  ref,
  children,
  ...props
}: ToggleProps) {
  const root = useBehavior<HTMLButtonElement>(toggleBehaviors);
  useImperativeHandle(ref, () => root.current!, [root]);
  useEffect(() => {
    const button = root.current;
    const changed = (event: Event) =>
      onPressedChange?.((event as CustomEvent<{ pressed: boolean }>).detail.pressed);
    button?.addEventListener('fui:toggle', changed);
    return () => button?.removeEventListener('fui:toggle', changed);
  }, [onPressedChange, root]);
  return (
    <button
      {...props}
      ref={root}
      type="button"
      {...styleOptions({ size, tone, appearance, inset })}
      data-fui="toggle"
      data-controlled={pressed !== undefined ? '' : undefined}
      aria-pressed={pressed ?? defaultPressed}
    >
      {children}
      {count != null && <span data-part="count">{count}</span>}
    </button>
  );
}

export interface RadioChoice<Value extends string = string> extends Choice<Value> {
  /** With the `tiles` layout: an image or a small sample. Only to be looked at. */
  picture?: ReactNode;
}

export type RadioGroupProps<Value extends string = string> = Omit<
  ComponentPropsWithRef<'fieldset'>,
  'defaultValue'
> & {
  /** Leave it out only inside a FormField, which brings its own label. */
  legend?: ReactNode;
  /** Keep the legend for assistive technology only. */
  hideLegend?: boolean | undefined;
  /** `tiles` puts the `picture` of each option above its name. */
  layout?: 'list' | 'inline' | 'cards' | 'tiles' | undefined;
  size?: ComponentSize | undefined;
  tone?: Tone | undefined;
  /** The choices. Without them, put labels with a Radio inside. */
  options?: readonly RadioChoice<Value>[] | undefined;
  /** The form field of the `options`. Without it the choice stays out of the submitted data. */
  name?: string | undefined;
  value?: Value | undefined;
  defaultValue?: Value | undefined;
  onValueChange?: ((value: Value) => void) | undefined;
  /** For the `options`: one has to be chosen. */
  required?: boolean | undefined;
};

export function RadioGroup<Value extends string = string>({
  legend,
  hideLegend,
  layout,
  size,
  tone,
  options,
  name,
  value,
  defaultValue,
  onValueChange,
  required,
  children,
  ref,
  ...props
}: RadioGroupProps<Value>) {
  const root = useBehavior<HTMLFieldSetElement>(fieldBehaviors);
  useImperativeHandle(ref, () => root.current!, [root]);
  const radioName = useRadioName(name);
  const choice = (option: Choice<Value>) => (
    <label key={option.value}>
      <NativeBox
        type="radio"
        data-fui="radio"
        name={radioName}
        form={props.form}
        value={option.value}
        disabled={option.disabled}
        required={required}
        {...choiceState(option.value, value, defaultValue)}
        onChange={() => onValueChange?.(option.value)}
      />
      {option.icon}
      {option.description == null ? (
        option.label
      ) : (
        <span>
          <strong>{option.label}</strong>
          <small>{option.description}</small>
        </span>
      )}
    </label>
  );
  return (
    <fieldset
      {...props}
      {...styleOptions({ variant: layout, size, tone })}
      data-fui="radio-group"
      ref={root}
    >
      {legend != null && <legend data-part={hideLegend ? 'sr-label' : undefined}>{legend}</legend>}
      {layout === 'tiles' && options ? (
        <div data-part="tiles">
          {options.map((option) => (
            <div data-part="tile" key={option.value}>
              <div data-part="picture" inert aria-hidden="true">
                {option.picture}
              </div>
              {choice(option)}
            </div>
          ))}
        </div>
      ) : (
        options?.map(choice)
      )}
      {children}
    </fieldset>
  );
}

/** The steps in the middle of a long path, behind three dots. */
export function MoreSteps({
  steps,
  linkAs,
  parts,
}: {
  steps: readonly { label: ReactNode; href?: string | undefined }[];
  linkAs: ElementType;
  parts?: Parts<{ link: 'a'; more: 'button'; panel: 'div' }> | undefined;
}) {
  const word = useWords('breadcrumbs');
  const root = useBehavior<HTMLDivElement>(dropdownBehaviors);
  const id = useId();
  return (
    <div data-fui="dropdown" ref={root}>
      <button
        {...parts?.more}
        type="button"
        data-fui="button"
        data-size="sm"
        data-variant="ghost"
        data-icon-only=""
        aria-label={word('moreLabel', { count: steps.length })}
        popoverTarget={id}
      >
        <span data-fui="icon" data-icon="ellipsis" aria-hidden="true" />
      </button>
      <div {...parts?.panel} id={id} popover="auto" data-part="panel">
        {steps.map((step, index) => {
          const Link = step.href ? linkAs : 'a';
          return (
            <Link {...parts?.link} key={index} href={step.href}>
              {step.label}
            </Link>
          );
        })}
      </div>
    </div>
  );
}
