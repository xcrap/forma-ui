import { Brand, Icon, Navbar } from '@forma-ui/react';

export default function Example() {
  return (
    <Navbar
      label="Edition tools"
      brand={
        <Brand href="/examples/html/" mark={<Icon name="layers" />}>
          Edition
        </Brand>
      }
    >
      <a href="/examples/html/">
        <Icon name="house" />
        Desk
      </a>
      <a href="/examples/html/?status=draft" aria-current="page">
        <Icon name="file-text" />
        Drafts
      </a>
      <a href="/examples/html/?status=published">
        <Icon name="archive" />
        Published
      </a>
    </Navbar>
  );
}
