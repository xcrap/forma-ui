import { useState } from 'react';
import { Button, Cluster, Stack, Description, Icon } from '@forma-ui/react';

export default function Example() {
  const [message, setMessage] = useState('Use the size that fits the available space.');
  function choose(size: string) {
    setMessage(size + ' selected.');
  }
  return (
    <Stack>
      <Cluster>
        <Button size="sm" onClick={() => choose('Compact')}>
          <Icon name="check" /> Compact
        </Button>
        <Button onClick={() => choose('Regular')}>Regular</Button>
        <Button size="lg" onClick={() => choose('Large')}>
          Large
        </Button>
      </Cluster>
      <Description role="status">{message}</Description>
    </Stack>
  );
}
