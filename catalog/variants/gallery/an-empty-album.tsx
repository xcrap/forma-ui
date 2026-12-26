import { Button, EmptyState, Gallery, Icon } from 'formafui/react';

export default function Example() {
  return (
    <Gallery
      label="Photographs from the ferry"
      items={[]}
      empty={
        <EmptyState
          icon={<Icon name="image" />}
          title="No photographs yet"
          description="The first ones you add will show here."
          actions={<Button>Add photographs</Button>}
        />
      }
    />
  );
}
