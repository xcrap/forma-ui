import { useState } from 'react';
import { Button, Cluster, Ruler } from 'formafui/react';

export default function Example() {
  const [size, setSize] = useState('No size yet.');
  return (
    <form
      data-fui="stack"
      style={{ inlineSize: '24rem', maxInlineSize: '100%', gap: 'var(--fui-space-8)' }}
      onSubmit={(event) => {
        event.preventDefault();
        const leg = Number(new FormData(event.currentTarget).get('leg'));
        setSize(`Frame size ${Math.round(leg * 0.66)}`);
      }}
    >
      <Ruler label="Your height" name="height" unit=" cm" min={140} max={210} defaultValue={178} />
      <Ruler
        label="Inside leg"
        name="leg"
        unit=" cm"
        min={60}
        max={100}
        step={0.5}
        defaultValue={82.5}
      />
      <Cluster align="between">
        <span data-fui="text" data-size="sm" data-tone="muted" role="status">
          {size}
        </span>
        <Cluster>
          <Button type="reset" appearance="ghost">
            Reset
          </Button>
          <Button type="submit">Find my size</Button>
        </Cluster>
      </Cluster>
    </form>
  );
}
