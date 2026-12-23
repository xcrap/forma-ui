import { FormField, Select } from '@forma-ui/react';

export default function Example() {
  return (
    <FormField label="Publication section" error="Choose a section to continue." required>
      <Select name="section" defaultValue="">
        <option value="" disabled>
          Choose a section…
        </option>
        <optgroup label="Island Journal">
          <option value="Field notes">Field notes</option>
          <option value="Dispatches">Dispatches</option>
          <option value="Culture">Culture</option>
        </optgroup>
      </Select>
    </FormField>
  );
}
