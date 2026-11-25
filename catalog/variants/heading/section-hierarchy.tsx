import { Heading, Text } from '@forma-ui/react';

export default function Example() {
  return (
    <section>
      <Heading level={2} size="xl">
        Field guide
      </Heading>
      <Text size="sm" tone="muted">
        Practical notes for island reporting.
      </Text>
      <hr data-ui="separator" />
      <Heading level={3} size="sm">
        Before departure
      </Heading>
      <Text size="sm">Check the sailing and weather reports.</Text>
    </section>
  );
}
