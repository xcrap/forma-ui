import type { CSSProperties } from 'react';
import { Cluster, Stack, ToastRegion, ToastTrigger } from '@forma-ui/react';

export default function Example() {
  return (
    <Stack style={{ '--fui-toast-offset': '5rem' } as CSSProperties}>
      <Cluster>
        <ToastTrigger
          targetId="bar-notices"
          message="Photo added to the story."
          action="Undo"
          variant="secondary"
        >
          Add the photo
        </ToastTrigger>
      </Cluster>
      <ToastRegion id="bar-notices" position="bottom" />
    </Stack>
  );
}
