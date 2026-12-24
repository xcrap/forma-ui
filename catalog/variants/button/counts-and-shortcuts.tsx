import { Button, Cluster, Icon, Kbd } from '@forma-ui/react';

export default function Example() {
  return (
    <Cluster>
      <Button variant="secondary" count={12}>
        <Icon name="message-square" />
        Notes
      </Button>
      <Button appearance="soft" tone="info" count="1,204">
        New readers
      </Button>
      <Button>
        Save
        <Kbd keys={['command', 'S']} />
      </Button>
    </Cluster>
  );
}
