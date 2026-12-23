import { Compare } from '@forma-ui/react';

export default function Example() {
  return (
    <Compare
      defaultPosition={32}
      label="Divider between newsprint and coated paper"
      before={
        <img
          src="/examples/html/art/vineyard.webp"
          alt="Vineyard walls on Pico as they print on newsprint, warm and soft"
          width={560}
          height={327}
          style={{ filter: 'sepia(0.55) contrast(0.82) brightness(1.08)' }}
        />
      }
      after={
        <img
          src="/examples/html/art/vineyard.webp"
          alt="The same walls on coated paper, dark and sharp"
          width={560}
          height={327}
        />
      }
      beforeLabel="Newsprint"
      afterLabel="Coated"
      caption="Lava walls near Criação Velha. The coated stock keeps detail in the shadows."
    />
  );
}
