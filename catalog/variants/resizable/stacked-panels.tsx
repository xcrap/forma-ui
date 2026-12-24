import type { CSSProperties } from 'react';
import { Badge, Cluster, Heading, Resizable, Stack, Text } from '@forma-ui/react';

const checks = [
  { name: 'Place names', result: 'Passed', variant: 'success' },
  { name: 'Photograph credits', result: 'One missing', variant: 'warning' },
  { name: 'Links', result: 'Passed', variant: 'success' },
] as const;

export default function Example() {
  return (
    <Resizable
      id="proof-and-log"
      variant="framed"
      orientation="vertical"
      style={{ '--fui-resizable-height': '26rem' } as CSSProperties}
      panels={[
        {
          label: 'Proof',
          defaultSize: 50,
          min: 30,
          content: (
            <Stack style={{ gap: '0.5rem', padding: '1rem 1.25rem' }}>
              <Heading level={3} size="sm">
                Voices from the cliff
              </Heading>
              <Text size="sm">
                From the lookout at Ponta da Barca you hear the shearwaters before you see them.
                They come in after dark, thousands of them, and call to each other from burrows in
                the grass.
              </Text>
            </Stack>
          ),
        },
        {
          label: 'Checks',
          min: 20,
          collapsible: true,
          content: (
            <Stack style={{ gap: '0.75rem', padding: '1rem 1.25rem' }}>
              <strong>Checks</strong>
              {checks.map(({ name, result, variant }) => (
                <Cluster key={name} align="between">
                  <span>{name}</span>
                  <Badge dot variant={variant}>
                    {result}
                  </Badge>
                </Cluster>
              ))}
            </Stack>
          ),
        },
      ]}
    />
  );
}
