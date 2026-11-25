import { notify } from '@forma-ui/core';
import { useRef } from 'react';
import { Button, Cluster, ToastRegion } from '@forma-ui/react';

export default function Example() {
  const region = useRef<HTMLDivElement>(null);
  const dismiss = useRef<(() => void) | null>(null);
  return (
    <Cluster>
      <Button
        onClick={() => {
          if (region.current)
            dismiss.current = notify(region.current, 'Proof ready for download.', { duration: 0 });
        }}
      >
        Show notification
      </Button>
      <Button variant="secondary" onClick={() => dismiss.current?.()}>
        Dismiss
      </Button>
      <ToastRegion ref={region} />
    </Cluster>
  );
}
