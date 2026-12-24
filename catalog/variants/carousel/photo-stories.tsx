import { Carousel } from '@forma-ui/react';

const stories = [
  { id: 'sunset', title: 'Sunset on Pico', alt: 'An orange sky over the sea at Pico' },
  { id: 'horizon', title: 'First light on Faial', alt: 'A blue sky over the sea at Faial' },
  { id: 'dusk', title: 'Dusk over Flores', alt: 'A pink and blue sky over Flores' },
];
export default function Example() {
  return (
    <Carousel
      label="Photo stories"
      slides={stories.map(({ id, title, alt }) => ({
        id,
        label: title,
        content: (
          <figure data-part="photograph">
            <img
              src={'/examples/html/art/' + id + '.webp'}
              alt={alt}
              width={560}
              height={340}
              loading="lazy"
            />
            <figcaption>
              <strong>{title}</strong>
              <a href={'/examples/html/#story-' + id}>Read story →</a>
            </figcaption>
          </figure>
        ),
      }))}
    />
  );
}
