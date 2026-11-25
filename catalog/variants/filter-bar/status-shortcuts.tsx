import { FilterBar, Button, Cluster } from '@forma-ui/react';

export default function Example() {
  return (
    <FilterBar action="/examples/html/" aria-label="Browse status">
      <Cluster>
        <Button type="submit" name="status" value="draft" variant="secondary">
          View drafts
        </Button>
        <Button type="submit" name="status" value="published">
          View published
        </Button>
      </Cluster>
    </FilterBar>
  );
}
