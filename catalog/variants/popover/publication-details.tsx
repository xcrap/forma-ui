import { Badge, Popover, Stack } from '@forma-ui/react';

export default function Example() {
  return (
    <Popover trigger="Edition details" label="Field notes edition">
      <Stack>
        <div>
          <Badge variant="success">Published</Badge>
        </div>
        <strong>Field notes · Issue 12</strong>
        <dl data-part="facts">
          <dt>Format</dt>
          <dd>Print and digital</dd>
          <dt>Desk</dt>
          <dd>Photography</dd>
        </dl>
        <a href="/examples/html/">Open editorial desk →</a>
      </Stack>
    </Popover>
  );
}
