import { FormField, Select } from '@forma-ui/react';

export default function Example() {
  return (
    <FormField label="Sections to export" hint="Choose one or more sections.">
      <Select multiple size={4} name="sections" defaultValue={['culture', 'travel']}>
        <option value="culture">Culture</option>
        <option value="travel">Travel</option>
        <option value="nature">Nature</option>
        <option value="food">Food</option>
      </Select>
    </FormField>
  );
}
