import { Carousel } from 'formafui/react';

const issues = [
  ['Issue 12', 'Pico'],
  ['Issue 11', 'Flores'],
  ['Issue 10', 'Faial'],
  ['Issue 9', 'São Jorge'],
  ['Issue 8', 'Terceira'],
  ['Issue 7', 'Corvo'],
] as const;

export default function Example() {
  return (
    <Carousel
      label="Past issues"
      perView={3}
      slides={issues.map(([issue, island]) => ({
        id: issue,
        label: issue,
        content: (
          <div data-part="caption">
            <small>{issue}</small>
            <h3>{island}</h3>
          </div>
        ),
      }))}
    />
  );
}
