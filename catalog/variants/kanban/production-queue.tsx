import { Badge, Kanban } from '@forma-ui/react';

export default function Example() {
  return (
    <Kanban
      label="Print production queue"
      lanes={[
        { id: 'prep', title: 'Prepress' },
        { id: 'press', title: 'At press' },
        { id: 'bind', title: 'Binding' },
      ]}
      defaultCards={[
        {
          id: 'cover',
          lane: 'prep',
          title: 'Linen cover',
          meta: <Badge variant="warning">Plate check</Badge>,
        },
        { id: 'plates', lane: 'press', title: 'Landscape plates', meta: '32 pages · Colour' },
        { id: 'credits', lane: 'bind', title: 'Contributor index', meta: '4 pages · Black' },
      ]}
    />
  );
}
