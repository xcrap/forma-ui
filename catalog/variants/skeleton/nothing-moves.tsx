import { useState } from 'react';
import { Button, ButtonLink, Skeleton, Stack, Text } from '@forma-ui/react';

export default function Example() {
  const [shown, setShown] = useState(false);
  return (
    <Stack>
      <div data-slot aria-busy={!shown} style={{ width: '18rem', maxWidth: '100%' }}>
        <Text>
          {shown ? (
            'The ferry leaves at seven. By then the harbor master has written the wind and the tide on the board.'
          ) : (
            <Skeleton lines={3} />
          )}
        </Text>
        {shown ? (
          <ButtonLink href="/examples/html/" size="sm">
            Read the story
          </ButtonLink>
        ) : (
          <Skeleton>
            <span data-fui="button" data-size="sm">
              Read the story
            </span>
          </Skeleton>
        )}
      </div>
      <Button variant="secondary" size="sm" aria-pressed={shown} onClick={() => setShown(!shown)}>
        Show the text
      </Button>
    </Stack>
  );
}
