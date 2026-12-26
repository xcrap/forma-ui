import { Badge, Dropdown, Gallery, Icon } from 'formafui/react';

const stories = [
  {
    value: 'black-sand',
    title: 'Working the black sand',
    description: 'Marta Rocha · 6 min',
    picture: 'sunset',
    status: 'Live',
    tone: 'success',
  },
  {
    value: 'tide-tables',
    title: 'Tide tables from the harbor',
    description: 'Rui Melo · 4 min',
    picture: 'dawn',
    status: 'In review',
    tone: 'warning',
  },
  {
    value: 'walking-map',
    title: 'A walking map of Flores',
    description: 'Leonor Melo · 9 min',
    picture: 'dusk',
    status: 'Draft',
    tone: 'neutral',
  },
] as const;

export default function Example() {
  return (
    <Gallery
      label="Stories of issue 12"
      appearance="framed"
      columns={3}
      items={stories.map(({ value, title, description, picture, status, tone }) => ({
        value,
        title,
        description,
        href: '/examples/html/',
        src: '/examples/html/art/' + picture + '.webp',
        width: 1120,
        height: 747,
        status: (
          <Badge dot variant={tone}>
            {status}
          </Badge>
        ),
        actions: (
          <Dropdown
            id={value}
            align="end"
            label={<Icon name="ellipsis" />}
            triggerProps={{
              'aria-label': 'Actions for ' + title,
              'data-indicator': 'none',
              iconOnly: true,
              size: 'sm',
            }}
            items={[
              { value: 'edit', label: 'Edit', icon: <Icon name="pencil" /> },
              { value: 'copy', label: 'Duplicate', icon: <Icon name="copy" /> },
              {
                value: 'remove',
                label: 'Remove',
                icon: <Icon name="trash-2" />,
                tone: 'danger',
                separator: true,
              },
            ]}
          />
        ),
      }))}
    />
  );
}
