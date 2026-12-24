import { Brand, Button, Icon, Navbar } from '@forma-ui/react';

export default function Example() {
  return (
    <Navbar
      label="Island Journal"
      appearance="frameless"
      breakpoint="md"
      current="underline"
      size="sm"
      menuLabel={<Icon name="menu" />}
      parts={{ trigger: { 'aria-label': 'Menu' } }}
      brand={
        <Brand href="/examples/html/" mark={<Icon name="layers" />}>
          Island Journal
        </Brand>
      }
      actions={
        <>
          <Button variant="ghost" size="sm" iconOnly aria-label="Search">
            <Icon name="search" />
          </Button>
          <Button size="sm">Subscribe</Button>
        </>
      }
    >
      <a href="/examples/html/" aria-current="page">
        Stories
      </a>
      <a href="/examples/html/?view=islands">Islands</a>
      <a href="/examples/html/?view=issues">Issues</a>
    </Navbar>
  );
}
