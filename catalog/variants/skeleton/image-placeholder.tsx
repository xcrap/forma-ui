import { Skeleton, Stack } from '@forma-ui/react';

export default function Example() {
  return (
    <Stack role="status" aria-label="Loading image" style={{ width: '18rem', maxWidth: '100%' }}>
      <Skeleton shape="block" />
    </Stack>
  );
}
