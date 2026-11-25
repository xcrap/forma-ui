import { useId, useState } from 'react';
import { Cluster, Field, Textarea } from '@forma-ui/react';

export default function Example() {
  const id = useId();
  const [text, setText] = useState('Dry-stone walls shelter the vines from the Atlantic.');
  return (
    <Field>
      <Cluster align="between">
        <label htmlFor={id}>Cover caption</label>
        <small id={id + '-count'} data-part="hint">
          {text.length}/180
        </small>
      </Cluster>
      <Textarea
        id={id}
        name="caption"
        rows={3}
        maxLength={180}
        value={text}
        onChange={(event) => setText(event.currentTarget.value)}
        aria-describedby={id + '-count'}
      />
    </Field>
  );
}
