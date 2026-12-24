import { useState } from 'react';
import { CommandPalette, Description, Icon, Stack } from '@forma-ui/react';

const people = ['Ana Freitas', 'Marta Rocha', 'João Costa', 'Rui Melo'];

export default function Example() {
  const [done, setDone] = useState('Nothing chosen yet.');
  return (
    <Stack>
      <CommandPalette
        inline
        label="Commands for this story"
        onSelect={(value) => setDone(people.includes(value) ? 'Assigned to ' + value + '.' : value)}
        items={[
          {
            value: 'Tide tables',
            label: 'Tide tables',
            group: 'Recent',
            icon: <Icon name="clock" />,
          },
          {
            value: 'Working the black sand',
            label: 'Working the black sand',
            group: 'Recent',
            icon: <Icon name="clock" />,
          },
          {
            value: 'assign',
            label: 'Assign to',
            group: 'Actions',
            icon: <Icon name="user" />,
            items: people.map((name) => ({ value: name, label: name })),
          },
          {
            value: 'Sent to print.',
            label: 'Send to print',
            description: 'Locks the text',
            group: 'Actions',
            icon: <Icon name="send" />,
          },
        ]}
      />
      <Description role="status">{done}</Description>
    </Stack>
  );
}
