import { Avatar, Badge, Cluster, Icon } from '@forma-ui/react';

export default function Example() {
  return (
    <Cluster>
      <Avatar
        name="Ana Freitas"
        aria-label="Ana Freitas, 3 new messages"
        badge={<Badge count={3} tone="danger" appearance="solid" placement="corner" />}
      />
      <Avatar
        name="Marta Rocha"
        presence="online"
        aria-label="Marta Rocha, online, 12 new messages"
        badge={<Badge count={12} tone="danger" appearance="solid" placement="corner" />}
      />
      <Avatar
        name="João Costa"
        aria-label="João Costa, new story"
        badge={<Badge dot tone="info" placement="corner" />}
      />
      <Avatar
        src="/examples/html/art/violet.webp"
        shape="rounded"
        aria-label="Letterpress studio, verified"
        badge={
          <Badge tone="success" appearance="solid" placement="corner">
            <Icon name="check" />
          </Badge>
        }
      />
    </Cluster>
  );
}
