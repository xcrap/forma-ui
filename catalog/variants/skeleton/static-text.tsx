import { Skeleton, Stack } from '@forma-ui/react';

export default function Example() {
  return (
    <Stack role="status" aria-label="Loading text" style={{ width: 'min(18rem, 100%)' }}>
      <>
        <Skeleton data-animation="static" />
        <Skeleton data-animation="static" />
      </>
    </Stack>
  );
}
