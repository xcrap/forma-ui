import { Heading, Icon, Sidebar, Text, type SidebarGroup } from '@forma-ui/react';

const desk = '/examples/html/';
const groups: SidebarGroup[] = [
  {
    label: 'Issue 12',
    items: [
      { label: 'Stories', href: desk, icon: <Icon name="file-text" />, count: 8 },
      { label: 'Photographs', href: desk + '?view=photos', icon: <Icon name="image" />, count: 64 },
      {
        label: 'Review',
        icon: <Icon name="eye" />,
        items: [
          { label: 'Fact check', href: desk + '?review=facts' },
          { label: 'Copy edit', href: desk + '?review=copy' },
        ],
      },
      { label: 'Settings', href: desk + '?view=settings', icon: <Icon name="settings" /> },
    ],
  },
];

export default function Example() {
  return (
    <Sidebar
      id="issue-shell"
      label="Issue 12"
      appearance="solid"
      size="sm"
      remember="issue-shell"
      current={desk + '?review=facts'}
      groups={groups}
      bar={<strong>Fact check</strong>}
    >
      <Heading level={3} size="sm">
        Tide tables from the harbor
      </Heading>
      <Text size="sm" tone="muted">
        Fold the sidebar or a section, then reload the page. It comes back as you left it.
      </Text>
    </Sidebar>
  );
}
