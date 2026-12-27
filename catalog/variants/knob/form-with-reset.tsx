import { useState } from 'react';
import { Button, Cluster, Knob, Slider } from 'formafui/react';

export default function Example() {
  const [saved, setSaved] = useState('Not saved yet.');
  return (
    <form
      data-fui="stack"
      style={{ inlineSize: '22rem', maxInlineSize: '100%', gap: 'var(--fui-space-6)' }}
      onSubmit={(event) => {
        event.preventDefault();
        const { coffee, water } = Object.fromEntries(new FormData(event.currentTarget));
        setSaved(`Saved: ${coffee} g to ${water} g.`);
      }}
    >
      <Knob
        label="Coffee"
        name="coffee"
        unit=" g"
        min={10}
        max={40}
        defaultValue={18}
        style={{ justifySelf: 'center' }}
      />
      <Slider
        label="Water"
        name="water"
        unit=" g"
        min={150}
        max={600}
        step={10}
        defaultValue={300}
        style={{ '--fui-slider-width': '100%' }}
      />
      <Cluster align="between">
        <span data-fui="text" data-size="sm" data-tone="muted" role="status">
          {saved}
        </span>
        <Cluster>
          <Button type="reset" appearance="ghost">
            Reset
          </Button>
          <Button type="submit">Save recipe</Button>
        </Cluster>
      </Cluster>
    </form>
  );
}
