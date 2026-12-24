import { Badge, Button, Icon } from '@forma-ui/react';

export default function Example() {
  return (
    <Button variant="secondary" iconOnly aria-label="Notes, 12 unread">
      <Icon name="bell" />
      <Badge count={12} placement="corner" tone="danger" appearance="solid" aria-hidden="true" />
    </Button>
  );
}
