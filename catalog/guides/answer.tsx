import { useState } from 'react';
import { Button, Cluster, FormField, Input, Stack, Text } from '@forma-ui/react';

// Stands in for a request to your server.
const ask = (name: string) =>
  new Promise<boolean>((resolve) =>
    setTimeout(() => resolve(name.toLowerCase() !== 'leonor'), 400),
  );

export default function Example() {
  const [state, setState] = useState<'idle' | 'checking' | 'free' | 'taken'>('idle');
  return (
    <form
      onSubmit={async (event) => {
        event.preventDefault();
        const input = event.currentTarget.elements.namedItem('name') as HTMLInputElement;
        setState('checking');
        const free = await ask(input.value);
        setState(free ? 'free' : 'taken');
        if (!free) input.focus();
      }}
    >
      <Stack>
        <FormField
          label="Pen name"
          hint="The name leonor is taken in this example."
          error={state === 'taken' && 'Someone already writes as leonor.'}
          required
        >
          <Input name="name" defaultValue="leonor" onChange={() => setState('idle')} />
        </FormField>
        <Cluster>
          <Button type="submit" loading={state === 'checking'}>
            Reserve
          </Button>
          <Text size="sm" tone="muted" role="status">
            {state === 'free' && 'Reserved for you.'}
          </Text>
        </Cluster>
      </Stack>
    </form>
  );
}
