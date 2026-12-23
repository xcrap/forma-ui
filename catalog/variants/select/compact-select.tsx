import { FormField, Select } from '@forma-ui/react';

export default function Example() {
  return (
    <FormField label="Publication section">
      <Select name="section" controlSize="sm" defaultValue="">
        <option value="" disabled>
          Choose a section…
        </option>
        <option value="Field notes">Field notes</option>
        <option value="Dispatches">Dispatches</option>
        <option value="Culture">Culture</option>
      </Select>
    </FormField>
  );
}
