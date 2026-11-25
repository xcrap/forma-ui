import { Breadcrumbs, Icon } from '@forma-ui/react';

export default function Example() {
  return (
    <Breadcrumbs
      label="Editorial desk location"
      items={[
        { label: <Icon name="house" label="Editorial desk" />, href: '/examples/html/' },
        { label: 'Media library' },
      ]}
    />
  );
}
