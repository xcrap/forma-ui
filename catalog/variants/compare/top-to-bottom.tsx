import { Compare } from '@forma-ui/react';

export default function Example() {
  return (
    <Compare
      orientation="vertical"
      defaultPosition={58}
      label="Divider between the raw file and the graded one"
      before={
        <img
          src="/examples/html/art/dusk.webp"
          alt="Dusk over Flores, flat and pale as it left the camera"
          width={560}
          height={747}
          style={{ aspectRatio: '4 / 5', filter: 'saturate(0.35) contrast(0.8) brightness(1.1)' }}
        />
      }
      after={
        <img
          src="/examples/html/art/dusk.webp"
          alt="The same sky with a deep pink and a clear blue"
          width={560}
          height={747}
          style={{ aspectRatio: '4 / 5', filter: 'saturate(1.15) contrast(1.05)' }}
        />
      }
      beforeLabel="Raw file"
      afterLabel="Graded"
    />
  );
}
