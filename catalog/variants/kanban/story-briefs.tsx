import { Badge, Kanban } from '@forma-ui/react';
export default function Example() {
  return (
    <Kanban
      label="Story assignments"
      lanes={[
        {
          id: 'assign',
          title: 'Assigned',
          footer: <a href="/examples/html/">View editorial desk →</a>,
        },
        { id: 'edit', title: 'In editing' },
      ]}
      defaultCards={[
        {
          id: 'story',
          title: 'A walking map of Flores',
          lane: 'assign',
          details: 'Commission a day-by-day route, two portraits and a locator map.',
          footer: <Badge variant="info">Travel</Badge>,
        },
        {
          id: 'studio',
          title: 'The last type cabinet',
          lane: 'edit',
          details: 'Check the printmaker’s caption and confirm the archive credit.',
          footer: <Badge>Culture</Badge>,
        },
      ]}
    />
  );
}
