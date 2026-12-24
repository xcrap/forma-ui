import { Brand, Button, Icon, Navbar } from '@forma-ui/react';

export default function Example() {
  return (
    <Navbar
      label="Island Journal"
      appearance="frameless"
      breakpoint="md"
      current="underline"
      brand={
        <Brand href="/examples/html/" mark={<Icon name="layers" />}>
          Island Journal
        </Brand>
      }
      actions={
        <>
          <Button variant="ghost" iconOnly aria-label="Search">
            <Icon name="search" />
          </Button>
          <Button>Subscribe</Button>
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
