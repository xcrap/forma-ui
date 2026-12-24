import {
  Brand,
  CommandPalette,
  Heading,
  Icon,
  Kbd,
  Sidebar,
  SidebarTrigger,
  Text,
  type SidebarGroup,
} from '@forma-ui/react';

const desk = '/examples/html/';
const groups: SidebarGroup[] = [
  {
    items: [
      { label: 'Inbox', href: desk + '?view=inbox', icon: <Icon name="inbox" />, count: 12 },
      { label: 'Stories', href: desk, icon: <Icon name="file-text" /> },
      { label: 'Photographs', href: desk + '?view=photos', icon: <Icon name="image" /> },
      { label: 'Calendar', href: desk + '?view=calendar', icon: <Icon name="calendar" /> },
    ],
  },
];
const endGroups: SidebarGroup[] = [
  {
    items: [
      { label: 'Settings', href: desk + '?view=settings', icon: <Icon name="settings" /> },
      { label: 'Help', href: desk + '?view=help', icon: <Icon name="info" /> },
    ],
  },
];
const pages = [...groups, ...endGroups]
  .flatMap(({ items }) => items)
  .flatMap(({ items, ...page }) =>
    'href' in page ? [{ value: page.href, label: page.label, href: page.href }] : [],
  );

export default function Example() {
  return (
    <Sidebar
      id="desk-shell"
      label="Desk"
      current={desk}
      header={
        <>
          <Brand href={desk} mark={<Icon name="layers" />}>
            Edition
          </Brand>
          <SidebarTrigger />
        </>
      }
      search={
        <CommandPalette
          label="Go to"
          shortcut="k"
          items={pages}
          trigger={
            <>
              <Icon name="search" />
              <span data-part="label">Search</span>
              <Kbd size="sm" appearance="ghost" aria-hidden="true">
                ⌘K
              </Kbd>
            </>
          }
        />
      }
      groups={groups}
      endGroups={endGroups}
      bar={<strong>Stories</strong>}
      barVisibility="narrow"
    >
      <Heading level={3} size="sm">
        Working the black sand
      </Heading>
      <Text size="sm" tone="muted">
        The list scrolls when it is long. Settings and help stay in view below it.
      </Text>
    </Sidebar>
  );
}
