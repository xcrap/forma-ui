import { Button, FilterBar, FormField, Input, SelectMenu } from 'formafui/react';

export default function Example() {
  return (
    <FilterBar action="/examples/html/" aria-label="Filter editorial stories">
      <FormField label="Story title">
        <Input type="search" name="q" placeholder="Search stories…" />
      </FormField>
      <FormField label="Status">
        <SelectMenu
          search="never"
          name="status"
          options={[
            { value: '', label: 'Any status' },
            { value: 'draft', label: 'Draft' },
            { value: 'published', label: 'Published' },
          ]}
        />
      </FormField>
      <Button type="submit">Apply filters</Button>
    </FilterBar>
  );
}
