import { Avatar, Cluster, Popover, Stack, Description } from '@forma-ui/react';
export default function Example() {
  return (
    <Popover trigger="Photography desk" label="Photography desk profile" hover position="top">
      <Stack>
        <Cluster>
          <Avatar>PD</Avatar>
          <strong>Photography desk</strong>
        </Cluster>
        <Description>Coordinates field assignments and archive permissions.</Description>
        <a href="/examples/html/">View desk assignments →</a>
      </Stack>
    </Popover>
  );
}
