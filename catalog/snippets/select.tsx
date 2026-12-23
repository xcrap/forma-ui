import { FormField, Select } from '@forma-ui/react';

export default function Example() {
  return (
    <FormField label="Editorial section" hint="Determines where the story appears in the journal.">
      <Select defaultValue="field-notes" name="section">
        <optgroup label="Journal">
          <option value="field-notes">Field notes</option>
          <option value="dispatches">Dispatches</option>
        </optgroup>
        <optgroup label="Features">
          <option value="culture">Culture</option>
          <option value="long-reads">Long reads</option>
        </optgroup>
      </Select>
    </FormField>
  );
}
