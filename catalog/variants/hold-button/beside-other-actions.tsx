import { useState } from 'react';
import { Button, Cluster, HoldButton, Icon, Stack, Text } from 'formafui/react';

export default function Example() {
  const [state, setState] = useState('Only the last one asks for more than a press.');
  return (
    <Stack style={{ inlineSize: '18rem', maxInlineSize: '100%' }}>
      <Cluster tips role="toolbar" aria-label="Draft">
        <Button
          variant="ghost"
          iconOnly
          aria-label="Rename"
          onClick={() => setState('Give the draft another name.')}
        >
          <Icon name="pencil" />
        </Button>
        <Button
          variant="ghost"
          iconOnly
          aria-label="Archive"
          onClick={() => setState('The draft is archived.')}
        >
          <Icon name="archive" />
        </Button>
        <HoldButton
          tone="danger"
          iconOnly
          doneTick
          doneLabel="Discarded"
          aria-label="Hold to discard"
          onClick={() => setState('The draft is gone.')}
        >
          <Icon name="trash-2" />
        </HoldButton>
      </Cluster>
      <Text size="sm" tone="muted">
        {state}
      </Text>
    </Stack>
  );
}
