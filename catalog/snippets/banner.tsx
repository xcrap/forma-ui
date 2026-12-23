import { Banner, Brand, Button, Cluster, Icon } from '@forma-ui/react';

export default function Example() {
  return (
    <div data-part="page-top">
      <Banner
        label="New issue"
        icon={<Icon name="megaphone" />}
        heading="Issue 12 is out."
        action={<a href="/examples/html/?status=published">Read the issue</a>}
        dismissible
        dismissLabel="Dismiss the new issue notice"
      >
        Fourteen stories from Pico, Faial and Flores.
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
