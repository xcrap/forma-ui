import { Cluster, Icon } from '@forma-ui/react';

const states = [
  { word: 'Later', name: 'circle-dashed', tone: 'muted' },
  { word: 'Next', name: 'circle', tone: 'muted' },
  { word: 'Approved', name: 'circle-check' },
  { word: 'Printed', name: 'circle-check-solid', tone: 'success' },
] as const;

export default function Example() {
  return (
    <Cluster style={{ gap: 'var(--fui-space-6)' }}>
      {states.map(({ word, ...icon }) => (
        <Cluster key={word} style={{ gap: 'var(--fui-space-2)' }}>
          <Icon {...icon} />
          {word}
        </Cluster>
      ))}
    </Cluster>
  );
}
