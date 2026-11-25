import { Badge, Icon } from '@forma-ui/react';

export default function Example() {
  return (
    <Badge variant="success" data-appearance="solid" data-size="md">
      <Icon name="check" size="sm" />
      Published
    </Badge>
  );
}
