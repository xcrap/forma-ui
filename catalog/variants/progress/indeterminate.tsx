import { useId } from 'react';
import { Progress, Stack, Description } from '@forma-ui/react';

export default function Example() {
  const id = useId();
  return (
    <Stack>
      <label htmlFor={id}>Preparing the preview</label>
      <Progress id={id} />
      <Description>The total size is still being calculated.</Description>
    </Stack>
  );
}
