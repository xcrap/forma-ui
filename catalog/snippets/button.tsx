import { useState } from 'react';
import { Button, Cluster, Description, Stack } from '@forma-ui/react';

export default function Example() {
  const [message, setMessage] = useState('Choose an action to see its result.');
  return (
    <Stack>
      <Cluster role="group" aria-label="Publishing actions">
        <Button onClick={() => setMessage('Draft saved')}>Save draft</Button>
        <Button variant="secondary" onClick={() => setMessage('Changes discarded')}>
          Discard changes
        </Button>
        <Button variant="ghost" onClick={() => setMessage('Preview ready')}>
          Preview
        </Button>
      </Cluster>
      <Description role="status">{message}</Description>
    </Stack>
  );
}
