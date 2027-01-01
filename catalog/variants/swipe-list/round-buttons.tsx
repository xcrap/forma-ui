import { useState } from 'react';
import { Icon, Item, SwipeAction, SwipeList, SwipeListItem, Text } from 'formafui/react';

const folder = [
  { name: 'Harbor at six.jpg', icon: 'image', size: '4.2 MB' },
  { name: 'Floor plan.pdf', icon: 'file-text', size: '860 KB' },
  { name: 'Interview with Marta.mp3', icon: 'volume-2', size: '31 MB' },
] as const;

export default function Example() {
  const [files, setFiles] = useState<readonly (typeof folder)[number][]>(folder);
  const [starred, setStarred] = useState(['Harbor at six.jpg']);
  const [status, setStatus] = useState('');

  function act(value: string, name: string) {
    if (value === 'star')
      setStarred((all) =>
        all.includes(name) ? all.filter((one) => one !== name) : [...all, name],
      );
    if (value === 'download') setStatus(name + ' is on its way.');
    if (value === 'delete') {
      setFiles((all) => all.filter((one) => one.name !== name));
      setStatus(name + ' is in the trash.');
    }
  }

  return (
    <div data-fui="stack" style={{ inlineSize: '30rem', maxInlineSize: '100%' }}>
      <SwipeList shape="round" aria-label="Files">
        {files.map(({ name, icon, size }) => (
          <SwipeListItem key={name} onAction={(value) => act(value, name)}>
            <Item
              leading={<Icon name={icon} />}
              description={size}
              trailing={starred.includes(name) && <Icon name="star" label="Starred" />}
              actions={
                <>
                  <SwipeAction
                    side="start"
                    value="star"
                    label="Star"
                    icon={<Icon name="star" />}
                    tone="warning"
                  />
                  <SwipeAction value="download" label="Download" icon={<Icon name="download" />} />
                  <SwipeAction
                    value="delete"
                    label="Delete"
                    icon={<Icon name="trash-2" />}
                    tone="danger"
                    leaves
                  />
                </>
              }
            >
              {name}
            </Item>
          </SwipeListItem>
        ))}
      </SwipeList>
      <Text as="p" size="sm" tone="muted" role="status">
        {status}
      </Text>
    </div>
  );
}
