import { Button, FilterBar, Select } from '@forma-ui/react';

export default function Example() {
  return (
    <FilterBar action="/examples/html/" aria-label="Filter by publication status">
      <Select name="status" aria-label="Publication status">
        <option value="">All statuses</option>
        <option value="draft">Drafts</option>
        <option value="published">Published</option>
      </Select>
      <Button type="submit" variant="secondary">
        Filter stories
      </Button>
    </FilterBar>
  );
}
