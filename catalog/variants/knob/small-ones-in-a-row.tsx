import { Cluster, Knob } from 'formafui/react';

export default function Example() {
  return (
    <Cluster
      role="group"
      aria-label="Sound"
      style={{ gap: 'var(--fui-space-8)', justifyContent: 'center' }}
    >
      <Knob label="Volume" name="volume" size="sm" defaultValue={64} />
      <Knob label="Bass" name="bass" size="sm" min={-12} max={12} defaultValue={3} />
      <Knob label="Treble" name="treble" size="sm" min={-12} max={12} defaultValue={-4} />
    </Cluster>
  );
}
