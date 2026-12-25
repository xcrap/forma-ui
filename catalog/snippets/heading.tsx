import { Heading, Text } from 'formafui/react';

export default function Example() {
  return (
    <section>
      <Heading level={2} size="lg">
        Production notes
      </Heading>
      <Text size="sm" tone="muted">
        The editorial handoff for this week’s edition.
      </Text>
    </section>
  );
}
