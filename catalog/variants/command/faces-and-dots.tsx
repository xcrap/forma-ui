import { Avatar, Badge, CommandPalette, Icon, Progress } from '@forma-ui/react';

const people = ['Ana Freitas', 'Marta Rocha', 'João Costa'];
const labels = [
  { name: 'Photography', tone: 'info' },
  { name: 'Interview', tone: 'success' },
  { name: 'Needs a map', tone: 'warning' },
] as const;
const stories = [
  { title: 'Working the black sand', written: 75 },
  { title: 'Tide tables', written: 30 },
];

export default function Example() {
  return (
    <CommandPalette
      inline
      label="Commands for the desk"
      items={[
        {
          value: 'assign',
          label: 'Assign to',
          group: 'Actions',
          icon: <Icon name="user" />,
          shortcut: 'A',
          items: people.map((name) => ({
            value: name,
            label: name,
            icon: <Avatar name={name} aria-hidden="true" />,
          })),
        },
        {
          value: 'label',
          label: 'Add a label',
          group: 'Actions',
          icon: <Icon name="tag" />,
          shortcut: 'L',
          items: labels.map(({ name, tone }) => ({
            value: name,
            label: name,
            icon: <Badge dot tone={tone} />,
          })),
        },
        ...stories.map(({ title, written }) => ({
          value: title,
          label: title,
          group: 'Stories',
          icon: <Progress layout="ring" size="sm" value={written} aria-label="Written" />,
          trailing: written + '%',
        })),
      ]}
    />
  );
}
