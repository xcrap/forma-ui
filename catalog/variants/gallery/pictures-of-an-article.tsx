import { GalleryViewer, Text } from 'formafui/react';

export default function Example() {
  return (
    <GalleryViewer style={{ maxInlineSize: '32rem' }}>
      <Text layout="article">
        <h2>The last boat to Madalena</h2>
        <p>
          We left Horta at seven, with the light already low. For ten minutes the mountain stood red
          above the clouds, and nobody on deck said a word.
        </p>
        <figure>
          <a href="/examples/html/art/sunset.webp">
            <img
              src="/examples/html/art/sunset.webp"
              alt="Red clouds over a dark mountain"
              width={1120}
              height={747}
            />
          </a>
          <figcaption>Pico from the ferry, a little after seven.</figcaption>
        </figure>
        <p>
          On the other side the sky had turned violet. We waited on the pier until the first stars
          came out.
        </p>
        <figure>
          <a href="/examples/html/art/violet.webp">
            <img
              src="/examples/html/art/violet.webp"
              alt="A violet sky after sunset"
              width={1120}
              height={747}
            />
          </a>
          <figcaption>Blue hour in Madalena, from the end of the pier.</figcaption>
        </figure>
      </Text>
    </GalleryViewer>
  );
}
