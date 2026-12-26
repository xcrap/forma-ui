import { Badge, Breadcrumbs, Button, PageHeader } from 'formafui/react';

export default function Example() {
  return (
    <PageHeader
      above={
        <Breadcrumbs
          label="Story location"
          items={[
            { label: 'Desk', href: '/examples/html/' },
            { label: 'Drafts', href: '/examples/html/?status=draft' },
            { label: 'Black sand' },
          ]}
        />
      }
      title="Working the black sand on the north side of Pico"
      beside={
        <Badge tone="warning" dot>
          In review
        </Badge>
      }
      description="Ana Freitas, 2,140 words, due on Thursday"
      actions={
        <>
          <Button variant="secondary">Preview</Button>
          <Button>Send to print</Button>
        </>
      }
    />
  );
}
