import { useId } from 'react';
import { Badge, Cluster, Field, Input } from '@forma-ui/react';

export default function Example() {
  const id = useId();
  return (
    <Field>
      <Cluster align="between">
        <label htmlFor={id}>Photo credit</label>
        <Badge>Required</Badge>
      </Cluster>
      <Input
        id={id}
        name="credit"
        required
        defaultValue="Ana Freitas"
        aria-describedby={id + '-hint'}
      />
      <small data-part="hint" id={id + '-hint'}>
        Displayed beneath the cover photograph.
      </small>
    </Field>
  );
}
