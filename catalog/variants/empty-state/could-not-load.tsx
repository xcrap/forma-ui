import { Button, EmptyState, Icon } from '@forma-ui/react';

export default function Example() {
  return (
    <EmptyState
      kind="error"
      title="The proofs did not load"
      description="The archive is not answering. Your own files are not affected."
      actions={
        <Button variant="secondary">
          <Icon name="refresh-cw" /> Try again
        </Button>
      }
    />
  );
}
