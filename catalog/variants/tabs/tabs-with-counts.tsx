import { Tabs, Text } from '@forma-ui/react';

export default function Example() {
  return (
    <Tabs
      id="review-queue"
      label="Review queue"
      fullWidth
      items={[
        {
          value: 'waiting',
          label: 'Waiting',
          count: 12,
          content: <Text>Rui Melo has the oldest one, from Friday.</Text>,
        },
        {
          value: 'review',
          label: 'In review',
          count: 3,
          content: <Text>All three are due before the ferry leaves on Thursday.</Text>,
        },
        {
          value: 'done',
          label: 'Done',
          count: 128,
          content: <Text>The last one was the walking map of Flores.</Text>,
        },
      ]}
    />
  );
}
