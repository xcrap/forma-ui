import { Icon, TabLinks } from '@forma-ui/react';

export default function Example() {
  return (
    <TabLinks
      label="Issue 12"
      appearance="pills"
      items={[
        {
          label: 'Stories',
          href: '/examples/html/',
          icon: <Icon name="file-text" />,
          count: 8,
          current: true,
        },
        { label: 'Drafts', href: '/examples/html/?status=draft', icon: <Icon name="pencil" /> },
        {
          label: 'Published',
          href: '/examples/html/?status=published',
          icon: <Icon name="globe" />,
        },
      ]}
    />
  );
}
