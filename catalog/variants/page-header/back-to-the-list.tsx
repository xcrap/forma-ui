import { Button, Icon, Link, PageHeader } from 'formafui/react';

export default function Example() {
  return (
    <PageHeader
      size="sm"
      divider
      above={
        <Link tone="muted" underline="hover" href="/examples/html/">
          <Icon name="arrow-left" />
          All customers
        </Link>
      }
      title="Marta Rocha"
      description="Customer since the spring market of 2024"
      actions={
        <Button variant="secondary" size="sm">
          Edit
        </Button>
      }
    />
  );
}
