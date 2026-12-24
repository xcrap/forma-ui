import { Breadcrumbs } from '@forma-ui/react';

export default function Example() {
  return (
    <Breadcrumbs
      label="Story location"
      truncate
      items={[
        { label: 'Desk', href: '/examples/html/' },
        { label: 'Walking guides to the western islands', href: '/examples/html/?view=guides' },
        { label: 'Four days along the west coast of Flores, from Santa Cruz to Fajã Grande' },
      ]}
    />
  );
}
