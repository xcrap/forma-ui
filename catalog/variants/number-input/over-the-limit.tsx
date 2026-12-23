import { useId } from 'react';
import { Field, NumberInput } from '@forma-ui/react';

export default function Example() {
  const id = useId();
  return (
    <Field>
      <label htmlFor={id}>Story length in words</label>
      <NumberInput
        id={id}
        name="words"
        min={200}
        max={1800}
        step={50}
        defaultValue={2100}
        decrementLabel="Shorter"
        incrementLabel="Longer"
        aria-invalid
        aria-describedby={id + '-error'}
      />
      <small data-part="error" id={id + '-error'}>
        The spread holds 1,800 words at most.
      </small>
    </Field>
  );
}
