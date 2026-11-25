import { Callout, Icon } from '@forma-ui/react';

export default function Example() {
  return (
    <Callout tone="warning" heading="Review due" icon={<Icon name="clock" />}>
      {'The next review closes at noon.'}
      <>
        {' '}
        <a href="/examples/html/">Open the desk</a>
      </>
    </Callout>
  );
}
