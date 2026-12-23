import { Rating, Stack } from '@forma-ui/react';

export default function Example() {
  return (
    <Stack>
      <Rating legend="Caption" name="caption-rating" size="sm" defaultValue={3} />
      <Rating legend="Light" name="light-rating" defaultValue={4} />
      <Rating legend="Composition" name="composition-rating" size="lg" defaultValue={5} />
    </Stack>
  );
}
