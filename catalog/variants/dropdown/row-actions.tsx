import { useState } from 'react';
import { Dropdown, Icon, Table, TableScroll, type ActionItem } from '@forma-ui/react';

const desk = [
  { id: 'black-sand', title: 'Working the black sand', status: 'Published' },
  { id: 'tide-tables', title: 'Tide tables', status: 'In review' },
  { id: 'walking-map', title: 'A walking map', status: 'Draft' },
];

export default function Example() {
  const [stories, setStories] = useState(desk);

  function act(id: string, action: string) {
    if (action === 'remove') setStories(stories.filter((story) => story.id !== id));
    else if (action !== 'open')
      setStories(stories.map((story) => (story.id === id ? { ...story, status: action } : story)));
  }

  return (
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
            <tr key={id}>
              <th scope="row">{title}</th>
              <td>{status}</td>
              <td>
                <Dropdown
                  id={id}
                  label={<Icon name="ellipsis" />}
                  triggerProps={{
                    'aria-label': 'Actions for ' + title,
                    'data-indicator': 'none',
                    iconOnly: true,
                    size: 'sm',
                    variant: 'ghost',
                  }}
                  items={actionsFor(status)}
                  onSelect={(action) => act(id, action)}
                />
              </td>
            </tr>
          ))}
        </tbody>
      </Table>
    </TableScroll>
  );
}

function actionsFor(status: string): ActionItem[] {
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
