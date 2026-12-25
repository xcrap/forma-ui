import { Breadcrumbs } from 'formafui/react';

export default function Example() {
  return (
    <Breadcrumbs
      label="Archive story location"
      items={[
        { label: 'Desk', href: '/examples/html/' },
        { label: 'Published', href: '/examples/html/?status=published' },
        { label: 'Island guide' },
      ]}
      separator="slash"
    />
  );
}
