import { useId } from 'react';
import { Field, Select } from '@forma-ui/react';

export default function Example() {
  const selectId = useId();
  const errorId = useId();
  return (
    <Field>
      <label htmlFor={selectId}>Publication section</label>
      <Select
        id={selectId}
        name="section"
        data-size="md"
        defaultValue=""
        required
        aria-describedby={errorId}
        aria-invalid
      >
        <option value="" disabled>
          Choose a section…
        </option>
        <optgroup label="Island Journal">
          <option value="Field notes">Field notes</option>
          <option value="Dispatches">Dispatches</option>
          <option value="Culture">Culture</option>
        </optgroup>
      </Select>
      <small id={errorId} data-part="error">
        Choose a section to continue.
      </small>
    </Field>
  );
}
