import { Callout, Icon } from '@forma-ui/react';

export default function Example() {
  return (
    <Callout tone="warning" icon={<Icon name="clock" />} heading="Review window closes today">
      Two drafts still need a second read. <a href="/examples/html/?status=draft">Open drafts</a>
    </Callout>
  );
}
