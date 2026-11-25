import { useId } from 'react';
import { Button, Field, FilterBar, Input, Select } from '@forma-ui/react';

export default function Example() {
  const id = useId();
  return (
    <FilterBar action="/examples/html/" aria-label="Filter editorial stories">
      <Field>
        <label htmlFor={id + '-query'}>Story title</label>
        <Input type="search" id={id + '-query'} name="q" placeholder="Search stories…" />
      </Field>
      <Field>
        <label htmlFor={id + '-status'}>Status</label>
        <Select id={id + '-status'} name="status">
          <option value="">Any status</option>
          <option value="draft">Draft</option>
          <option value="published">Published</option>
        </Select>
      </Field>
      <Button type="submit">Apply filters</Button>
    </FilterBar>
  );
}
