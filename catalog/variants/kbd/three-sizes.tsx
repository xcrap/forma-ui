import { Cluster, Kbd } from '@forma-ui/react';

export default function Example() {
  return (
    <Cluster style={{ gap: '1.25rem' }}>
      <Kbd size="sm" keys={['shift', 'command', 'P']} />
      <Kbd keys={['shift', 'command', 'P']} />
      <Kbd size="lg" keys={['shift', 'command', 'P']} />
    </Cluster>
  );
}
