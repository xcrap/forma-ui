import { Button, EmptyState } from '@forma-ui/react';

export default function Example() {
  return (
    <EmptyState
      kind="no-results"
      title="No stories match “lighthose”"
      description="Check the spelling, or look in every edition instead of this one."
      actions={<Button variant="secondary">Search every edition</Button>}
    />
  );
}
