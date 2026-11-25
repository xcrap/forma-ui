import { Kanban } from '@forma-ui/react';
export default function Example() {
  return (
    <Kanban
      label="Ranked story pitches"
      reorderable
      lanes={[
        { id: 'pitch', title: 'Story pitches', description: 'Highest priority first' },
        { id: 'commission', title: 'Commissioned', description: 'Ready for assignment' },
      ]}
      defaultCards={[
        { id: 'print', title: 'The print workshop', lane: 'pitch', meta: 'Culture' },
        { id: 'maps', title: 'Mapping the lava coast', lane: 'pitch', meta: 'Field notes' },
        { id: 'loom', title: 'Handloom studio', lane: 'commission' },
      ]}
    />
  );
}
