import { Button, Cluster, Icon } from '@forma-ui/react';

export default function Example() {
  return (
    <Cluster role="group" aria-label="Story actions">
      <Button variant="secondary">
        <Icon name="download" />
        Download
      </Button>
      <Button variant="secondary" data-icon-only="" aria-label="Copy link">
        <Icon name="link" />
      </Button>
      <Button variant="ghost" data-icon-only="" aria-label="More actions">
        <Icon name="ellipsis" />
      </Button>
    </Cluster>
  );
}
