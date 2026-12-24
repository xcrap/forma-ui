import { Carousel } from '@forma-ui/react';

const pictures = [
  ['vineyard', 'Pico vineyards'],
  ['harbour', 'Harbor at first light'],
  ['flores', 'The highlands of Flores'],
];

export default function Example() {
  return (
    <Carousel
      label="Pictures of the issue"
      controls="over"
      indicators="thumbnails"
      slides={pictures.map(([id, title]) => ({
        id,
        label: title,
        thumbnail: <img src={'/examples/html/art/' + id + '.webp'} alt="" />,
        content: (
          <figure data-part="photograph">
            <img
              src={'/examples/html/art/' + id + '.webp'}
              alt=""
              width={560}
              height={340}
              loading="lazy"
            />
            <figcaption>{title}</figcaption>
          </figure>
        ),
      }))}
    />
  );
}
