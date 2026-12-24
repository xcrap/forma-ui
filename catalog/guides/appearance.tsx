import { Button, Cluster, Stack } from '@forma-ui/react';

export default function Example() {
  return (
    <Stack>
      <Cluster>
        <Button>Solid</Button>
        <Button appearance="soft">Soft</Button>
        <Button appearance="outline">Outline</Button>
        <Button appearance="ghost">Ghost</Button>
        <Button appearance="frameless">Frameless</Button>
      </Cluster>
      <Cluster>
        <Button tone="danger">Solid</Button>
        <Button tone="danger" appearance="soft">
          Soft
        </Button>
        <Button tone="danger" appearance="outline">
          Outline
        </Button>
        <Button tone="danger" appearance="ghost">
          Ghost
        </Button>
        <Button tone="danger" appearance="frameless">
          Frameless
        </Button>
      </Cluster>
    </Stack>
  );
}
