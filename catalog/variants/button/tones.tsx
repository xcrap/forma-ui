import { Button, Cluster, Icon, Stack } from '@forma-ui/react';

export default function Example() {
  return (
    <Stack>
      <Cluster role="group" aria-label="Review the story">
        <Button tone="success">
          <Icon name="check" />
          Approve
        </Button>
        <Button appearance="soft" tone="warning">
          Ask for changes
        </Button>
        <Button appearance="outline" tone="danger">
          Reject
        </Button>
      </Cluster>
      <Cluster role="group" aria-label="Notes on the story">
        <Button appearance="soft">Add a note</Button>
        <Button appearance="soft" tone="info">
          Read the brief
        </Button>
        <Button appearance="frameless" tone="danger">
          Delete all notes
        </Button>
      </Cluster>
    </Stack>
  );
}
