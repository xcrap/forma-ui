import {
  Avatar,
  Badge,
  Button,
  Dropdown,
  Icon,
  Profile,
  Sidebar,
  Table,
  type SidebarGroup,
} from '@forma-ui/react';

const desk = '/examples/html/';
const groups: SidebarGroup[] = [
  {
    items: [
      {
        label: 'Inbox',
        href: desk + '?view=inbox',
        icon: <Icon name="inbox" />,
        badge: <Badge variant="info">3 new</Badge>,
      },
      { label: 'Calendar', href: desk + '?view=calendar', icon: <Icon name="calendar" /> },
    ],
  },
  {
    label: 'Desk',
    items: [
      { label: 'Stories', href: desk, icon: <Icon name="file-text" />, count: 128 },
      {
        label: 'In review',
        icon: <Icon name="eye" />,
        defaultOpen: true,
        items: [
          { label: 'Fact check', href: desk + '?review=facts', count: 4 },
          { label: 'Copy edit', href: desk + '?review=copy', count: 7 },
          { label: 'Photo credits', href: desk + '?review=credits' },
        ],
      },
      { label: 'Published', href: desk + '?status=published', icon: <Icon name="globe" /> },
    ],
  },
  {
    label: 'Library',
    items: [
      { label: 'Photographs', href: desk + '?library=photos', icon: <Icon name="image" /> },
      { label: 'Contributors', href: desk + '?library=people', icon: <Icon name="users" /> },
    ],
  },
];

export default function Example() {
  return (
    <Sidebar
      id="desk"
      label="Editorial desk"
      groups={groups}
      current={desk}
      header={
        <Dropdown
          id="desk-workspace"
          triggerProps={{ variant: 'ghost' }}
          label={
            <>
              <Profile
                name="Island Journal"
                detail="Azores edition"
                avatar={
                  <Avatar shape="rounded">
                    <Icon name="layers" />
                  </Avatar>
                }
              />
              <Icon name="chevrons-up-down" />
            </>
          }
        >
          <a href="/examples/html/?edition=azores" aria-current="true">
            Azores edition
            <Icon name="check" style={{ marginInlineStart: 'auto' }} />
          </a>
          <a href="/examples/html/?edition=madeira">Madeira edition</a>
        </Dropdown>
      }
      footer={
        <Dropdown
          id="desk-account"
          triggerProps={{ variant: 'ghost' }}
          label={
            <>
              <Profile name="Leonor Melo" detail="Photo editor" avatar={<Avatar>LM</Avatar>} />
              <Icon name="chevrons-up-down" />
            </>
          }
        >
          <a href="/examples/html/?view=profile">Profile</a>
          <a href="/examples/html/?view=settings">Settings</a>
        </Dropdown>
      }
      bar={
        <>
          <strong>Stories</strong>
          <Button size="sm" style={{ marginInlineStart: 'auto' }}>
            New story
          </Button>
        </>
      }
    >
      <div data-fui="table-scroll">
        <Table>
          <thead>
            <tr>
              <th scope="col">Story</th>
              <th scope="col">Status</th>
              <th scope="col">Due</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <th scope="row">Working the black sand</th>
              <td>
                <Badge dot variant="success">
                  Live
                </Badge>
              </td>
              <td>Today</td>
            </tr>
            <tr>
              <th scope="row">Tide tables from the harbor</th>
              <td>
                <Badge dot variant="warning">
                  Review
                </Badge>
              </td>
              <td>Friday</td>
            </tr>
            <tr>
              <th scope="row">A walking map of Flores</th>
              <td>
                <Badge dot>Draft</Badge>
              </td>
              <td style={{ whiteSpace: 'nowrap' }}>May 12</td>
            </tr>
          </tbody>
        </Table>
      </div>
    </Sidebar>
  );
}
