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
        <Icon size="sm" name="house" />
        Desk
      </a>
      <a href="/examples/html/?status=draft" aria-current="page">
        <Icon size="sm" name="file-text" />
        Drafts
      </a>
      <a href="/examples/html/?status=published">
        <Icon size="sm" name="archive" />
        Published
      </a>
    </Navbar>
  );
}
