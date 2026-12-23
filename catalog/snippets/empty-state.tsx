import { Button, EmptyState, Icon } from '@forma-ui/react';

export default function Example() {
  return (
    <EmptyState
      title="Start the winter edition"
      description="Write the first story, or bring in drafts you already have."
      actions={
        <>
          <Button>
            <Icon name="plus" /> New story
          </Button>
          <Button variant="secondary">Import drafts</Button>
        </>
      }
    />
  );
}
