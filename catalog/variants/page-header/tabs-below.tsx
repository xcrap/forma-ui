import { Button, PageHeader, TabLinks } from 'formafui/react';

export default function Example() {
  return (
    <PageHeader
      size="lg"
      title="The June issue"
      description="Eight stories from the islands, at the printer on the 28th."
      actions={<Button>Share</Button>}
    >
      <TabLinks
        label="The June issue"
        appearance="underline"
        items={[
          { label: 'Stories', href: '/examples/html/', current: true },
          { label: 'Photographs', href: '/examples/html/?status=draft' },
          { label: 'Notes', href: '/examples/html/?status=published' },
        ]}
      />
    </PageHeader>
  );
}
