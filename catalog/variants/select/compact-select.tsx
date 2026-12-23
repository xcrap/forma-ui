import { useId } from 'react';
import { Field, Select } from '@forma-ui/react';

export default function Example() {
  const selectId = useId();
  return (
    <Field>
      <label htmlFor={selectId}>Publication section</label>
      <Select id={selectId} name="section" controlSize="sm" defaultValue="">
        <option value="" disabled>
          Choose a section…
        </option>
        <option value="Field notes">Field notes</option>
        <option value="Dispatches">Dispatches</option>
        <option value="Culture">Culture</option>
      </Select>
    </Field>
  );
}
