import { Button, PageHeader } from 'formafui/react';

export default function Example() {
  return (
    <PageHeader
      title="Stories"
      count={48}
      description="Everything for the June issue, from first draft to print."
      actions={
        <>
          <Button variant="secondary">Import</Button>
          <Button>New story</Button>
        </>
      }
    />
  );
}
