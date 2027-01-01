import { useRef, useState, type CSSProperties } from 'react';
import { Ruler, Stack, Text } from 'formafui/react';

const lean = 'calc((var(--turn, 0) + 4.5) * 1deg)';
const frame: CSSProperties = {
  position: 'relative',
  inlineSize: '100%',
  aspectRatio: '8 / 5',
  margin: 0,
  overflow: 'clip',
  borderRadius: 'var(--fui-radius-lg)',
};
// The photo grows as much as its corners need, so the frame is always full.
const turned: CSSProperties = {
  position: 'absolute',
  inset: 0,
  rotate: lean,
  scale: `calc(cos(${lean}) + 1.6 * max(sin(${lean}), sin(-1 * ${lean})))`,
};
const thirds: CSSProperties = {
  position: 'absolute',
  inset: 0,
  opacity: 0,
  transition: 'opacity var(--fui-duration-slow) var(--fui-ease)',
  background: [
    'linear-gradient(#fff 0 0) 0 33.33% / 100% 1px no-repeat',
    'linear-gradient(#fff 0 0) 0 66.67% / 100% 1px no-repeat',
    'linear-gradient(#fff 0 0) 33.33% 0 / 1px 100% no-repeat',
    'linear-gradient(#fff 0 0) 66.67% 0 / 1px 100% no-repeat',
  ].join(),
};

export default function Example() {
  const photo = useRef<HTMLElement>(null);
  const lines = useRef<HTMLDivElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const [angle, setAngle] = useState(0);
  const left = Math.abs(angle + 4.5);
  // Thirds to judge by, for as long as it moves.
  function change(value: number) {
    setAngle(value);
    const show = (opacity: string) => lines.current?.style.setProperty('opacity', opacity);
    show('0.5');
    clearTimeout(timer.current);
    timer.current = setTimeout(show, 700, '0');
  }
  return (
    <Stack
      style={{
        justifyItems: 'center',
        gap: 'var(--fui-space-6)',
        inlineSize: '28rem',
        maxInlineSize: '100%',
      }}
    >
      <figure ref={photo} style={frame}>
        <div style={turned}>
          <img
            src="/examples/html/art/sunset.webp"
            alt="A dark sea under an orange sky"
            draggable={false}
            style={{
              position: 'absolute',
              left: '-135%',
              bottom: 0,
              inlineSize: '246%',
              maxInlineSize: 'none',
            }}
          />
        </div>
        <div ref={lines} aria-hidden="true" style={thirds} />
      </figure>
      <Ruler
        label="Straighten"
        name="angle"
        face="arc"
        unit="°"
        detent={5}
        min={-45}
        max={45}
        step={0.5}
        value={angle}
        onValueChange={change}
        // The exact place, also between two steps, so the photo moves as smoothly as the ruler.
        onSlide={(value) => photo.current?.style.setProperty('--turn', String(value))}
      />
      <Text size="sm" tone="muted">
        {left ? `The horizon leans by ${left}°` : 'The horizon is level'}
      </Text>
    </Stack>
  );
}
