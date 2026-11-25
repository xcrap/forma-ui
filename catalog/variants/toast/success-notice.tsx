import { useId } from 'react';
import { Stack, ToastRegion, ToastTrigger } from '@forma-ui/react';

export default function Example() {
  const regionId = useId();
  return (
    <Stack>
      <ToastTrigger targetId={regionId} tone="success" message="Draft saved to this device.">
        Show notification
      </ToastTrigger>
      <ToastRegion id={regionId} />
    </Stack>
  );
}
