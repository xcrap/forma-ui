import { Button, FilterBar, Input } from '@forma-ui/react';

export default function Example() {
  return (
    <FilterBar action="/examples/html/" aria-label="Search by story title">
      <Input aria-label="Story title" name="q" type="search" placeholder="Search stories…" />
      <Button type="submit" variant="primary">
        Filter stories
      </Button>
    </FilterBar>
  );
}
