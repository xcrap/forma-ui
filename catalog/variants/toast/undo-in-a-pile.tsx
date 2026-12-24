import { useState } from 'react';
import { Cluster, Description, Stack, ToastRegion, ToastTrigger } from '@forma-ui/react';

export default function Example() {
  const [left, setLeft] = useState(14);
  return (
    <Stack>
      <Description>
        <span data-left>{left}</span> stories in the issue
      </Description>
      <Cluster>
        <ToastTrigger
          targetId="archive-notices"
          message="Story archived."
          action="Undo"
          duration={8000}
          variant="secondary"
          onClick={() => setLeft((count) => count - 1)}
          onAction={() => setLeft((count) => count + 1)}
        >
          Archive a story
        </ToastTrigger>
      </Cluster>
      <ToastRegion id="archive-notices" stack />
    </Stack>
  );
}
