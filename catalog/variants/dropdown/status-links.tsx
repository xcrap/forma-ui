import { Dropdown } from '@forma-ui/react';

export default function Example() {
  return (
    <Dropdown label="Issue menu" triggerProps={{ variant: 'ghost' }}>
      <>
        <a href="/examples/html/?status=draft">Draft issues</a>
        <a href="/examples/html/?status=published">Published issues</a>
      </>
    </Dropdown>
  );
}
