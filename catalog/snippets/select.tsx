import { useId } from 'react';
import { Field, Select } from '@forma-ui/react';

export default function Example() {
  const id = useId();
  return (
    <Field>
      <label htmlFor={id}>Editorial section</label>
      <Select id={id} defaultValue="field-notes" name="section" aria-describedby={id + '-hint'}>
        <optgroup label="Journal">
          <option value="field-notes">Field notes</option>
          <option value="dispatches">Dispatches</option>
        </optgroup>
        <optgroup label="Features">
          <option value="culture">Culture</option>
          <option value="long-reads">Long reads</option>
        </optgroup>
      </Select>
      <small id={id + '-hint'} data-part="hint">
        Determines where the story appears in the journal.
      </small>
    </Field>
  );
}
