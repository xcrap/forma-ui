import { useState } from 'react';
import { Banner, Button, Cluster } from '@forma-ui/react';

export default function Example() {
  const [dismissed, setDismissed] = useState(false);
  return (
    <div data-part="page-top">
      <Banner
        id="style-guide-notice"
        tone="info"
        label="Style guide"
        hidden={dismissed}
        action={<a href="/examples/html/">Read what changed</a>}
        dismissible
        dismissLabel="Dismiss the style guide notice"
        onDismiss={() => setDismissed(true)}
      >
        The house style for place names has a new section.
      </Banner>
      <Cluster>
        <Button size="sm" variant="secondary" onClick={() => setDismissed(false)}>
          Show the notice again
        </Button>
      </Cluster>
    </div>
  );
}
