import { Compare } from '@forma-ui/react';

export default function Example() {
  return (
    <Compare
      label="Divider between the proof and the final print"
      before={
        <img
          src="/examples/html/art/harbour.webp"
          alt="Horta marina in black and white, before the color pass"
          width={560}
          height={420}
          style={{ filter: 'grayscale(1) contrast(0.92)' }}
        />
      }
      after={
        <img
          src="/examples/html/art/harbour.webp"
          alt="Horta marina in full color, with painted flagstones and moored yachts"
          width={560}
          height={420}
        />
      }
      beforeLabel="First proof"
      afterLabel="Final print"
    />
  );
}
