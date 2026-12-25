import { FormField, SelectMenu } from 'formafui/react';

export default function Example() {
  return (
    <FormField label="Sections to export" hint="Each section becomes a file of its own.">
      <SelectMenu
        multiple
        name="sections"
        search="never"
        placeholder="Choose sections…"
        data-count-label="{count} sections"
        defaultValue={['culture', 'travel']}
        options={[
          { value: 'culture', label: 'Culture' },
          { value: 'travel', label: 'Travel' },
          { value: 'nature', label: 'Nature' },
          { value: 'food', label: 'Food' },
        ]}
      />
    </FormField>
  );
}
