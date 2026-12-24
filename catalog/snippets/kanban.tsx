import { Kanban } from '@forma-ui/react';

export default function Example() {
  return (
    <Kanban
      label="Editorial workflow"
      emptyText="No stories yet"
      lanes={[
        { id: 'draft', title: 'Draft' },
        { id: 'review', title: 'In review' },
        { id: 'ready', title: 'Ready' },
      ]}
      defaultCards={[
        { id: 'guide', title: 'Coastal field guide', lane: 'draft', meta: 'Travel' },
        { id: 'collection', title: 'Autumn collection', lane: 'review', meta: 'Photography' },
      ]}
    />
  );
}
