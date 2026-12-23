import { useId } from 'react';
import { Field, NumberInput } from '@forma-ui/react';

export default function Example() {
  const id = useId();
  return (
    <Field>
      <label htmlFor={id}>Copies for each shop</label>
      <NumberInput
        id={id}
        name="copies"
        min={10}
        max={200}
        step={5}
        defaultValue={40}
        aria-describedby={id + '-hint'}
      />
      <small data-part="hint" id={id + '-hint'}>
        Bundles of five, from 10 to 200.
      </small>
    </Field>
  );
}
