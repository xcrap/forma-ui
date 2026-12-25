import { Compare } from '@forma-ui/react';

export default function Example() {
  return (
    <Compare
      label="Divider between the proof and the final print"
      before={
        <img
          src="/examples/html/art/horizon.webp"
          alt="The sea at first light in black and white, before the color pass"
          width={1120}
          height={747}
          style={{ filter: 'grayscale(1) contrast(0.92)' }}
        />
      }
      after={
        <img
          src="/examples/html/art/horizon.webp"
          alt="The same sky in full color, blue over a line of orange"
          width={1120}
          height={747}
        />
      }
      beforeLabel="First proof"
      afterLabel="Final print"
    />
  );
}
