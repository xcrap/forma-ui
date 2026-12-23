import { useState, type MouseEvent } from 'react';
import { Button, ButtonGroup, Dropdown, Icon, Stack, Text } from '@forma-ui/react';

export default function Example() {
  const [result, setResult] = useState('Not published yet.');
  const report = (event: MouseEvent<HTMLButtonElement>) =>
    setResult(event.currentTarget.dataset.result!);
  return (
    <Stack>
      <ButtonGroup label="Publish story">
        <Button data-result="Published to every edition." onClick={report}>
          Publish
        </Button>
        <Dropdown
          label={<Icon name="chevron-down" />}
          triggerProps={{ iconOnly: true, 'aria-label': 'More ways to publish' }}
        >
          <button type="button" data-result="Scheduled for tomorrow at 08:00." onClick={report}>
            <Icon name="clock" />
            Schedule for tomorrow
          </button>
          <button type="button" data-result="Published to subscribers." onClick={report}>
            <Icon name="lock" />
            Publish to subscribers
          </button>
          <hr />
          <button type="button" data-result="Saved as a draft." onClick={report}>
            <Icon name="file-text" />
            Save as a draft
          </button>
        </Dropdown>
      </ButtonGroup>
      <Text size="sm" tone="muted" role="status">
        {result}
      </Text>
    </Stack>
  );
}
