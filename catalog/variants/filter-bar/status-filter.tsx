import { Button, FilterBar, SelectMenu } from 'formafui/react';

export default function Example() {
  return (
    <FilterBar action="/examples/html/" aria-label="Filter by publication status">
      <SelectMenu
        search="never"
        name="status"
        aria-label="Publication status"
        options={[
          { value: '', label: 'All statuses' },
          { value: 'draft', label: 'Drafts' },
          { value: 'published', label: 'Published' },
        ]}
      />
      <Button type="submit" variant="secondary">
        Filter stories
      </Button>
    </FilterBar>
  );
}
