import { Brand, Icon, Navbar } from '@forma-ui/react';

export default function Example() {
  return (
    <Navbar
      label="Editorial navigation"
      brand={
        <Brand href="/examples/html/" mark={<Icon name="layers" />}>
          Edition
        </Brand>
      }
    >
      <a href="/examples/html/" aria-current="page">
        Desk
      </a>
      <a href="/examples/html/?status=draft">Drafts</a>
      <a href="/examples/html/?status=published">Published</a>
    </Navbar>
  );
}
