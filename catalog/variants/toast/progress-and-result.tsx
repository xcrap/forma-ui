import { useRef } from 'react';
import { notify } from '@forma-ui/core';
import { Button, Cluster, Stack, ToastRegion } from '@forma-ui/react';

// Stands in for a request to your server.
const publish = (accepted: boolean) =>
  new Promise<string>((resolve, reject) =>
    setTimeout(() => (accepted ? resolve('07:30') : reject(new Error('No cover image'))), 1200),
  );

export default function Example() {
  const region = useRef<HTMLDivElement>(null);

  function follow(accepted: boolean) {
    notify
      .promise(region.current!, publish(accepted), {
        loading: 'Scheduling the edition…',
        success: (time) => 'The edition goes out at ' + time + '.',
        error: { message: 'The edition was not scheduled.', description: 'Add a cover image.' },
      })
      .catch(() => {});
  }

  return (
    <Stack>
      <Cluster>
        <Button onClick={() => follow(true)}>Schedule edition</Button>
        <Button variant="secondary" onClick={() => follow(false)}>
          Schedule without a cover
        </Button>
      </Cluster>
      <ToastRegion ref={region} />
    </Stack>
  );
}
