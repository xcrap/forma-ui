import { Breadcrumbs } from '@forma-ui/react';

export default function Example() {
  return (
    <Breadcrumbs
      label="Photograph location"
      maxItems={4}
      items={[
        { label: 'Archive', href: '/examples/html/?view=archive' },
        { label: '2026', href: '/examples/html/?view=2026' },
        { label: 'Autumn', href: '/examples/html/?view=autumn' },
        { label: 'Issue 12', href: '/examples/html/?view=issue' },
        { label: 'Flores', href: '/examples/html/?view=flores' },
        { label: 'Harbor at first light' },
      ]}
    />
  );
}
