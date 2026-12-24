import { useState } from 'react';
import { Icon, Tabs, Text } from '@forma-ui/react';

const stories = [
  { value: 'tides', label: 'Tide tables', text: 'High water in Horta is at 6:12 on Monday.' },
  { value: 'levada', label: 'The long levada', text: 'Nine kilometers along the water channel.' },
  {
    value: 'vineyard',
    label: 'A vineyard on lava',
    text: 'The walls keep the salt off the vines.',
  },
];

export default function Example() {
  const [open, setOpen] = useState(stories);
  return (
    <Tabs
      id="open-stories"
      label="Open stories"
      appearance="underline"
      onClose={(value) => setOpen(open.filter((story) => story.value !== value))}
      items={open.map(({ value, label, text }) => ({
        value,
        label,
        icon: <Icon name="file-text" />,
        closable: value !== 'tides',
        content: <Text>{text}</Text>,
      }))}
    />
  );
}
