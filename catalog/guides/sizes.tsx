import { Button, Cluster, Input, Stack } from '@forma-ui/react';

export default function Example() {
  return (
    <Stack>
      <Cluster>
        <Input
          size="sm"
          aria-label="Small search"
          defaultValue="Pico"
          style={{ inlineSize: '9rem' }}
        />
        <Button size="sm">Small</Button>
      </Cluster>
      <Cluster>
        <Input aria-label="Regular search" defaultValue="Pico" style={{ inlineSize: '9rem' }} />
        <Button>Regular</Button>
      </Cluster>
      <Cluster>
        <Input
          size="lg"
          aria-label="Large search"
          defaultValue="Pico"
          style={{ inlineSize: '9rem' }}
        />
        <Button size="lg">Large</Button>
      </Cluster>
    </Stack>
  );
}
