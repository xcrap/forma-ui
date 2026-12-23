import { Banner, Brand, Button, Cluster, Icon } from '@forma-ui/react';

export default function Example() {
  return (
    <div data-part="page-top">
      <Banner
        appearance="solid"
        label="Open call"
        action={<a href="/examples/html/">See the brief</a>}
        dismissible
        dismissLabel="Dismiss the open call"
      >
        We are looking for photographers on São Jorge this winter.
      </Banner>
      <Cluster align="between">
        <Brand href="/examples/html/" mark={<Icon name="layers" />}>
          Edition
        </Brand>
        <Button size="sm" variant="secondary">
          New story
        </Button>
      </Cluster>
    </div>
  );
}
