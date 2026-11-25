import { Carousel } from '@forma-ui/react';
const issues = [
  ['vineyard', 'Pico · Field notes'],
  ['harbour', 'Faial · Tide tables'],
  ['type', 'São Miguel · Archives'],
  ['flores', 'Flores · Walking map'],
];
export default function Example() {
  return (
    <Carousel
      label="Recent editions"
      layout="peek"
      slides={issues.map(([id, title]) => ({
        id,
        label: title,
        content: (
          <figure data-part="photograph">
            <img
              loading="lazy"
              src={'/examples/html/art/' + id + '.webp'}
              alt=""
              width={560}
              height={290}
            />
            <figcaption>
              <a href={'/examples/html/#story-' + id}>{title}</a>
            </figcaption>
          </figure>
        ),
      }))}
    />
  );
}
