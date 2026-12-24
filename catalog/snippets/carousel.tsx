import { Carousel } from '@forma-ui/react';

const collections = [
  { id: 'sunset', title: 'Sunset on Pico', detail: 'Field notes' },
  { id: 'horizon', title: 'The sea at first light', detail: 'Dispatches' },
  { id: 'dusk', title: 'Dusk over Flores', detail: 'Walking maps' },
];

export default function Example() {
  return (
    <Carousel
      label="Editorial collections"
      slides={collections.map(({ id, title, detail }) => ({
        id,
        label: title,
        content: (
          <figure data-part="photograph">
            <img
              src={'/examples/html/art/' + id + '.webp'}
              alt=""
              width={560}
              height={340}
              loading="lazy"
            />
            <figcaption>
              <strong>{title}</strong>
              <small>{detail}</small>
            </figcaption>
          </figure>
        ),
      }))}
    />
  );
}
