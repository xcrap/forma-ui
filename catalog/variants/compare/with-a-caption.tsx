import { Compare } from '@forma-ui/react';

export default function Example() {
  return (
    <Compare
      defaultPosition={32}
      label="Divider between newsprint and coated paper"
      before={
        <img
          src="/examples/html/art/sunset.webp"
          alt="A sunset at Pico as it prints on newsprint, warm and soft"
          width={1120}
          height={747}
          style={{ filter: 'sepia(0.55) contrast(0.82) brightness(1.08)' }}
        />
      }
      after={
        <img
          src="/examples/html/art/sunset.webp"
          alt="The same sky on coated paper, deep and clear"
          width={1120}
          height={747}
        />
      }
      beforeLabel="Newsprint"
      afterLabel="Coated"
      caption="Sunset near Criação Velha. The coated stock keeps the color in the shadows."
    />
  );
}
