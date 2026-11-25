import { useId } from 'react';
import { Field, Select } from '@forma-ui/react';

export default function Example() {
  const id = useId();
  return (
    <Field>
      <label htmlFor={id}>Sections to export</label>
      <Select
        id={id}
        multiple
        size={4}
        name="sections"
        defaultValue={['culture', 'travel']}
        aria-describedby={id + '-hint'}
      >
        <option value="culture">Culture</option>
        <option value="travel">Travel</option>
        <option value="nature">Nature</option>
        <option value="food">Food</option>
      </Select>
      <small id={id + '-hint'} data-part="hint">
        Choose one or more sections.
      </small>
    </Field>
  );
}
