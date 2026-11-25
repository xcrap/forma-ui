import { useId } from 'react';
import { Stack, ToastRegion, ToastTrigger } from '@forma-ui/react';

export default function Example() {
  const regionId = useId();
  return (
    <Stack>
      <ToastTrigger targetId={regionId} tone="neutral" message="Cover image uploaded.">
        Show notification
      </ToastTrigger>
      <ToastRegion id={regionId} />
    </Stack>
  );
}
