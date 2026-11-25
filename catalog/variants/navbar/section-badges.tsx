import { Navbar, Badge, Icon } from '@forma-ui/react';

export default function Example() {
  return (
    <Navbar label="Publishing sections" menuLabel="Sections">
      <a href="/examples/html/" aria-current="page">
        <Icon name="grid" />
        Overview
      </a>
      <a href="/examples/html/?status=draft">
        <Icon name="pencil" />
        Drafts
      </a>
      <a href="/examples/html/?status=published">
        Release <Badge variant="success">Live</Badge>
      </a>
    </Navbar>
  );
}
