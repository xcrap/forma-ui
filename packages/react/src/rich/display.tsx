'use client';
import { carouselBehaviors, chartBehaviors } from 'formafui/behaviors';
import {
  useEffect,
  useImperativeHandle,
  useMemo,
  useReducer,
  useRef,
  useState,
  type ComponentPropsWithRef,
  type CSSProperties,
  type ReactNode,
} from 'react';
import { styleOptions } from '../essentials/options.js';
import { join, type PartProps, type Parts } from '../parts.js';
import { Button, type ComponentSize, type Tone } from '../primitives.js';
import { useBehavior } from '../use-behavior.js';
import { useWords } from '../words.js';

export interface CarouselSlide {
  /** A small image for `indicators="thumbnails"`, with an empty `alt`. */
  thumbnail?: ReactNode;
  id: string;
  content: ReactNode;
  label?: string | undefined;
  /** Attributes for this slide alone, such as `data-testid`. */
  props?: PartProps<'div'> | undefined;
}
export type CarouselProps = Omit<ComponentPropsWithRef<'section'>, 'children'> & {
  label: string;
  slides: readonly CarouselSlide[];
  /** Buttons for each slide. `true` numbers them, and `thumbnails` shows the `thumbnail` of each. */
  indicators?: boolean | 'dots' | 'thumbnails' | undefined;
  layout?: 'single' | 'peek' | undefined;
  /** How many slides show at once. A narrow carousel shows fewer. */
  perView?: number | undefined;
  /** Put the two buttons on the slides instead of over them. */
  controls?: 'above' | 'over' | undefined;
  /**
   * The slide to show. Change it together with `onIndexChange`. As long as it stays the same, the
   * carousel goes back to it each time the slides have come to rest.
   */
  index?: number | undefined;
  defaultIndex?: number | undefined;
  /** Called while the slides move, however they do, except to the `index` that you have set. */
  onIndexChange?: ((index: number) => void) | undefined;
  /** The `children` of `previous` and `next` replace the arrows. `marker` is every dot. */
  parts?:
    | Parts<
        {
          controls: 'div';
          previous: 'button';
          position: 'span';
          next: 'button';
          track: 'div';
          slide: 'div';
          markers: 'div';
          marker: 'button';
        },
        'previous' | 'next'
      >
    | undefined;
};
export function Carousel({
  slides,
  label,
  indicators,
  layout,
  perView,
  controls,
  index: wanted,
  defaultIndex,
  onIndexChange,
  parts,
  style,
  ref,
  ...props
}: CarouselProps) {
  const say = useWords('carousel');
  const [moves, moved] = useReducer((count: number) => count + 1, 0);
  const root = useBehavior<HTMLElement>(carouselBehaviors, {
    event: 'fui:slide-change',
    onEvent({ detail: { index } }) {
      // The parent has asked for this one. To hear it again would send a slow one back and forth.
      if (index === wanted) return;
      onIndexChange?.(index);
      // Go back afterwards, unless the parent agrees.
      if (wanted !== undefined) moved();
    },
  });
  useImperativeHandle(ref, () => root.current!, [root]);
  const target = wanted ?? defaultIndex;
  const placed = useRef(false);
  const last = useRef(target);
  useEffect(() => {
    // The first one is where the carousel starts, so nothing moves there.
    const instant = !placed.current;
    const still = !instant && last.current === target;
    if (target !== undefined)
      root.current?.dispatchEvent(
        new CustomEvent('fui:set-slide', { detail: { index: target, instant, still } }),
      );
    placed.current = true;
    last.current = target;
  }, [root, target, moves]);
  return (
    <section
      {...props}
      ref={root}
      data-fui="carousel"
      data-layout={layout}
      {...styleOptions({
        'per-view': perView,
        controls: controls === 'above' ? undefined : controls,
      })}
      style={perView ? ({ '--fui-carousel-per-view': perView, ...style } as CSSProperties) : style}
      aria-label={label}
      aria-roledescription="carousel"
    >
      <div {...parts?.controls} data-part="controls">
        <Button
          variant="secondary"
          size="sm"
          aria-label={say('previousLabel')}
          {...parts?.previous}
          type="button"
          data-step="previous"
        >
          {parts?.previous?.children ?? '←'}
        </Button>
        <span {...parts?.position} data-part="position" role="status">
          {slides.length ? '1 / ' + slides.length : ''}
        </span>
        <Button
          variant="secondary"
          size="sm"
          aria-label={say('nextLabel')}
          {...parts?.next}
          type="button"
          data-step="next"
        >
          {parts?.next?.children ?? '→'}
        </Button>
      </div>
      <div
        tabIndex={0}
        aria-label={say('slidesLabel')}
        {...parts?.track}
        role="group"
        data-part="track"
      >
        {slides.map((slide, i) => (
          <div
            {...join(parts?.slide, slide.props)}
            key={slide.id}
            role="group"
            aria-roledescription="slide"
            aria-label={[say('positionLabel', { index: i + 1, count: slides.length }), slide.label]
              .filter(Boolean)
              .join(', ')}
          >
            {slide.content}
          </div>
        ))}
      </div>
      {indicators && (
        <div
          role="group"
          aria-label={say('chooseLabel')}
          {...parts?.markers}
          data-part="markers"
          data-kind={indicators === true ? undefined : indicators}
        >
          {slides.map((slide, index) => (
            <button
              {...parts?.marker}
              type="button"
              key={slide.id}
              data-slide-to={index}
              aria-label={[say('slideLabel', { index: index + 1 }), slide.label]
                .filter(Boolean)
                .join(' – ')}
              aria-current={index === 0}
            >
              {(indicators === 'thumbnails' && slide.thumbnail) || index + 1}
            </button>
          ))}
        </div>
      )}
    </section>
  );
}

