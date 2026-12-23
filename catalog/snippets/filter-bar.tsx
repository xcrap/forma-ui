import { Button, FilterBar, FormField, Input, Select } from '@forma-ui/react';

export default function Example() {
  return (
    <FilterBar action="/examples/html/" aria-label="Filter editorial stories">
      <FormField label="Story title">
        <Input type="search" name="q" placeholder="Search stories…" />
      </FormField>
      <FormField label="Status">
        <Select name="status">
          <option value="">Any status</option>
          <option value="draft">Draft</option>
          <option value="published">Published</option>
        </Select>
      </FormField>
      <Button type="submit">Apply filters</Button>
    </FilterBar>
  );
}
