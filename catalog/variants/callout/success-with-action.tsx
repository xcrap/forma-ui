import { Callout, Icon } from '@forma-ui/react';

export default function Example() {
  return (
    <Callout
      tone="success"
      heading="This issue is ready for readers"
      icon={<Icon name="circle-check" />}
    >
      <a href="/examples/html/?status=published">Browse published stories</a>
    </Callout>
  );
}
