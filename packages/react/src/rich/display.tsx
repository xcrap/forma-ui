'use client';
import { carouselBehaviors, chartBehaviors } from '@forma-ui/core/behaviors';
import { useImperativeHandle, type ComponentPropsWithRef, type ReactNode } from 'react';
import { Button } from '../primitives.js';
import { useBehavior } from '../use-behavior.js';

export interface CarouselSlide {
  id: string;
  content: ReactNode;
  label?: string;
}
export type CarouselProps = Omit<ComponentPropsWithRef<'section'>, 'children'> & {
  label: string;
  slides: readonly CarouselSlide[];
  indicators?: boolean;
  layout?: 'single' | 'peek';
};
export function Carousel({ slides, label, indicators, layout, ref, ...props }: CarouselProps) {
  const root = useBehavior<HTMLElement>(carouselBehaviors);
  useImperativeHandle(ref, () => root.current!, [root]);
  return (
    <section
      {...props}
      ref={root}
      data-ui="carousel"
      data-layout={layout}
      aria-label={label}
      aria-roledescription="carousel"
    >
      <div data-part="controls">
        <Button
          type="button"
          variant="secondary"
          size="sm"
          data-step="previous"
          aria-label="Previous slide"
        >
          ←
        </Button>
        <span data-part="position" role="status">
          {slides.length ? '1 / ' + slides.length : ''}
        </span>
        <Button
          type="button"
          variant="secondary"
          size="sm"
          data-step="next"
          aria-label="Next slide"
        >
          →
        </Button>
      </div>
      <div data-part="track" tabIndex={0} role="group" aria-label="Slides">
        {slides.map((slide, i) => (
          <div
            key={slide.id}
            role="group"
            aria-roledescription="slide"
            aria-label={[i + 1 + ' of ' + slides.length, slide.label].filter(Boolean).join(', ')}
          >
            {slide.content}
          </div>
        ))}
      </div>
      {indicators && (
        <nav data-part="markers" aria-label="Choose slide">
          {slides.map((slide, index) => (
            <button
              type="button"
              key={slide.id}
              data-slide-to={index}
              aria-label={['Slide ' + (index + 1), slide.label].filter(Boolean).join(' – ')}
              aria-current={index === 0}
            >
              {index + 1}
            </button>
          ))}
        </nav>
      )}
    </section>
  );
}

export interface ChartPoint {
  label: string;
  value: number;
}
export interface GroupedChartPoint {
  label: string;
  values: readonly number[];
}
export type ChartProps = Omit<ComponentPropsWithRef<'figure'>, 'children' | 'title'> & {
  title: ReactNode;
  data: readonly (ChartPoint | GroupedChartPoint)[];
  series?: readonly string[];
  variant?: 'bar' | 'line' | 'area';
  labelHeading?: string;
  valueHeading?: string;
  /** Compact drops the axes, for a small trend beside a stated number. */
  density?: 'default' | 'compact';
  /** `Intl.NumberFormat` options for the axis, the end of a line and the values under the pointer. */
  format?: Intl.NumberFormatOptions;
  /** Start the axis of a line near its lowest value instead of at zero. */
  scale?: 'zero' | 'fit';
  /** Shown in the plot while there is no data. */
  emptyText?: string;
};
export function Chart({
  title,
  data,
  variant = 'bar',
  series,
  labelHeading = 'Period',
  valueHeading = 'Value',
  density,
  format,
  scale,
  emptyText,
  ref,
  ...props
}: ChartProps) {
  const root = useBehavior<HTMLElement>(chartBehaviors);
  useImperativeHandle(ref, () => root.current!, [root]);
  return (
    <figure
      {...props}
      ref={root}
      data-ui="chart"
      data-variant={variant}
      data-density={density === 'compact' ? density : undefined}
      data-format={format && JSON.stringify(format)}
      data-scale={scale === 'fit' ? scale : undefined}
      data-empty={emptyText}
    >
      <figcaption>{title}</figcaption>
      <div data-part="plot" aria-hidden="true" />
      {series && <ul data-part="legend" />}
      <details>
        <summary>View data</summary>
        <table data-ui="table">
          <thead>
            <tr>
              <th scope="col">{labelHeading}</th>
              {(series ?? [valueHeading]).map((heading, index) => (
                <th scope="col" key={index}>
                  {heading}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {data.map((point, index) => (
              <tr key={index}>
                <th scope="row">{point.label}</th>
                {('values' in point ? point.values : [point.value]).map((value, index) => (
                  <td key={index}>{value}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}
