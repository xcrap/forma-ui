import { useState } from 'react';
import { Button, Cluster, Dial, Stack } from 'formafui/react';

export default function Example() {
  const [inside, setInside] = useState(84);
  // Color alone does not say it, so the line does too.
  const help =
    inside > 110 ? 'Full: hold the next group' : inside > 90 ? 'Nearly full' : 'Room for more';
  return (
    <Stack
      style={{
        '--fui-stack-gap': '1.25rem',
        justifyItems: 'center',
        inlineSize: '18rem',
        maxInlineSize: '100%',
      }}
    >
      <Dial
        label="Guests inside"
        value={inside}
        max={120}
        low={90}
        high={110}
        optimum={0}
        unit="of 120"
        help={help}
        parts={{ help: { role: 'status' } }}
      />
      <Cluster>
        <Button
          variant="secondary"
          size="sm"
          aria-disabled={inside === 0}
          onClick={() => setInside(Math.max(0, inside - 12))}
        >
          Group of 12 out
        </Button>
        <Button
          variant="secondary"
          size="sm"
          aria-disabled={inside === 120}
          onClick={() => setInside(Math.min(120, inside + 12))}
        >
          Group of 12 in
        </Button>
      </Cluster>
    </Stack>
  );
}