interface ChartRow {
  label: string;
  /** What happened here, such as `New issue`. It stands over the plot and beside the values. */
  note?: string | undefined;
  /** The one to look at, such as now: a point on the line, or the bar that keeps its color. */
  highlight?: boolean | undefined;
  /** The color of a part of a donut: one of the four of the theme, or a color of your own. */
  color?: 1 | 2 | 3 | 4 | (string & {}) | undefined;
}
export interface ChartPoint extends ChartRow {
  /** `null` leaves a gap. */
  value: number | null;
}
export interface GroupedChartPoint extends ChartRow {
  values: readonly (number | null)[];
}
export interface ChartSeries {
  name: string;
  /** One of the four colors of the theme, or a color of your own. By default the next free one. */
  color?: 1 | 2 | 3 | 4 | (string & {}) | undefined;
  /** The period before, drawn in gray. */
  previous?: boolean | undefined;
}
export interface ChartTarget {
  value: number;
  /** What the line stands for, such as `Goal`. */
  label: string;
}
export type ChartProps = Omit<ComponentPropsWithRef<'figure'>, 'children' | 'title'> & {
  title: ReactNode;
  /** A line under the title. */
  description?: ReactNode;
  /** Controls beside the title, such as one for the period. */
  actions?: ReactNode;
  data: readonly (ChartPoint | GroupedChartPoint)[];
  series?: readonly (string | ChartSeries)[] | undefined;
  /** `donut` draws each row as a part of a ring, with the total in the middle. */
  variant?: 'bar' | 'line' | 'area' | 'donut' | undefined;
  /** The word for the total in the middle of a donut, and beside the pointer in a stack. */
  totalLabel?: string | undefined;
  /** Bars or areas on top of each other, for parts of a whole. */
  stacked?: boolean | undefined;
  /** Bars that lie down, for names that are longer than a date. */
  orientation?: 'vertical' | 'horizontal' | undefined;
  /** Lines are curves that never leave their values. `straight` goes from point to point. */
  curve?: 'smooth' | 'straight' | undefined;
  /** Only every so many labels under the axis, such as 4 for quarters of an hour. */
  labelEvery?: number | undefined;
  /** A dashed line at the value that should be reached. */
  target?: ChartTarget | readonly ChartTarget[] | undefined;
  /** The values in the plot: on every mark, only at the end of a line, or none. */
  values?: 'auto' | 'all' | 'none' | undefined;
  /** `filter` makes a switch of each name in the legend. */
  legend?: 'plain' | 'filter' | 'none' | undefined;
  size?: ComponentSize | undefined;
  /** The color of a chart with one series, when it is good or bad news. */
  tone?: Tone | undefined;
  /** The axis reaches at least this far, so two charts can share a scale. */
  min?: number | undefined;
  max?: number | undefined;
  /** Called for the row that is pressed in the plot, or by its name in the table. */
  onPointSelect?: ((point: ChartPoint | GroupedChartPoint, index: number) => void) | undefined;
  /**
   * Called for the point under the pointer or the arrow keys, so that the page can show it. When
   * nobody reads any more it is called without a point, and the index is -1.
   */
  onPointChange?:
    ((point: ChartPoint | GroupedChartPoint | undefined, index: number) => void) | undefined;
  /** The card with the values beside the pointer. `none` leaves it to `onPointChange`. */
  readout?: 'card' | 'none' | undefined;
  /**
   * The id of an element that says the point which is read. Inside it and in the figure itself,
   * `data-chart-label` takes the name of the point and `data-chart-value` its number, or that of the
   * series it names. They have their own text back afterwards.
   */
  readoutTarget?: string | undefined;
  /** The plot takes focus, and the arrow keys read it point by point. */
  focusable?: boolean | undefined;
  /** `focus` shows the line that opens the table only to those who come to it with Tab. */
  table?: 'visible' | 'focus' | undefined;
  labelHeading?: string | undefined;
  valueHeading?: string | undefined;
  /** Compact drops the axes, for a small trend beside a stated number. */
  density?: 'default' | 'compact' | undefined;
  /** `Intl.NumberFormat` options for the axis, the end of a line and the values under the pointer. */
  format?: Intl.NumberFormatOptions | undefined;
  /** The language of the numbers. Without one it is the `lang` of the page. */
  locale?: string | undefined;
  /** Start the axis of a line near its lowest value instead of at zero. */
  scale?: 'zero' | 'fit' | undefined;
  /** Shown in the plot while there is no data. */
  emptyText?: string | undefined;
  /** `data` is the table and the line that opens it. */
  parts?:
    | Parts<{
        title: 'figcaption';
        plot: 'div';
        legend: 'ul';
        data: 'details';
        summary: 'summary';
        table: 'table';
      }>
    | undefined;
};
export function Chart({
  title,
  description,
  actions,
  data,
  variant = 'bar',
  series,
  stacked,
  orientation,
  curve,
  labelEvery,
  target,
  values,
  legend,
  size,
  tone,
  min,
  max,
  onPointSelect,
  onPointChange,
  readout,
  readoutTarget,
  totalLabel,
  focusable,
  table,
  labelHeading,
  valueHeading,
  density,
  format,
  locale,
  scale,
  emptyText,
  parts,
  ref,
  ...props
}: ChartProps) {
  const say = useWords('chart');
  const root = useBehavior<HTMLElement>(chartBehaviors, {
    event: 'fui:point-change',
    onEvent: ({ detail: { index } }) => onPointChange?.(data[index], index),
  });
  // The page is asked for its language once it is there, so the server can write the same text.
  const own = locale?.replaceAll('_', '-');
  const [page, setPage] = useState<string | undefined>('en');
  useEffect(() => {
    const tag = root.current?.closest<HTMLElement>('[lang]')?.lang.replaceAll('_', '-');
    try {
      setPage(Intl.getCanonicalLocales(tag)[0]);
    } catch {
      setPage(undefined);
    }
  }, [root]);
  const language = own ?? page;
  const numbers = useMemo(() => new Intl.NumberFormat(language, format), [language, format]);
  const stated = (value: number | null | undefined) => ({
    'data-value': value ?? undefined,
    children: value == null ? undefined : numbers.format(value).replace('-', '\u2212'),
  });
  const columns = series?.map((one) => (typeof one === 'string' ? { name: one } : one));
  const targets = target ? [target].flat() : [];
  useImperativeHandle(ref, () => root.current!, [root]);
  return (
    <figure
      {...props}
      ref={root}
      data-fui="chart"
      data-variant={variant}
      data-density={density === 'compact' ? density : undefined}
      data-format={format && JSON.stringify(format)}
      data-locale={locale}
      data-scale={scale === 'fit' ? scale : undefined}
      data-empty={emptyText}
      {...styleOptions({
        stacked,
        orientation: orientation === 'horizontal' ? orientation : undefined,
        curve: curve === 'smooth' ? undefined : curve,
        'label-every': labelEvery,
        values: values === 'auto' ? undefined : values,
        legend: legend === 'plain' ? undefined : legend,
        size,
        tone,
        min,
        max,
        readout: readout === 'card' ? undefined : readout,
        'readout-target': readoutTarget,
        'total-label': totalLabel,
        focusable,
        table: table === 'visible' ? undefined : table,
      })}
    >
      <figcaption {...parts?.title}>
        {title}
        {description != null && <small>{description}</small>}
      </figcaption>
      {actions != null && <div data-part="actions">{actions}</div>}
      <div {...parts?.plot} data-part="plot" aria-hidden="true" />
      {(series || variant === 'donut') && <ul role="list" {...parts?.legend} data-part="legend" />}
      <details {...parts?.data}>
        <summary {...parts?.summary}>{say('dataLabel')}</summary>
        <table {...parts?.table} data-fui="table">
          <thead>
            <tr>
              <th scope="col">{labelHeading ?? say('labelHeading')}</th>
              {(columns ?? [{ name: valueHeading ?? say('valueHeading') }]).map(
                ({ name, color, previous }: ChartSeries, index) => (
                  <th scope="col" key={index} {...styleOptions({ color, previous })}>
                    {name}
                  </th>
                ),
              )}
            </tr>
          </thead>
          <tbody>
            {data.map((point, index) => (
              <tr key={index} {...styleOptions({ highlight: point.highlight, color: point.color })}>
                <th scope="row">
                  {onPointSelect ? (
                    <button type="button" onClick={() => onPointSelect(point, index)}>
                      {point.label}
                    </button>
                  ) : (
                    point.label
                  )}
                  {point.note && <small data-part="note">{point.note}</small>}
                </th>
                {('values' in point ? point.values : [point.value]).map((value, index) => (
                  <td key={index} {...stated(value)} />
                ))}
              </tr>
            ))}
          </tbody>
          {targets.length > 0 && (
            <tfoot>
              {targets.map(({ label, value }, index) => (
                <tr key={index} data-target="">
                  <th scope="row">{label}</th>
                  <td colSpan={columns?.length} {...stated(value)} />
                </tr>
              ))}
            </tfoot>
          )}
        </table>
      </details>
    </figure>
  );
}
