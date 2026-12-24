import { useState } from 'react';
import { Button, ContextMenu, Icon, Table, TableScroll, type ActionItem } from '@forma-ui/react';

const queue = [
  { id: 'black-sand', title: 'Working the black sand', status: 'Published' },
  { id: 'tide-tables', title: 'Tide tables', status: 'In review' },
  { id: 'walking-map', title: 'A walking map', status: 'Draft' },
];

export default function Example() {
  const [stories, setStories] = useState(queue);
  const [asked, setAsked] = useState<string>();

  function act(action: string, id?: string) {
    if (action === 'remove') setStories(stories.filter((story) => story.id !== id));
    else if (action !== 'open')
      setStories(stories.map((story) => (story.id === id ? { ...story, status: action } : story)));
  }

  return (
    <ContextMenu
      id="queue"
      label="Story"
      valuesOnly
      items={actionsFor(stories.find((story) => story.id === asked)?.status)}
      onOpenChange={(open, { context }) => open && setAsked(context)}
      onSelect={(action, { context }) => act(action, context)}
    >
      <TableScroll>
        <Table>
          <caption>Editorial queue</caption>
          <thead>
            <tr>
              <th scope="col">Story</th>
              <th scope="col">Status</th>
              <th scope="col">Actions</th>
            </tr>
          </thead>
          <tbody>
            {stories.map(({ id, title, status }) => (
              <tr key={id} data-context-value={id}>
                <th scope="row">{title}</th>
                <td>{status}</td>
                <td>
                  <Button
                    data-context-trigger=""
                    aria-label={'Actions for ' + title}
                    aria-haspopup="menu"
                    aria-expanded={false}
                    aria-controls="queue-menu"
                    iconOnly
                    size="sm"
                    variant="ghost"
                  >
                    <Icon name="ellipsis" />
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </Table>
      </TableScroll>
    </ContextMenu>
  );
}

function actionsFor(status?: string): ActionItem[] {
  return [
    {
      value: 'open',
      label: 'Open the editor',
      href: '/components/editor/',
      icon: <Icon name="pencil" />,
    },
    ...['Draft', 'In review', 'Published'].map((value) => ({
      value,
      label: value,
      group: 'Status',
      kind: 'radio' as const,
      checked: value === status,
      separator: value === 'Draft',
    })),
    {
      value: 'remove',
      label: 'Remove from queue',
      icon: <Icon name="trash-2" />,
      tone: 'danger',
      separator: true,
    },
  ];
}
