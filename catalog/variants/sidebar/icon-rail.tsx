import { Badge, Brand, Icon, Item, Sidebar } from '@forma-ui/react';

const production = '/examples/html/?production=';

export default function Example() {
  return (
    <Sidebar
      id="production"
      defaultCollapsed
      label="Production"
      current={production + 'proofs'}
      header={
        <Brand href="/examples/html/?production=home" mark={<Icon name="layers" />}>
          Production
        </Brand>
      }
      groups={[
        {
          items: [
            { label: 'Schedule', href: production + 'schedule', icon: <Icon name="calendar" /> },
            {
              label: 'Proofs',
              href: production + 'proofs',
              icon: <Icon name="file-text" />,
              count: 6,
            },
            {
              label: 'Messages',
              href: production + 'messages',
              icon: <Icon name="message-square" />,
              badge: <Badge variant="info">2 new</Badge>,
            },
            {
              label: 'Printers',
              icon: <Icon name="users" />,
              items: [
                { label: 'Horta', href: production + 'horta' },
                { label: 'Ponta Delgada', href: production + 'ponta-delgada' },
              ],
            },
          ],
        },
        {
          label: 'Issue',
          items: [
            { label: 'Costs', href: production + 'costs', icon: <Icon name="credit-card" /> },
            { label: 'Settings', href: production + 'settings', icon: <Icon name="settings" /> },
          ],
        },
      ]}
      bar={<strong>Proofs</strong>}
    >
      <div data-fui="stack">
        <Item
          href="/examples/html/?proof=cover"
          leading={<Icon name="image" />}
          description="Second proof, waiting for color approval"
          trailing={<Icon name="chevron-right" />}
        >
          Cover
        </Item>
        <Item
          href="/examples/html/?proof=tides"
          leading={<Icon name="file-text" />}
          description="Pages 12 to 19, returned with two notes"
          trailing={<Icon name="chevron-right" />}
        >
          Tide tables from the harbor
        </Item>
        <Item
          href="/examples/html/?proof=map"
          leading={<Icon name="globe" />}
          description="Fold-out, sent to Horta this morning"
          trailing={<Icon name="chevron-right" />}
        >
          A walking map of Flores
        </Item>
      </div>
    </Sidebar>
  );
}
