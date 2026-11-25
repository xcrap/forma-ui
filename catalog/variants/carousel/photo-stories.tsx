import { Carousel } from '@forma-ui/react';

const stories = [
  { id: 'vineyard', title: 'Pico vineyards', alt: 'Basalt walls enclosing vineyard plots on Pico' },
  { id: 'harbour', title: 'Faial harbour', alt: 'Harbour and waterfront on Faial' },
  { id: 'flores', title: 'Walking Flores', alt: 'Green slopes on Flores' },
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
