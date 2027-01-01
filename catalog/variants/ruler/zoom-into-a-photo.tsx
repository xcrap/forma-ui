import { useRef } from 'react';
import { Ruler, Stack } from 'formafui/react';

export default function Example() {
  const photo = useRef<HTMLImageElement>(null);
  return (
    <Stack
      style={{
        justifyItems: 'center',
        gap: 'var(--fui-space-6)',
        inlineSize: '28rem',
        maxInlineSize: '100%',
      }}
    >
      <figure
        style={{
          inlineSize: '100%',
          aspectRatio: '8 / 5',
          margin: 0,
          overflow: 'clip',
          borderRadius: 'var(--fui-radius-lg)',
        }}
      >
        <img
          ref={photo}
          src="/examples/html/art/horizon.webp"
          alt="First light over the sea"
          draggable={false}
          style={{
            inlineSize: '100%',
            blockSize: '100%',
            objectFit: 'cover',
            scale: 'var(--zoom, 1.6)',
            transformOrigin: '70% 92%',
          }}
        />
      </figure>
      <Ruler
        label="Zoom"
        name="zoom"
        size="sm"
        unit="×"
        min={1}
        max={5}
        step={0.1}
        defaultValue={1.6}
        onSlide={(value) => photo.current?.style.setProperty('--zoom', String(value))}
      />
    </Stack>
  );
}
