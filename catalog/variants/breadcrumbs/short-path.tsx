import { Breadcrumbs, Icon } from 'formafui/react';

export default function Example() {
  return (
    <Breadcrumbs
      label="Desk location"
      items={[
        { label: <Icon name="house" label="Desk" />, href: '/examples/html/' },
        { label: 'Island guide' },
      ]}
      separator="chevron"
    />
  );
}
